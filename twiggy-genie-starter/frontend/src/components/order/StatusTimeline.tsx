import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";

const labels: Record<string, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function StatusTimeline({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <p className="rounded-2xl bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
        This order was cancelled.
      </p>
    );
  }

  const currentIndex = ORDER_STATUSES.indexOf(status as (typeof ORDER_STATUSES)[number]);

  return (
    <ol className="grid gap-3 sm:grid-cols-5">
      {ORDER_STATUSES.map((step, index) => {
        const complete = index <= currentIndex;
        return (
          <li
            key={step}
            className={`rounded-2xl px-3 py-3 text-center text-xs uppercase tracking-[0.14em] ${
              complete ? "bg-forest text-ivory" : "bg-linen text-muted"
            }`}
          >
            {labels[step]}
          </li>
        );
      })}
    </ol>
  );
}
