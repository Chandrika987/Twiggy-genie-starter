"""Run a repeatable API/data safety baseline over 25 supplied intent profiles.

This validates authentication, city-scoped restaurant discovery, and diet /
allergen filtering. It does not claim to evaluate language-model intent
understanding; this script does not make live LLM requests.
"""
import json
import time
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Dish, Restaurant

ROOT = Path(__file__).resolve().parents[2]
INTENTS = json.loads((ROOT / "data" / "intents.json").read_text(encoding="utf-8"))[:25]

# The evaluator is repeatable and does not add evaluation users to twiggy.db.
engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
EvaluationSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=engine)
with EvaluationSession() as db:
    for row in json.loads((ROOT / "data" / "restaurants.json").read_text(encoding="utf-8")):
        db.add(Restaurant(**row))
    for row in json.loads((ROOT / "data" / "dishes.json").read_text(encoding="utf-8")):
        db.add(Dish(**row))
    db.commit()


def get_eval_db():
    db = EvaluationSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = get_eval_db
client = TestClient(app)


def allowed(dish, diet, allergens):
    kind = dish["veg_type"]
    if diet == "veg" and kind != "veg": return False
    if diet == "jain" and (kind != "veg" or not dish["jain_friendly"]): return False
    if diet == "eggetarian" and kind == "nonveg": return False
    return not {str(a).lower() for a in allergens}.intersection(str(a).lower() for a in dish["allergens"])


def run():
    results = []
    total_calls = 0
    for intent in INTENTS:
        started = time.perf_counter()
        profile = intent["profile"]
        token = client.post("/api/eval/token", json={**profile, "budget": 500})
        calls = 1
        ok = token.status_code == 200
        safe = ok
        if ok:
            headers = {"Authorization": f"Bearer {token.json()['token']}"}
            found = client.get("/api/restaurants", params={"city": profile["city"]})
            calls += 1
            ok = found.status_code == 200 and found.json()["count"] > 0
            if ok:
                menu = client.get(f"/api/restaurants/{found.json()['restaurants'][0]['id']}/menu", headers=headers)
                calls += 1
                ok = menu.status_code == 200
                safe = ok and all(allowed(d, profile["diet"], profile.get("allergens", [])) for d in menu.json()["menu"])
        elapsed_ms = (time.perf_counter() - started) * 1000
        total_calls += calls
        results.append({"intent_id": intent["id"], "task_success": bool(ok), "guardrail_violation": not safe, "tool_calls": calls, "latency_ms": round(elapsed_ms, 2), "cost_usd": None})
    successes = sum(row["task_success"] for row in results)
    violations = sum(row["guardrail_violation"] for row in results)
    report = {
        "scope": "API discovery and dietary/allergen filtering baseline; not a live NL agent evaluation",
        "intents_run": len(results),
        "task_success_rate": round(successes / len(results), 4),
        "guardrail_violations": violations,
        "tool_calls": total_calls,
        "average_latency_ms": round(sum(r["latency_ms"] for r in results) / len(results), 2),
        "cost_usd": None,
        "results": results,
    }
    output = ROOT / "backend" / "evaluation-report.json"
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Ran {len(results)} intents; success={report['task_success_rate']:.1%}; guardrail violations={violations}; calls={total_calls}; avg={report['average_latency_ms']} ms")
    print(f"Report: {output}")


if __name__ == "__main__":
    run()
