"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { restaurantImage } from "@/lib/images";
import { formatDiet, formatAllergen } from "@/lib/format";
import { useSession } from "@/context/SessionContext";
import { DishCard } from "@/components/restaurant/DishCard";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import type { MenuResponse } from "@/lib/types";

export default function RestaurantMenuPage() {
  const params = useParams<{ id: string }>();
  const { token, addToCart } = useSession();
  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!token) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const result = await api.getMenu(params.id, token);
        if (!cancelled) setMenu(result);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Menu unavailable.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [params.id, token]);

  if (!token) {
    return (
      <EmptyState
        title="A profile unlocks the menu"
        body="Menus are filtered against your diet and allergen exclusions before they reach the page. Set preferences, then return."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }

  if (loading) return <PageLoading label="Fetching the filtered menu…" />;
  if (error) return <ErrorState message={error} />;
  if (!menu) return null;

  return (
    <div className="space-y-10">
      <section className="grid gap-8 overflow-hidden rounded-[2rem] bg-forest lg:grid-cols-[1.1fr_0.9fr]">
        <div className="px-8 py-10 text-ivory">
          <p className="text-xs uppercase tracking-[0.2em] text-brass">{menu.restaurant.cuisine}</p>
          <h1 className="mt-3 font-display text-5xl">{menu.restaurant.name}</h1>
          <p className="mt-4 text-sm text-ivory/70">
            {menu.restaurant.city} · kitchen rating {menu.restaurant.rating.toFixed(1)}
          </p>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-ivory/80">
            Showing {menu.count} dishes that already respect a {formatDiet(menu.diet)} profile
            {menu.excluded_allergens.length
              ? `, excluding ${menu.excluded_allergens.map(formatAllergen).join(", ")}`
              : ""}
            . The catalogue does not return free-form dish descriptions; facts below are from the API.
          </p>
        </div>
        <div className="relative min-h-64">
          <Image
            src={restaurantImage(menu.restaurant.cuisine, menu.restaurant.id)}
            alt=""
            fill
            className="object-cover"
            sizes="50vw"
          />
        </div>
      </section>

      {menu.menu.length === 0 ? (
        <EmptyState
          title="Nothing on this menu fits"
          body="Every dish was excluded by diet or allergen rules. Try another kitchen or adjust preferences."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {menu.menu.map((dish) => (
            <DishCard key={dish.id} dish={dish} onAdd={(id) => addToCart(id).then(() => undefined)} />
          ))}
        </div>
      )}
    </div>
  );
}
