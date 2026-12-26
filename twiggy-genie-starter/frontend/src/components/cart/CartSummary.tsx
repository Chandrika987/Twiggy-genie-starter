"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/context/SessionContext";
import { formatInr } from "@/lib/format";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export function CartSummary({ checkout = false }: { checkout?: boolean }) {
  const { cart, updateQuantity, removeItem, loadingCart } = useSession();
  const [error, setError] = useState<string | null>(null);

  async function changeQty(dishId: string, quantity: number) {
    setError(null);
    try {
      if (quantity < 1) {
        await removeItem(dishId);
        return;
      }
      await updateQuantity(dishId, quantity);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the cart.");
    }
  }

  if (!cart.items.length) {
    return (
      <EmptyState
        title="Your cart is empty"
        body="Choose a kitchen and add dishes that match your diet and allergen profile. A cart holds dishes from one restaurant at a time."
        action={<ButtonLink href="/restaurants">Browse kitchens</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Ordering from</p>
          <h2 className="font-display text-3xl text-forest">{cart.restaurant_name}</h2>
        </div>
        {cart.restaurant_id ? (
          <Link href={`/restaurants/${cart.restaurant_id}`} className="text-sm text-forest underline-offset-4 hover:underline">
            View menu
          </Link>
        ) : null}
      </div>

      <ul className="divide-y divide-linen rounded-3xl border border-linen bg-ivory">
        {cart.items.map((item) => (
          <li key={item.dish_id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-charcoal">{item.dish_name}</p>
              <p className="text-sm text-muted">
                {formatInr(item.unit_price)} each · line {formatInr(item.subtotal)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-full border border-linen">
                <button
                  type="button"
                  className="p-2 text-forest"
                  aria-label={`Decrease ${item.dish_name}`}
                  onClick={() => void changeQty(item.dish_id, item.quantity - 1)}
                >
                  <Minus size={14} />
                </button>
                <span className="min-w-8 text-center text-sm">{item.quantity}</span>
                <button
                  type="button"
                  className="p-2 text-forest"
                  aria-label={`Increase ${item.dish_name}`}
                  disabled={item.quantity >= 50}
                  onClick={() => void changeQty(item.dish_id, item.quantity + 1)}
                >
                  <Plus size={14} />
                </button>
              </div>
              <button
                type="button"
                className="rounded-full p-2 text-muted hover:text-terracotta"
                aria-label={`Remove ${item.dish_name}`}
                onClick={() => void changeQty(item.dish_id, 0)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2 rounded-3xl bg-cream px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted">{cart.item_count} items · kitchen subtotal</p>
          <p className="font-display text-3xl text-forest">{formatInr(cart.total)}</p>
          <p className="mt-1 text-xs text-muted">Delivery fee of ₹40 is applied at preview, not here.</p>
        </div>
        {checkout ? null : (
          <ButtonLink href="/checkout" className={loadingCart ? "pointer-events-none opacity-60" : ""}>
            Review and confirm
          </ButtonLink>
        )}
      </div>
      {error ? <p className="text-sm text-terracotta">{error}</p> : null}
    </div>
  );
}
