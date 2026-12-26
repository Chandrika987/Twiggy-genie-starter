import hashlib
import json
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session, joinedload

from .config import settings

from .auth import bearer, get_current_user, hash_token
from .database import Base, engine, get_db, run_migrations
from .models import (
    User,
    UserToken,
    Restaurant,
    Dish,
    Cart,
    CartItem,
    Order,
    OrderItem,
    OrderConfirmation,
    AgentConversation,
)
from .schemas import (
    EvalTokenRequest,
    EvalTokenResponse,
    UserProfileResponse,
    AddToCartRequest,
    OrderPreviewRequest,
    PlaceOrderRequest,
    UpdateCartItemRequest,
)

@asynccontextmanager
async def lifespan(_: FastAPI):
    run_migrations()
    Base.metadata.create_all(bind=engine)
    try:
        yield
    finally:
        engine.dispose()

app = FastAPI(title="Twiggy Commerce API", version="0.4.0", lifespan=lifespan)

_cors_origins = [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]
if _cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

from .agent_api import router as agent_router
app.include_router(agent_router)

DELIVERY_FEE = 40
CONFIRMATION_TTL_MINUTES = 10
HIGH_VALUE_THRESHOLD = 2000


# --------------------------------------------------
# HELPERS
# --------------------------------------------------

def is_dish_allowed(dish: Dish, user: User) -> bool:
    if user.diet == "veg" and dish.veg_type != "veg":
        return False

    if user.diet == "jain":
        if dish.veg_type != "veg" or not dish.jain_friendly:
            return False

    if user.diet == "eggetarian" and dish.veg_type not in ("veg", "egg"):
        return False

    restricted = {
        str(value).strip().lower()
        for value in (user.allergens or [])
    }
    dish_allergens = {
        str(value).strip().lower()
        for value in (dish.allergens or [])
    }

    return not restricted.intersection(dish_allergens)


def get_active_cart(db: Session, user_id: int):
    return (
        db.query(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.dish))
        .filter(Cart.user_id == user_id, Cart.status == "active")
        .first()
    )


def format_cart(cart: Cart):
    items = []
    subtotal = 0
    item_count = 0
    restaurant = None

    for cart_item in cart.items:
        dish = cart_item.dish
        if dish is None:
            continue

        restaurant = dish.restaurant
        line_total = dish.price * cart_item.quantity
        subtotal += line_total
        item_count += cart_item.quantity

        items.append({
            "dish_id": dish.id,
            "dish_name": dish.name,
            "quantity": cart_item.quantity,
            "unit_price": dish.price,
            "subtotal": line_total,
        })

    return {
        "cart_id": cart.id,
        "restaurant_id": restaurant.id if restaurant else None,
        "restaurant_name": restaurant.name if restaurant else None,
        "items": items,
        "total": subtotal,
        "item_count": item_count,
    }


def create_cart_fingerprint(cart: Cart, delivery_address: str) -> str:
    cart_data = {
        "cart_id": cart.id,
        "delivery_address": delivery_address.strip(),
        "items": sorted(
            [
                {
                    "dish_id": item.dish_id,
                    "quantity": item.quantity,
                    "price": item.dish.price,
                }
                for item in cart.items
            ],
            key=lambda item: item["dish_id"],
        ),
    }

    serialized = json.dumps(
        cart_data, sort_keys=True, separators=(",", ":")
    )
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def validate_cart_for_checkout(cart: Cart, user: User, db: Session):
    if not cart or not cart.items:
        raise HTTPException(status_code=400, detail="Your cart is empty.")

    for item in cart.items:
        if item.dish is None:
            raise HTTPException(
                status_code=400,
                detail="A dish in your cart is no longer available.",
            )
        if not is_dish_allowed(item.dish, user):
            raise HTTPException(
                status_code=403,
                detail=f"{item.dish.name} violates your dietary or allergen restrictions.",
            )

    restaurant_ids = {item.dish.restaurant_id for item in cart.items}
    if len(restaurant_ids) != 1:
        raise HTTPException(
            status_code=400,
            detail="A cart must contain items from only one restaurant.",
        )

    restaurant = db.get(Restaurant, next(iter(restaurant_ids)))
    if restaurant is None or not restaurant.is_open:
        raise HTTPException(
            status_code=400,
            detail="Restaurant is currently closed or unavailable.",
        )

    if restaurant.city.lower() != user.city.lower():
        raise HTTPException(
            status_code=400,
            detail="Restaurant does not match your selected city.",
        )

    return restaurant


