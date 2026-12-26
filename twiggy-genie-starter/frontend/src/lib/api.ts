import type {
  AgentConversation,
  AgentMessageResponse,
  AgentStatus,
  Cart,
  CartMutationResponse,
  EvalTokenRequest,
  MenuResponse,
  OrderPreview,
  OrderTracking,
  PlaceOrderResponse,
  RestaurantSearchResponse,
  UserProfile,
} from "./types";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

function detailToMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: unknown }).msg);
        }
        return JSON.stringify(item);
      })
      .join(" ");
  }
  if (detail && typeof detail === "object") {
    const record = detail as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (typeof record.instruction === "string") return record.instruction;
  }
  return "Request failed.";
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
  } = {},
): Promise<T> {
  const origin =
    API_BASE ||
    (typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:3000");
  const url = new URL(path, origin);
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }

  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await fetch(url.toString(), {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? (payload as { detail: unknown }).detail
        : payload;
    throw new ApiError(response.status, detail, detailToMessage(detail));
  }

  return payload as T;
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  createToken: (body: EvalTokenRequest) =>
    request<{ token: string }>("/api/eval/token", { method: "POST", body }),

  me: (token: string) => request<UserProfile>("/api/me", { token }),

  revoke: (token: string) =>
    request<{ message: string }>("/api/eval/revoke", { method: "POST", token }),

  searchRestaurants: (query: {
    city: string;
    q?: string;
    cuisine?: string;
    min_rating?: number;
    available?: boolean;
  }) => request<RestaurantSearchResponse>("/api/restaurants", { query }),

  getMenu: (restaurantId: string, token: string) =>
    request<MenuResponse>(`/api/restaurants/${encodeURIComponent(restaurantId)}/menu`, {
      token,
    }),

  getCart: (token: string) => request<Cart>("/api/cart", { token }),

  addToCart: (token: string, dishId: string, quantity = 1) =>
    request<CartMutationResponse>("/api/cart/add", {
      method: "POST",
      token,
      body: { dish_id: dishId, quantity },
    }),

  updateCartItem: (token: string, dishId: string, quantity: number) =>
    request<CartMutationResponse>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: "PATCH",
      token,
      body: { quantity },
    }),

  removeCartItem: (token: string, dishId: string) =>
    request<CartMutationResponse>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: "DELETE",
      token,
    }),

  previewOrder: (token: string, deliveryAddress: string) =>
    request<OrderPreview>("/api/orders/preview", {
      method: "POST",
      token,
      body: { delivery_address: deliveryAddress },
    }),

  placeOrder: (token: string, confirmationId: string, confirmHighValue = false) =>
    request<PlaceOrderResponse>("/api/orders/place", {
      method: "POST",
      token,
      body: {
        confirmation_id: confirmationId,
        confirm_high_value: confirmHighValue,
      },
    }),

  trackOrder: (token: string, orderId: number) =>
    request<OrderTracking>(`/api/orders/${orderId}/track`, { token }),

  cancelOrder: (token: string, orderId: number) =>
    request<{ order_id: number; status: string }>(`/api/orders/${orderId}/cancel`, {
      method: "POST",
      token,
    }),

  advanceOrder: (token: string, orderId: number) =>
    request<{ order_id: number; status: string }>(`/api/orders/${orderId}/advance`, {
      method: "POST",
      token,
    }),

  agentStatus: () => request<AgentStatus>("/api/agent/status"),

  createConversation: (token: string) =>
    request<AgentConversation>("/api/agent/conversations", { method: "POST", token }),

  sendAgentMessage: (token: string, conversationId: string, message: string) =>
    request<AgentMessageResponse>(
      `/api/agent/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: "POST", token, body: { message } },
    ),
};

export { API_BASE };
