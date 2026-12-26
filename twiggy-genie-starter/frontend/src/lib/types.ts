import type { City, Diet, OrderStatus } from "./constants";

export interface EvalTokenRequest {
  diet: Diet;
  allergens: string[];
  city: City;
  budget: number;
}

export interface UserProfile {
  id: number;
  diet: string;
  allergens: string[];
  city: string;
  budget: number;
  address: string | null;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  price_band: string | null;
  is_open: boolean;
}

export interface RestaurantSearchResponse {
  count: number;
  restaurants: Restaurant[];
}

export interface MenuDish {
  id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: string | number | null;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface MenuResponse {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    rating: number;
  };
  diet: string;
  excluded_allergens: string[];
  count: number;
  menu: MenuDish[];
}

export interface CartItem {
  dish_id: string;
  dish_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Cart {
  cart_id: number | null;
  restaurant_id: string | null;
  restaurant_name: string | null;
  items: CartItem[];
  total: number;
  item_count: number;
}

export interface CartMutationResponse {
  message: string;
  cart: Cart;
}

export interface OrderPreview {
  message?: string;
  cart_id: number;
  restaurant_id: string;
  restaurant_name: string;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  delivery_address: string;
  estimated_prep_minutes: number;
  requires_extra_confirmation: boolean;
  confirmation_id: string;
  confirmation_expires_at: string;
}

export interface PlaceOrderResponse {
  message: string;
  order_id: number;
  status: string;
  total: number;
}

export interface OrderTracking {
  order_id: number;
  status: OrderStatus;
  restaurant_name: string | null;
  total: number;
  delivery_address: string;
  created_at: string;
}

export interface AgentStatus {
  provider: string;
  model: string;
  configured: boolean;
  mcp_url: string;
  delivery_eta: string;
}

export interface AgentConversation {
  conversation_id: string;
  user_id: number;
  created_at: string;
}

export interface AgentMessageResponse {
  conversation_id: string;
  reply: string;
  preview: OrderPreview | Record<string, unknown> | null;
  order: PlaceOrderResponse | Record<string, unknown> | null;
  awaiting_confirmation: boolean;
  confirmation_stage: string | null;
  tool_calls: string[];
}

export interface SavedOrder {
  id: number;
  restaurant_name: string;
  total: number;
  placed_at: string;
}
