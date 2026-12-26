"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { CITIES, CUISINES, PRICE_BANDS, type City } from "@/lib/constants";
import { useSession } from "@/context/SessionContext";
import { RestaurantCard } from "@/components/restaurant/RestaurantCard";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import type { Restaurant } from "@/lib/types";

function RestaurantsInner() {
  const params = useSearchParams();
  const { profile } = useSession();
  const [city, setCity] = useState<City>((params.get("city") as City) || "Bengaluru");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [cuisine, setCuisine] = useState(params.get("cuisine") ?? "");
  const [minRating, setMinRating] = useState(0);
  const [available, setAvailable] = useState(true);
  const [priceBand, setPriceBand] = useState("");
  const [withinBudget, setWithinBudget] = useState(false);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const cityParam = params.get("city");
    if (cityParam && CITIES.includes(cityParam as City)) {
      setCity(cityParam as City);
    } else if (profile?.city && CITIES.includes(profile.city as City)) {
      setCity(profile.city as City);
    }
    const qParam = params.get("q");
    if (qParam !== null) {
      setQ(qParam);
      setDebouncedQ(qParam);
    }
    const cuisineParam = params.get("cuisine");
    if (cuisineParam !== null) setCuisine(cuisineParam);
  }, [params, profile]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await api.searchRestaurants({
          city,
          q: debouncedQ.trim() || undefined,
          cuisine: cuisine || undefined,
          min_rating: minRating,
          available,
        });
        if (!cancelled) setRestaurants(result.restaurants);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Search failed.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [city, debouncedQ, cuisine, minRating, available, reload]);

  const visible = useMemo(() => {
    return restaurants.filter((restaurant) => {
      if (priceBand && String(restaurant.price_band) !== priceBand) return false;
      if (withinBudget && profile) {
        const band = Number(restaurant.price_band ?? 1);
        const maxBand = profile.budget <= 400 ? 1 : profile.budget <= 800 ? 2 : profile.budget <= 1500 ? 3 : 4;
        if (band > maxBand) return false;
      }
      return true;
    });
  }, [restaurants, priceBand, withinBudget, profile]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Discovery</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Kitchens</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          Results come from the live kitchen catalogue. Diet and allergen filtering happens on each
          menu, not at search. Price band is shown by the catalogue; budget is a client-side lens on
          that band.
        </p>
      </header>

      <div className="grid gap-3 rounded-[1.8rem] bg-cream p-4 lg:grid-cols-6">
        <label className="text-xs uppercase tracking-[0.14em] text-muted">
          City
          <select
            className="mt-1 w-full rounded-2xl bg-ivory px-3 py-2 text-sm text-ink"
            value={city}
            onChange={(event) => setCity(event.target.value as City)}
          >
            {CITIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-muted lg:col-span-2">
          Name
          <input
            className="mt-1 w-full rounded-2xl bg-ivory px-3 py-2 text-sm text-ink"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Restaurant name"
          />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-muted">
          Cuisine
          <select
            className="mt-1 w-full rounded-2xl bg-ivory px-3 py-2 text-sm text-ink"
            value={cuisine}
            onChange={(event) => setCuisine(event.target.value)}
          >
            <option value="">Any</option>
            {CUISINES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-muted">
          Min rating
          <select
            className="mt-1 w-full rounded-2xl bg-ivory px-3 py-2 text-sm text-ink"
            value={minRating}
            onChange={(event) => setMinRating(Number(event.target.value))}
          >
            <option value={0}>Any</option>
            <option value={3.5}>3.5+</option>
            <option value={4}>4.0+</option>
            <option value={4.5}>4.5+</option>
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-muted">
          Price band
          <select
            className="mt-1 w-full rounded-2xl bg-ivory px-3 py-2 text-sm text-ink"
            value={priceBand}
            onChange={(event) => setPriceBand(event.target.value)}
          >
            <option value="">Any</option>
            {PRICE_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label} {band.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} />
          Open now
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={withinBudget}
            onChange={(event) => setWithinBudget(event.target.checked)}
            disabled={!profile}
          />
          Prefer price bands near my budget
        </label>
      </div>

      {loading ? <PageLoading label="Searching kitchens…" /> : null}
      {error ? <ErrorState message={error} onRetry={() => setReload((value) => value + 1)} /> : null}
      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          title="No kitchens matched"
          body="Try another name, cuisine, or city. Closed restaurants are hidden when Open now is selected."
        />
      ) : null}
      {!loading && !error ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((restaurant) => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function RestaurantsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading kitchens…" />}>
      <RestaurantsInner />
    </Suspense>
  );
}
