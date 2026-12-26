"""Validate source dataset counts, references, and metadata without DB writes."""
import json
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data"
CITIES = {"Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"}


def main():
    restaurants = json.loads((DATA / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((DATA / "dishes.json").read_text(encoding="utf-8"))
    intents = json.loads((DATA / "intents.json").read_text(encoding="utf-8"))
    restaurant_ids = {row["id"] for row in restaurants}
    errors = []
    if len(restaurants) != 120: errors.append(f"expected 120 restaurants, got {len(restaurants)}")
    if len(dishes) != 3000: errors.append(f"expected 3000 dishes, got {len(dishes)}")
    if len(intents) != 40: errors.append(f"expected 40 intents, got {len(intents)}")
    if {row["city"] for row in restaurants} != CITIES: errors.append("city set mismatch")
    dish_counts = Counter(row["restaurant_id"] for row in dishes)
    if any(dish_counts[restaurant_id] != 25 for restaurant_id in restaurant_ids): errors.append("each restaurant must have exactly 25 dishes")
    if {row["id"] for row in restaurants} != {f"R{i:03d}" for i in range(1, 121)}: errors.append("restaurant ID range mismatch")
    if {row["id"] for row in dishes} != {f"D{i:04d}" for i in range(1, 3001)}: errors.append("dish ID range mismatch")
    for dish in dishes:
        if dish["restaurant_id"] not in restaurant_ids: errors.append(f"orphan dish {dish['id']}")
        if dish["veg_type"] not in {"veg", "egg", "nonveg"}: errors.append(f"bad diet metadata {dish['id']}")
        if not isinstance(dish.get("allergens"), list) or not isinstance(dish.get("jain_friendly"), bool): errors.append(f"bad food safety metadata {dish['id']}")
    for restaurant in restaurants:
        if not isinstance(restaurant.get("is_open"), bool): errors.append(f"bad availability {restaurant['id']}")
    if errors:
        raise SystemExit("Dataset verification failed:\n- " + "\n- ".join(errors))
    from app.database import SessionLocal
    from app.models import Dish, Restaurant
    db = SessionLocal()
    try:
        db_restaurants = db.query(Restaurant).count()
        db_dishes = db.query(Dish).count()
        if db_restaurants != 120 or db_dishes != 3000:
            raise SystemExit(f"Seeded DB count mismatch: {db_restaurants} restaurants, {db_dishes} dishes")
        db_by_restaurant = Counter(row[0] for row in db.query(Dish.restaurant_id).all())
        if set(db_by_restaurant) != restaurant_ids or any(db_by_restaurant[key] != 25 for key in restaurant_ids):
            raise SystemExit("Seeded DB dish/restaurant relationships do not match the source dataset")
    finally:
        db.close()
    print("Source and seeded DB verified: 120 restaurants, 3000 dishes (25 each), 40 intents, 6 cities, correct IDs/refs and safety/availability metadata.")


if __name__ == "__main__":
    main()
