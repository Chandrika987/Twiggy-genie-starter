"use client";

import Link from "next/link";
import { useSession } from "@/context/SessionContext";
import { formatDateTime, formatInr } from "@/lib/format";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";

export default function OrdersPage() {
  const { ready, token, orders } = useSession();

  if (!ready) return <PageLoading label="Restoring your session…" />;
  if (!token) {
    return (
      <EmptyState
        title="Orders need a session"
        body="The API tracks orders by authenticated user. There is no public order list endpoint, so this page shows orders placed in this browser after a successful placement."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }

  if (!orders.length) {
    return (
      <EmptyState
        title="No tracked orders yet"
        body="Place an order from checkout or Genie. Tracking IDs are stored locally because the API does not list historical orders."
        action={<ButtonLink href="/restaurants">Find a kitchen</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Orders</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Tickets</h1>
      </header>
      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id}>
            <Link
              href={`/orders/${order.id}`}
              className="flex items-center justify-between rounded-3xl border border-linen bg-ivory px-6 py-5 hover:border-forest/30"
            >
              <div>
                <p className="font-display text-2xl text-forest">#{order.id}</p>
                <p className="text-sm text-muted">
                  {order.restaurant_name} · {formatDateTime(order.placed_at)}
                </p>
              </div>
              <p className="text-sm">{formatInr(order.total)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
