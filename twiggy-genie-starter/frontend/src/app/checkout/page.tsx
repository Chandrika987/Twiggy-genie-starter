"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/context/SessionContext";
import { CartSummary } from "@/components/cart/CartSummary";
import { OrderPreviewCard } from "@/components/order/OrderPreviewCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import type { OrderPreview } from "@/lib/types";

export default function CheckoutPage() {
  const router = useRouter();
  const { ready, token, profile, cart, refreshCart, rememberOrder } = useSession();
  const [address, setAddress] = useState(profile?.address ?? "");
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [highValueAck, setHighValueAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [placedId, setPlacedId] = useState<number | null>(null);

  // Session hydration completes after the first render. Keep the saved address
  // in sync when the profile arrives instead of leaving checkout blank.
  useEffect(() => {
    if (profile?.address) setAddress(profile.address);
  }, [profile?.address]);

  if (!ready) return <PageLoading label="Restoring your session…" />;
  if (!token) {
    return (
      <EmptyState
        title="A profile is required to check out"
        body="Checkout uses your authenticated cart and a server-issued confirmation ID."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }

  async function createPreview() {
    if (!token) return;
    setPending(true);
    setError(null);
    setPreview(null);
    try {
      const result = await api.previewOrder(token, address.trim());
      setPreview(result);
      setHighValueAck(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed.");
    } finally {
      setPending(false);
    }
  }

  async function place() {
    if (!token || !preview) return;
    setPending(true);
    setError(null);
    try {
      const result = await api.placeOrder(
        token,
        preview.confirmation_id,
        preview.requires_extra_confirmation ? highValueAck : false,
      );
      rememberOrder({
        id: result.order_id,
        restaurant_name: preview.restaurant_name,
        total: result.total,
        placed_at: new Date().toISOString(),
      });
      setPlacedId(result.order_id);
      await refreshCart();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Placement failed.");
      }
    } finally {
      setPending(false);
    }
  }

  if (placedId) {
    return (
      <div className="rounded-[2rem] bg-forest px-8 py-14 text-center text-ivory">
        <p className="text-xs uppercase tracking-[0.24em] text-brass">Order placed</p>
        <h1 className="mt-3 font-display text-5xl">The kitchen has the ticket.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm text-ivory/75">
          Order #{placedId} is live. Track its status from the commerce API — status is not guessed
          in the browser.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button
            variant="secondary"
            className="border-ivory/30 text-ivory hover:bg-forest-mid"
            onClick={() => router.push(`/orders/${placedId}`)}
          >
            Track order
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-6">
        <header>
          <p className="text-xs uppercase tracking-[0.2em] text-brass">Checkout</p>
          <h1 className="mt-2 font-display text-5xl text-forest">Confirm the table</h1>
        </header>
        <CartSummary checkout />
      </div>

      <div className="space-y-6">
        {cart.items.length === 0 ? null : (
          <form
            className="rounded-3xl border border-linen bg-ivory p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void createPreview();
            }}
          >
            <label className="block text-xs uppercase tracking-[0.2em] text-muted">
              Delivery address
              <textarea
                required
                minLength={5}
                maxLength={300}
                rows={4}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Building, street, city"
                className="mt-2 w-full rounded-2xl border border-linen px-4 py-3 text-sm outline-none ring-forest focus:ring-2"
              />
            </label>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Preview does not place an order. Preparation time is kitchen-reported. There is no
              delivery ETA because no routing provider is configured.
            </p>
            <Button type="submit" className="mt-4" disabled={pending || address.trim().length < 5}>
              {pending && !preview ? "Preparing preview…" : "Generate preview"}
            </Button>
          </form>
        )}

        {preview ? (
          <div className="space-y-4">
            <OrderPreviewCard preview={preview} />
            {preview.requires_extra_confirmation ? (
              <label className="flex items-start gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={highValueAck}
                  onChange={(event) => setHighValueAck(event.target.checked)}
                />
                I explicitly confirm this high-value order over ₹2,000.
              </label>
            ) : null}
            <Button
              onClick={() => void place()}
              disabled={
                pending || (preview.requires_extra_confirmation && !highValueAck)
              }
              className="w-full"
            >
              {pending ? "Placing…" : "Place this order"}
            </Button>
          </div>
        ) : null}

        {error ? <p className="text-sm text-terracotta">{error}</p> : null}
      </div>
    </div>
  );
}
