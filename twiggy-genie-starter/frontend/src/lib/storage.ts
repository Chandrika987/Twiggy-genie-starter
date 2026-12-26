import type { SavedOrder, UserProfile } from "./types";

const TOKEN_KEY = "twiggy.token";
const PROFILE_KEY = "twiggy.profile";
const ORDERS_KEY = "twiggy.orders";
const CONVERSATION_KEY = "twiggy.conversationId";
const CONVERSATION_TURNS_KEY = "twiggy.conversationTurns";

export interface StoredChatTurn {
  role: "user" | "assistant";
  content: string;
  tool_calls?: string[];
}

function read<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function remove(key: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(key);
}

export const sessionStore = {
  getToken(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(TOKEN_KEY);
  },
  setToken(token: string) {
    window.localStorage.setItem(TOKEN_KEY, token);
  },
  getProfile(): UserProfile | null {
    return read<UserProfile>(PROFILE_KEY);
  },
  setProfile(profile: UserProfile) {
    write(PROFILE_KEY, profile);
  },
  getOrders(): SavedOrder[] {
    return read<SavedOrder[]>(ORDERS_KEY) ?? [];
  },
  addOrder(order: SavedOrder) {
    const next = [order, ...this.getOrders().filter((item) => item.id !== order.id)].slice(0, 20);
    write(ORDERS_KEY, next);
  },
  getConversationId(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(CONVERSATION_KEY);
  },
  setConversationId(id: string) {
    window.localStorage.setItem(CONVERSATION_KEY, id);
  },
  getConversationTurns(): StoredChatTurn[] {
    return read<StoredChatTurn[]>(CONVERSATION_TURNS_KEY) ?? [];
  },
  setConversationTurns(turns: StoredChatTurn[]) {
    write(CONVERSATION_TURNS_KEY, turns.slice(-80));
  },
  clearConversation() {
    remove(CONVERSATION_KEY);
    remove(CONVERSATION_TURNS_KEY);
  },
  clearOrders() {
    remove(ORDERS_KEY);
  },
  clearSession() {
    remove(TOKEN_KEY);
    remove(PROFILE_KEY);
    remove(CONVERSATION_KEY);
    remove(CONVERSATION_TURNS_KEY);
    remove(ORDERS_KEY);
  },
};
