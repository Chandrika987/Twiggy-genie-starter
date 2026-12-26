import json
from pathlib import Path
from sqlalchemy.orm import Session
from app.database import Base, engine, SessionLocal
from app.models import Restaurant, Dish

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT / "data"

def load_json(filename: str):
    with (DATA_DIR / filename).open("r", encoding="utf-8") as f:
        return json.load(f)

def seed():
    Base.metadata.create_all(bind=engine)
    restaurants = load_json("restaurants.json")
    dishes = load_json("dishes.json")
    db: Session = SessionLocal()
    try:
        # Merge makes the seed script safe to rerun while preserving source IDs.
        for row in restaurants:
            db.merge(Restaurant(**row))
        db.flush()
        for row in dishes:
            db.merge(Dish(**row))
        db.commit()
        print(f"Seed complete: {len(restaurants)} restaurants, {len(dishes)} dishes.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed()
