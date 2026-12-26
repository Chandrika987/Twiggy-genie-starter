from typing import Literal

from pydantic import BaseModel, Field


Diet = Literal["veg", "jain", "eggetarian", "nonveg"]


class EvalTokenRequest(BaseModel):
    diet: Diet
    allergens: list[str] = Field(default_factory=list)
    city: Literal[
        "Bengaluru",
        "Mumbai",
        "Delhi",
        "Hyderabad",
        "Chennai",
        "Pune",
    ]
    budget: int = Field(default=500, ge=1, le=100000)


class EvalTokenResponse(BaseModel):
    token: str


class UserProfileResponse(BaseModel):
    id: int
    diet: str
    allergens: list[str]
    city: str
    budget: int
    address: str | None


class AddToCartRequest(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=50)


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(ge=1, le=50)


class CartItemResponse(BaseModel):
    dish_id: str
    dish_name: str
    quantity: int
    unit_price: int
    subtotal: int


class CartResponse(BaseModel):
    cart_id: int | None
    restaurant_id: str | None
    restaurant_name: str | None
    items: list[CartItemResponse]
    total: int
    item_count: int


class OrderPreviewRequest(BaseModel):
    delivery_address: str = Field(min_length=5, max_length=300)


class OrderPreviewItem(BaseModel):
    dish_id: str
    dish_name: str
    quantity: int
    unit_price: int
    subtotal: int


class OrderPreviewResponse(BaseModel):
    cart_id: int
    restaurant_id: str
    restaurant_name: str
    items: list[OrderPreviewItem]
    subtotal: int
    delivery_fee: int
    total: int
    delivery_address: str
    estimated_prep_minutes: int
    requires_extra_confirmation: bool
    confirmation_id: str
    confirmation_expires_at: str


class PlaceOrderRequest(BaseModel):
    confirmation_id: str = Field(min_length=10, max_length=200)
    confirm_high_value: bool = False


class PlaceOrderResponse(BaseModel):
    message: str
    order_id: int
    status: str
    total: int


class OrderTrackingResponse(BaseModel):
    order_id: int
    status: str
    restaurant_name: str | None
    total: int
    delivery_address: str
    created_at: str


class AgentMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class AgentConversationResponse(BaseModel):
    conversation_id: str
    user_id: int
    created_at: str


class AgentMessageResponse(BaseModel):
    conversation_id: str
    reply: str
    preview: dict | None = None
    order: dict | None = None
    awaiting_confirmation: bool = False
    confirmation_stage: str | None = None
    tool_calls: list[str] = Field(default_factory=list)
