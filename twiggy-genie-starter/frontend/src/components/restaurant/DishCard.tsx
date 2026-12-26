"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatAllergen, formatInr, formatSpice, formatVegType, minutesLabel } from "@/lib/format";
import type { MenuDish } from "@/lib/types";

export function DishCard({
  dish,
  onAdd,
}: {
  dish: MenuDish;
  onAdd: (dishId: string) => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await onAdd(dish.id);
      setMessage("Added to cart");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add this dish.");
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="flex h-full flex-col justify-between rounded-3xl border border-linen bg-ivory p-5">
      <div>
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-2xl leading-tight text-forest">{dish.name}</h3>
          <p className="shrink-0 text-sm font-medium text-charcoal">{formatInr(dish.price)}</p>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {formatVegType(dish.veg_type, dish.jain_friendly)} · {formatSpice(dish.spice_level)} ·{" "}
          {minutesLabel(dish.prep_minutes)}
          {dish.rating ? ` · ${dish.rating.toFixed(1)} kitchen rating` : ""}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="forest">{dish.veg_type}</Badge>
          {dish.jain_friendly ? <Badge tone="brass">Jain</Badge> : null}
          {dish.allergens.map((item) => (
            <Badge key={item} tone="terracotta">
              {formatAllergen(item)}
            </Badge>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <Button onClick={() => void add()} disabled={pending} className="w-full">
          {pending ? "Adding…" : "Add to cart"}
        </Button>
        {message ? <p className="mt-2 text-center text-xs text-forest">{message}</p> : null}
        {error ? <p className="mt-2 text-center text-xs text-terracotta">{error}</p> : null}
      </div>
    </article>
  );
}
