"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/context/SessionContext";
import { formatDateTime, formatInr } from "@/lib/format";
import { StatusTimeline } from "@/components/order/StatusTimeline";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import type { OrderTracking } from "@/lib/types";
import type { OrderStatus } from "@/lib/constants";

export default function OrderTrackPage() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);
  const { ready, token } = useSession();
  const [order, setOrder] = useState<OrderTracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!token || Number.isNaN(orderId)) return;
    try {
      setOrder(await api.trackOrder(token, orderId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this order.");
    }
  }, [token, orderId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function cancel() {
    if (!token) return;
    setPending(true);
    try {
      await api.cancelOrder(token, orderId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed.");
    } finally {
      setPending(false);
    }
  }

  async function advance() {
    if (!token) return;
    setPending(true);
    try {
      await api.advanceOrder(token, orderId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status could not advance.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) return <PageLoading label="Restoring your session…" />;
  if (!token) {
    return (
      <EmptyState
        title="Authentication required"
        body="Order tracking is scoped to the bearer token that placed it."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }
  if (Number.isNaN(orderId)) return <ErrorState message="That order id is not valid." />;
  if (error && !order) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!order) return <PageLoading label="Fetching live status…" />;

  const cancellable = order.status === "PLACED" || order.status === "CONFIRMED";
  const advanceable = ["PLACED", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY"].includes(order.status);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Tracking</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Order #{order.order_id}</h1>
        <p className="mt-3 text-sm text-muted">
          {order.restaurant_name} · {formatInr(order.total)} · placed {formatDateTime(order.created_at)}
        </p>
      </header>

      <StatusTimeline status={order.status as OrderStatus} />

      <section className="rounded-3xl bg-cream px-6 py-5 text-sm leading-relaxed text-muted">
        Delivering to {order.delivery_address}. Status refreshes from the API every eight seconds.
        The kitchen progression control calls the simulated `/advance` endpoint — it does not invent
        a delivery clock.
      </section>

      {error ? <p className="text-sm text-terracotta">{error}</p> : null}

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => void load()} disabled={pending}>
          Refresh now
        </Button>
        {cancellable ? (
          <Button variant="danger" onClick={() => void cancel()} disabled={pending}>
            Cancel order
          </Button>
        ) : null}
        {advanceable ? (
          <Button variant="ghost" onClick={() => void advance()} disabled={pending}>
            Simulate next kitchen status
          </Button>
        ) : null}
      </div>
    </div>
  );
}
