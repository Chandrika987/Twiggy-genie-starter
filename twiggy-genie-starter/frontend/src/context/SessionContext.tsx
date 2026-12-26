"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api } from "@/lib/api";
import type { EvalTokenRequest } from "@/lib/types";
import { sessionStore } from "@/lib/storage";
import type { Cart, SavedOrder, UserProfile } from "@/lib/types";

const emptyCart: Cart = {
  cart_id: null,
  restaurant_id: null,
  restaurant_name: null,
  items: [],
  total: 0,
  item_count: 0,
};

interface SessionContextValue {
  ready: boolean;
  token: string | null;
  profile: UserProfile | null;
  cart: Cart;
  orders: SavedOrder[];
  loadingCart: boolean;
  startSession: (payload: EvalTokenRequest) => Promise<void>;
  endSession: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addToCart: (dishId: string, quantity?: number) => Promise<Cart>;
  updateQuantity: (dishId: string, quantity: number) => Promise<Cart>;
  removeItem: (dishId: string) => Promise<Cart>;
  rememberOrder: (order: SavedOrder) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<Cart>(emptyCart);
  const [orders, setOrders] = useState<SavedOrder[]>([]);
  const [loadingCart, setLoadingCart] = useState(false);

  const hydrate = useCallback(async () => {
    const stored = sessionStore.getToken();
    setOrders(sessionStore.getOrders());
    if (!stored) {
      setToken(null);
      setProfile(null);
      setCart(emptyCart);
      setReady(true);
      return;
    }
    try {
      const me = await api.me(stored);
      sessionStore.setProfile(me);
      setToken(stored);
      setProfile(me);
      const nextCart = await api.getCart(stored);
      setCart(nextCart);
    } catch {
      sessionStore.clearSession();
      setToken(null);
      setProfile(null);
      setCart(emptyCart);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const startSession = useCallback(async (payload: EvalTokenRequest) => {
    if (token) {
      try {
        await api.revoke(token);
      } catch {
        // Previous token may already be invalid.
      }
    }
    const { token: nextToken } = await api.createToken(payload);
    const me = await api.me(nextToken);
    sessionStore.setToken(nextToken);
    sessionStore.setProfile(me);
    sessionStore.clearConversation();
    sessionStore.clearOrders();
    setToken(nextToken);
    setProfile(me);
    setCart(emptyCart);
    setOrders([]);
  }, [token]);

  const endSession = useCallback(async () => {
    if (token) {
      try {
        await api.revoke(token);
      } catch {
        // Local sign-out still proceeds if the token is already invalid.
      }
    }
    sessionStore.clearSession();
    setToken(null);
    setProfile(null);
    setCart(emptyCart);
    setOrders([]);
  }, [token]);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCart(emptyCart);
      return;
    }
    setLoadingCart(true);
    try {
      setCart(await api.getCart(token));
    } finally {
      setLoadingCart(false);
    }
  }, [token]);

  const addToCart = useCallback(
    async (dishId: string, quantity = 1) => {
      if (!token) throw new Error("Set your dining preferences before adding dishes.");
      const result = await api.addToCart(token, dishId, quantity);
      setCart(result.cart);
      return result.cart;
    },
    [token],
  );

  const updateQuantity = useCallback(
    async (dishId: string, quantity: number) => {
      if (!token) throw new Error("You are not signed in.");
      const result = await api.updateCartItem(token, dishId, quantity);
      setCart(result.cart);
      return result.cart;
    },
    [token],
  );

  const removeItem = useCallback(
    async (dishId: string) => {
      if (!token) throw new Error("You are not signed in.");
      const result = await api.removeCartItem(token, dishId);
      setCart(result.cart);
      return result.cart;
    },
    [token],
  );

  const rememberOrder = useCallback((order: SavedOrder) => {
    sessionStore.addOrder(order);
    setOrders(sessionStore.getOrders());
  }, []);

  const value = useMemo(
    () => ({
      ready,
      token,
      profile,
      cart,
      orders,
      loadingCart,
      startSession,
      endSession,
      refreshCart,
      addToCart,
      updateQuantity,
      removeItem,
      rememberOrder,
    }),
    [
      ready,
      token,
      profile,
      cart,
      orders,
      loadingCart,
      startSession,
      endSession,
      refreshCart,
      addToCart,
      updateQuantity,
      removeItem,
      rememberOrder,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return context;
}

