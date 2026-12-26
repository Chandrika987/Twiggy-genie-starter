import { formatDateTime, formatInr, minutesLabel } from "@/lib/format";
import type { OrderPreview } from "@/lib/types";

export function OrderPreviewCard({ preview }: { preview: OrderPreview }) {
  return (
    <section className="rounded-3xl border border-forest/15 bg-ivory p-6">
      <p className="text-xs uppercase tracking-[0.2em] text-brass">Order preview</p>
      <h3 className="mt-2 font-display text-3xl text-forest">{preview.restaurant_name}</h3>
      <p className="mt-2 text-sm text-muted">
        {preview.delivery_address}
      </p>
      <ul className="mt-5 space-y-2 text-sm">
        {preview.items.map((item) => (
          <li key={item.dish_id} className="flex justify-between gap-4">
            <span>
              {item.dish_name} × {item.quantity}
            </span>
            <span>{formatInr(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 border-t border-linen pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatInr(preview.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Delivery fee</dt>
          <dd>{formatInr(preview.delivery_fee)}</dd>
        </div>
        <div className="flex justify-between font-medium text-forest">
          <dt>Total</dt>
          <dd>{formatInr(preview.total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Kitchen preparation</dt>
          <dd>{minutesLabel(preview.estimated_prep_minutes)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        This is preparation time only. Twiggy does not currently provide a route-based delivery ETA.
        Confirmation expires {formatDateTime(preview.confirmation_expires_at)}.
      </p>
      {preview.requires_extra_confirmation ? (
        <p className="mt-3 rounded-2xl bg-terracotta/10 px-4 py-3 text-sm text-terracotta">
          This total is above ₹2,000 and needs an additional explicit confirmation.
        </p>
      ) : null}
    </section>
  );
}
