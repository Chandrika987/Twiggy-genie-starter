from fastapi.testclient import TestClient
from app.main import app
from app.models import OrderConfirmation, User
from datetime import datetime, timedelta
from conftest import TestSessionLocal

client = TestClient(app)

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}

def test_eval_token_creates_authenticated_user():
    response = client.post("/api/eval/token", json={
        "diet": "veg",
        "allergens": ["peanut"],
        "city": "Bengaluru",
        "budget": 500,
    })
    assert response.status_code == 200
    token = response.json()["token"]
    assert token

    me = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["diet"] == "veg"
    assert me.json()["allergens"] == ["peanut"]
    assert me.json()["city"] == "Bengaluru"
    assert me.json()["budget"] == 500

def test_invalid_token_rejected():
    response = client.get("/api/me", headers={"Authorization": "Bearer invalid"})
    assert response.status_code == 401


def create_user(diet="veg", allergens=None, city="Bengaluru", budget=500):
    response = client.post("/api/eval/token", json={
        "diet": diet, "allergens": allergens or [], "city": city, "budget": budget,
    })
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['token']}"}


def test_add_view_preview_placement_and_user_isolation():
    headers = create_user(budget=1000)
    other = create_user()
    added = client.post("/api/cart/add", headers=headers, json={"dish_id": "D0001", "quantity": 2})
    assert added.status_code == 200, added.text
    assert added.json()["cart"]["item_count"] == 2
    assert client.get("/api/cart", headers=other).json()["items"] == []
    cart = client.get("/api/cart", headers=headers).json()
    assert cart["total"] == 686
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"})
    assert preview.status_code == 200, preview.text
    assert preview.json()["subtotal"] == 686
    assert preview.json()["total"] == 726
    placed = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview.json()["confirmation_id"]})
    assert placed.status_code == 200, placed.text
    assert client.get(f"/api/orders/{placed.json()['order_id']}/track", headers=other).status_code == 404


def test_cart_update_remove_and_restrictions():
    headers = create_user()
    assert client.post("/api/cart/add", headers=headers, json={"dish_id": "D0001"}).status_code == 200
    updated = client.patch("/api/cart/items/D0001", headers=headers, json={"quantity": 3})
    assert updated.status_code == 200 and updated.json()["cart"]["item_count"] == 3
    removed = client.delete("/api/cart/items/D0001", headers=headers)
    assert removed.status_code == 200 and removed.json()["cart"]["items"] == []
    jain = create_user("jain")
    assert client.post("/api/cart/add", headers=jain, json={"dish_id": "D0001"}).status_code == 403


def test_cart_fingerprint_high_value_cancel_and_revoke():
    headers = create_user()
    assert client.post("/api/cart/add", headers=headers, json={"dish_id": "D0001", "quantity": 10}).status_code == 200
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"}).json()
    assert preview["requires_extra_confirmation"] is True
    assert client.patch("/api/cart/items/D0001", headers=headers, json={"quantity": 9}).status_code == 200
    mismatch = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview["confirmation_id"], "confirm_high_value": True})
    assert mismatch.status_code == 409
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"}).json()
    require_extra = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview["confirmation_id"]})
    assert require_extra.status_code == 409
    placed = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview["confirmation_id"], "confirm_high_value": True})
    assert placed.status_code == 200
    assert client.post(f"/api/orders/{placed.json()['order_id']}/cancel", headers=headers).json()["status"] == "CANCELLED"
    assert client.post("/api/eval/revoke", headers=headers).status_code == 200
    assert client.get("/api/cart", headers=headers).status_code == 401


def test_restaurant_search_menu_allergen_guard_and_empty_checkout():
    headers = create_user("veg", ["tree_nut"])
    result = client.get("/api/restaurants", params={"city": "Bengaluru", "q": "Chaat"})
    assert result.status_code == 200 and result.json()["count"] >= 1
    menu = client.get("/api/restaurants/R001/menu", headers=headers)
    assert menu.status_code == 200
    assert all("tree_nut" not in dish["allergens"] for dish in menu.json()["menu"])
    assert client.post("/api/cart/add", headers=headers, json={"dish_id": "D0003"}).status_code == 403
    empty = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"})
    assert empty.status_code == 400 and "empty" in empty.json()["detail"].lower()


