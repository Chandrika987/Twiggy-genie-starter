import sys
import json
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Keep automated REST tests away from the user's persistent SQLite database.
from app.database import Base, get_db
from app.main import app
from app.models import Restaurant, Dish

TEST_ENGINE = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestSessionLocal = sessionmaker(bind=TEST_ENGINE, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=TEST_ENGINE)
DATA_DIR = BACKEND_DIR.parent / "data"
with TestSessionLocal() as db:
    for row in json.loads((DATA_DIR / "restaurants.json").read_text(encoding="utf-8")):
        db.add(Restaurant(**row))
    for row in json.loads((DATA_DIR / "dishes.json").read_text(encoding="utf-8")):
        db.add(Dish(**row))
    db.commit()


def get_test_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = get_test_db