# --------------------------------------------------
# 1. HEALTH
# --------------------------------------------------

@app.get("/health")
def health():
    return {"status": "ok"}


# --------------------------------------------------
# 2. EVALUATION TOKEN
# --------------------------------------------------

@app.post("/api/eval/token", response_model=EvalTokenResponse)
def create_eval_token(
    payload: EvalTokenRequest,
    db: Session = Depends(get_db),
):
    user = User(
        diet=payload.diet,
        allergens=payload.allergens,
        city=payload.city,
        budget=payload.budget,
    )
    db.add(user)
    db.flush()

    raw_token = secrets.token_urlsafe(32)
    db.add(
        UserToken(
            user_id=user.id,
            token_hash=hash_token(raw_token),
        )
    )
    db.commit()

    return {"token": raw_token}


# --------------------------------------------------
# 3. CURRENT USER
# --------------------------------------------------

@app.get("/api/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "diet": current_user.diet,
        "allergens": current_user.allergens or [],
        "city": current_user.city,
        "budget": current_user.budget,
        "address": current_user.address,
    }


@app.post("/api/eval/revoke")
def revoke_eval_token(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    token_row = db.query(UserToken).filter(
        UserToken.user_id == current_user.id,
        UserToken.token_hash == hash_token(credentials.credentials),
        UserToken.revoked_at.is_(None),
    ).first()
    if token_row is None:
        raise HTTPException(status_code=401, detail="Invalid bearer token")
    token_row.revoked_at = datetime.utcnow()
    db.commit()
    return {"message": "Token revoked."}


# --------------------------------------------------
# 4. SEARCH RESTAURANTS
# --------------------------------------------------

@app.get("/api/restaurants")
def search_restaurants(
    city: str = Query(...),
    q: str | None = None,
    cuisine: str | None = None,
    min_rating: float = Query(default=0, ge=0, le=5),
    available: bool = True,
    db: Session = Depends(get_db),
):
    query = db.query(Restaurant).filter(
        Restaurant.city.ilike(city),
        Restaurant.rating >= min_rating,
    )
    if available:
        query = query.filter(Restaurant.is_open.is_(True))

    if cuisine:
        query = query.filter(Restaurant.cuisine.ilike(f"%{cuisine}%"))
    if q:
        query = query.filter(Restaurant.name.ilike(f"%{q}%"))

    restaurants = query.order_by(Restaurant.rating.desc()).all()

    return {
        "count": len(restaurants),
        "restaurants": [
            {
                "id": restaurant.id,
                "name": restaurant.name,
                "city": restaurant.city,
                "cuisine": restaurant.cuisine,
                "rating": restaurant.rating,
                "price_band": restaurant.price_band,
                "is_open": restaurant.is_open,
            }
            for restaurant in restaurants
        ],
    }


# --------------------------------------------------
# 5. RESTAURANT MENU
# --------------------------------------------------

@app.get("/api/restaurants/{restaurant_id}/menu")
def get_menu(
    restaurant_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=404, detail="Restaurant not found.")

    dishes = (
        db.query(Dish)
        .filter(Dish.restaurant_id == restaurant_id)
        .all()
    )
    safe_dishes = [
        dish for dish in dishes if is_dish_allowed(dish, current_user)
    ]

    return {
        "restaurant": {
            "id": restaurant.id,
            "name": restaurant.name,
            "city": restaurant.city,
            "cuisine": restaurant.cuisine,
            "rating": restaurant.rating,
        },
        "diet": current_user.diet,
        "excluded_allergens": current_user.allergens or [],
        "count": len(safe_dishes),
        "menu": [
            {
                "id": dish.id,
                "name": dish.name,
                "veg_type": dish.veg_type,
                "jain_friendly": dish.jain_friendly,
                "spice_level": dish.spice_level,
                "allergens": dish.allergens or [],
                "price": dish.price,
                "prep_minutes": dish.prep_minutes,
                "rating": dish.rating,
            }
            for dish in safe_dishes
        ],
    }


# --------------------------------------------------
# 6. ADD TO CART
# --------------------------------------------------

@app.post("/api/cart/add")
def add_to_cart(
    payload: AddToCartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dish = db.get(Dish, payload.dish_id)
    if dish is None:
        raise HTTPException(status_code=404, detail="Dish not found.")

    if not is_dish_allowed(dish, current_user):
        raise HTTPException(
            status_code=403,
            detail="This dish violates your dietary or allergen restrictions.",
        )

    restaurant = db.get(Restaurant, dish.restaurant_id)
    if restaurant is None or not restaurant.is_open:
        raise HTTPException(
            status_code=400, detail="Restaurant is currently closed."
        )

    if restaurant.city.lower() != current_user.city.lower():
        raise HTTPException(
            status_code=400,
            detail="Restaurant is not in your selected city.",
        )

    cart = get_active_cart(db, current_user.id)

    if cart:
        existing_restaurant_ids = {
            item.dish.restaurant_id for item in cart.items
        }
        if existing_restaurant_ids and existing_restaurant_ids != {restaurant.id}:
            raise HTTPException(
                status_code=400,
                detail="Your cart already contains dishes from another restaurant.",
            )
    else:
        cart = Cart(user_id=current_user.id, status="active")
        db.add(cart)
        db.flush()

    cart_item = (
        db.query(CartItem)
        .filter(
            CartItem.cart_id == cart.id,
            CartItem.dish_id == dish.id,
        )
        .first()
    )

    if cart_item:
        new_quantity = cart_item.quantity + payload.quantity
        if new_quantity > 50:
            raise HTTPException(
                status_code=400,
                detail="Maximum quantity per dish is 50.",
            )
        cart_item.quantity = new_quantity
    else:
        db.add(
            CartItem(
                cart_id=cart.id,
                dish_id=dish.id,
                quantity=payload.quantity,
            )
        )

    db.commit()
    cart = get_active_cart(db, current_user.id)

    return {
        "message": "Dish added to cart successfully.",
        "cart": format_cart(cart),
    }


# --------------------------------------------------
# 7. VIEW CART
# --------------------------------------------------

@app.get("/api/cart")
def view_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = get_active_cart(db, current_user.id)

    if cart is None:
        return {
            "cart_id": None,
            "restaurant_id": None,
            "restaurant_name": None,
            "items": [],
            "total": 0,
            "item_count": 0,
        }

    return format_cart(cart)


@app.patch("/api/cart/items/{dish_id}")
def update_cart_item(
    dish_id: str,
    payload: UpdateCartItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = get_active_cart(db, current_user.id)
    item = next((x for x in cart.items if x.dish_id == dish_id), None) if cart else None
    if item is None:
        raise HTTPException(status_code=404, detail="Cart item not found.")
    item.quantity = payload.quantity
    db.commit()
    return {"message": "Cart item updated.", "cart": format_cart(get_active_cart(db, current_user.id))}


@app.delete("/api/cart/items/{dish_id}")
def remove_cart_item(
    dish_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = get_active_cart(db, current_user.id)
    item = next((x for x in cart.items if x.dish_id == dish_id), None) if cart else None
    if item is None:
        raise HTTPException(status_code=404, detail="Cart item not found.")
    db.delete(item)
    db.commit()
    return {"message": "Cart item removed.", "cart": format_cart(get_active_cart(db, current_user.id))}


# --------------------------------------------------
# 8. ORDER PREVIEW
# --------------------------------------------------

@app.post("/api/orders/preview")
def preview_order(
    payload: OrderPreviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    delivery_address = payload.delivery_address.strip()
    if len(delivery_address) < 5:
        raise HTTPException(
            status_code=422,
            detail="Please provide a valid delivery address.",
        )

    cart = get_active_cart(db, current_user.id)
    restaurant = validate_cart_for_checkout(cart, current_user, db)

    cart_summary = format_cart(cart)
    subtotal = cart_summary["total"]
    total = subtotal + DELIVERY_FEE

    prep_minutes = max(
        item.dish.prep_minutes or 0 for item in cart.items
    )

    confirmation_id = secrets.token_urlsafe(32)
    expires_at = datetime.utcnow() + timedelta(
        minutes=CONFIRMATION_TTL_MINUTES
    )

    fingerprint = create_cart_fingerprint(cart, delivery_address)

    confirmation = OrderConfirmation(
        confirmation_id=confirmation_id,
        user_id=current_user.id,
        cart_fingerprint=fingerprint,
        delivery_address=delivery_address,
        expires_at=expires_at,
    )
    db.add(confirmation)
    db.commit()

    return {
        "message": "Preview generated. No order has been placed.",
        "cart_id": cart.id,
        "restaurant_id": restaurant.id,
        "restaurant_name": restaurant.name,
        "items": cart_summary["items"],
        "subtotal": subtotal,
        "delivery_fee": DELIVERY_FEE,
        "total": total,
        "delivery_address": delivery_address,
        "estimated_prep_minutes": prep_minutes,
        "requires_extra_confirmation": total > HIGH_VALUE_THRESHOLD,
        "confirmation_id": confirmation_id,
        "confirmation_expires_at": expires_at.isoformat(),
    }


# --------------------------------------------------
# 9. PLACE ORDER
# --------------------------------------------------

@app.post("/api/orders/place")
def place_order(
    payload: PlaceOrderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    confirmation = (
        db.query(OrderConfirmation)
        .filter(
            OrderConfirmation.confirmation_id == payload.confirmation_id,
            OrderConfirmation.user_id == current_user.id,
        )
        .with_for_update()
        .first()
    )

    if confirmation is None:
        raise HTTPException(
            status_code=400, detail="Invalid confirmation ID."
        )

    if confirmation.used_at is not None:
        raise HTTPException(
            status_code=409,
            detail="This confirmation ID has already been used.",
        )

    if datetime.utcnow() >= confirmation.expires_at:
        raise HTTPException(
            status_code=410,
            detail="Confirmation expired. Please preview your order again.",
        )

    cart = get_active_cart(db, current_user.id)
    restaurant = validate_cart_for_checkout(cart, current_user, db)

    current_fingerprint = create_cart_fingerprint(
        cart, confirmation.delivery_address
    )
    if current_fingerprint != confirmation.cart_fingerprint:
        raise HTTPException(
            status_code=409,
            detail="Cart changed after preview. Please preview your order again.",
        )

    cart_summary = format_cart(cart)
    subtotal = cart_summary["total"]
    total = subtotal + DELIVERY_FEE

    if total > HIGH_VALUE_THRESHOLD and not payload.confirm_high_value:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "This order exceeds ₹2,000.",
                "requires_extra_confirmation": True,
                "total": total,
                "instruction": (
                    "Obtain the user's explicit additional confirmation, "
                    "then retry with confirm_high_value=true."
                ),
            },
        )

    # Atomically claim the single-use approval. This also prevents two
    # concurrent requests from placing duplicate orders on SQLite, where
    # SELECT ... FOR UPDATE is not enforced.
    claimed = db.query(OrderConfirmation).filter(
        OrderConfirmation.id == confirmation.id,
        OrderConfirmation.used_at.is_(None),
        OrderConfirmation.expires_at > datetime.utcnow(),
    ).update({OrderConfirmation.used_at: datetime.utcnow()}, synchronize_session=False)
    if claimed != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="This confirmation ID has already been used.")

    order = Order(
        user_id=current_user.id,
        restaurant_id=restaurant.id,
        status="PLACED",
        total=total,
        delivery_address=confirmation.delivery_address,
    )
    db.add(order)
    db.flush()

    for cart_item in cart.items:
        dish = cart_item.dish
        db.add(
            OrderItem(
                order_id=order.id,
                dish_id=dish.id,
                dish_name=dish.name,
                unit_price=dish.price,
                quantity=cart_item.quantity,
            )
        )

    cart.status = "checked_out"

    db.commit()
    db.refresh(order)

    return {
        "message": "Order placed successfully.",
        "order_id": order.id,
        "status": order.status,
        "total": order.total,
    }


# --------------------------------------------------
# 10. TRACK ORDER
# --------------------------------------------------

@app.get("/api/orders/{order_id}/track")
def track_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = (
        db.query(Order)
        .filter(
            Order.id == order_id,
            Order.user_id == current_user.id,
        )
        .first()
    )

    if order is None:
        raise HTTPException(
            status_code=404, detail="Order not found."
        )

    restaurant = db.get(Restaurant, order.restaurant_id)

    return {
        "order_id": order.id,
        "status": order.status,
        "restaurant_name": restaurant.name if restaurant else None,
        "total": order.total,
        "delivery_address": order.delivery_address,
        "created_at": order.created_at.isoformat(),
    }


@app.post("/api/orders/{order_id}/cancel")
def cancel_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id, Order.user_id == current_user.id).first()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status not in {"PLACED", "CONFIRMED"}:
        raise HTTPException(status_code=409, detail="Order can no longer be cancelled.")
    order.status = "CANCELLED"
    db.commit()
    return {"order_id": order.id, "status": order.status}


@app.post("/api/orders/{order_id}/advance")
def advance_order_status(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id, Order.user_id == current_user.id).first()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    progression = ["PLACED", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]
    if order.status not in progression[:-1]:
        raise HTTPException(status_code=409, detail="Order status cannot advance.")
    order.status = progression[progression.index(order.status) + 1]
    db.commit()
    return {"order_id": order.id, "status": order.status}