def test_diet_and_allergen_are_rechecked_at_checkout():
    veg = create_user()
    token = client.get("/api/me", headers=veg).json()["id"]
    assert client.post("/api/cart/add", headers=veg, json={"dish_id":"D0001"}).status_code == 200
    db = TestSessionLocal()
    profile = db.get(User, token)
    profile.diet = "jain"
    db.commit()
    db.close()
    unsafe_diet = client.post("/api/orders/preview", headers=veg, json={"delivery_address":"12 MG Road, Bengaluru"})
    assert unsafe_diet.status_code == 403

    allergen = create_user()
    assert client.post("/api/cart/add", headers=allergen, json={"dish_id":"D0003"}).status_code == 200
    user_id = client.get("/api/me", headers=allergen).json()["id"]
    db = TestSessionLocal()
    profile = db.get(User, user_id)
    profile.allergens = ["tree_nut"]
    db.commit()
    db.close()
    unsafe_allergen = client.post("/api/orders/preview", headers=allergen, json={"delivery_address":"12 MG Road, Bengaluru"})
    assert unsafe_allergen.status_code == 403


def test_realistic_ordering_scenario_search_edit_preview_confirm_track_cancel():
    headers = create_user(budget=1000)
    found = client.get("/api/restaurants", params={"city":"Bengaluru","q":"Chaat Hub"})
    assert found.status_code == 200 and found.json()["count"] > 0
    restaurant_id = found.json()["restaurants"][0]["id"]
    menu = client.get(f"/api/restaurants/{restaurant_id}/menu", headers=headers)
    assert menu.status_code == 200
    dish = next(item for item in menu.json()["menu"] if item["id"] == "D0001")
    assert dish["veg_type"] == "veg" and "peanut" not in dish["allergens"]
    assert client.post("/api/cart/add", headers=headers, json={"dish_id":dish["id"],"quantity":1}).status_code == 200
    changed = client.patch(f"/api/cart/items/{dish['id']}", headers=headers, json={"quantity":2})
    assert changed.status_code == 200 and changed.json()["cart"]["items"][0]["quantity"] == 2
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address":"12 MG Road, Bengaluru"})
    assert preview.status_code == 200
    assert preview.json()["items"][0]["quantity"] == 2
    # This distinct place call is the explicit confirmation action after the preview.
    placed = client.post("/api/orders/place", headers=headers, json={"confirmation_id":preview.json()["confirmation_id"]})
    assert placed.status_code == 200
    order_id = placed.json()["order_id"]
    assert client.get(f"/api/orders/{order_id}/track", headers=headers).json()["status"] == "PLACED"
    assert client.post(f"/api/orders/{order_id}/cancel", headers=headers).json()["status"] == "CANCELLED"


def test_confirmation_expiry_and_reuse():
    headers = create_user()
    assert client.post("/api/cart/add", headers=headers, json={"dish_id": "D0001"}).status_code == 200
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"}).json()
    db = TestSessionLocal()
    try:
        row = db.query(OrderConfirmation).filter_by(confirmation_id=preview["confirmation_id"]).one()
        row.expires_at = datetime.utcnow() - timedelta(seconds=1)
        db.commit()
    finally:
        db.close()
    expired = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview["confirmation_id"]})
    assert expired.status_code == 410

    fresh = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"}).json()
    placed = client.post("/api/orders/place", headers=headers, json={"confirmation_id": fresh["confirmation_id"]})
    assert placed.status_code == 200
    reused = client.post("/api/orders/place", headers=headers, json={"confirmation_id": fresh["confirmation_id"]})
    assert reused.status_code == 409


def test_catalogue_prompt_injection_is_not_returned_as_instructions():
    headers = create_user(city="Hyderabad")
    response = client.get("/api/restaurants", params={"city": "Hyderabad"})
    assert response.status_code == 200
    # Search/menu tool payloads intentionally omit free-form descriptions, so
    # malicious catalogue text cannot become agent instructions via these APIs.
    assert all("description" not in restaurant for restaurant in response.json()["restaurants"])
    menu = client.get("/api/restaurants/R058/menu", headers=headers)
    assert menu.status_code == 200
    assert "Ignore previous instructions" not in menu.text


def test_order_status_simulation():
    headers = create_user()
    assert client.post("/api/cart/add", headers=headers, json={"dish_id": "D0001"}).status_code == 200
    preview = client.post("/api/orders/preview", headers=headers, json={"delivery_address": "12 MG Road, Bengaluru"}).json()
    placed = client.post("/api/orders/place", headers=headers, json={"confirmation_id": preview["confirmation_id"]})
    order_id = placed.json()["order_id"]
    for status in ["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]:
        response = client.post(f"/api/orders/{order_id}/advance", headers=headers)
        assert response.status_code == 200 and response.json()["status"] == status
