"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { CITIES, CUISINES, type City } from "@/lib/constants";
import { CUISINE_IMAGES, HERO_IMAGE } from "@/lib/images";
import { formatInr } from "@/lib/format";
import { useSession } from "@/context/SessionContext";
import { RestaurantCard } from "@/components/restaurant/RestaurantCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { MenuDish, Restaurant } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const { token, profile } = useSession();
  const [city, setCity] = useState<City>("Bengaluru");
  const [query, setQuery] = useState("");
  const [featured, setFeatured] = useState<Restaurant[]>([]);
  const [dishes, setDishes] = useState<{ restaurant: Restaurant; dish: MenuDish }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.city && CITIES.includes(profile.city as City)) {
      setCity(profile.city as City);
    }
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await api.searchRestaurants({ city, available: true });
        if (cancelled) return;
        const top = result.restaurants.slice(0, 6);
        setFeatured(top);
        if (token && top.length) {
          const menus = await Promise.all(
            top.slice(0, 4).map(async (restaurant) => {
              try {
                const menu = await api.getMenu(restaurant.id, token);
                const dish = [...menu.menu].sort((a, b) => b.rating - a.rating)[0];
                return dish ? { restaurant, dish } : null;
              } catch {
                return null;
              }
            }),
          );
          if (!cancelled) {
            setDishes(menus.filter((item): item is { restaurant: Restaurant; dish: MenuDish } => Boolean(item)));
          }
        } else {
          setDishes([]);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load kitchens.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [city, token]);

  function search(event: FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams({ city });
    if (query.trim()) params.set("q", query.trim());
    router.push(`/restaurants?${params.toString()}`);
  }

  return (
    <div className="space-y-20">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-brass">Twiggy Genie</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05] text-forest sm:text-7xl">
            Dining, distilled to a wish.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            A quieter kind of food commerce. Search India’s kitchens, keep diet and allergens at the
            gate, and let Genie order with the same live API that powers checkout.
          </p>
          <form onSubmit={search} className="mt-8 flex flex-col gap-3 rounded-[1.75rem] bg-cream p-3 sm:flex-row sm:items-center">
            <select
              aria-label="City"
              value={city}
              onChange={(event) => setCity(event.target.value as City)}
              className="rounded-2xl bg-ivory px-4 py-3 text-sm outline-none"
            >
              {CITIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search a kitchen by name"
              className="flex-1 rounded-2xl bg-ivory px-4 py-3 text-sm outline-none"
            />
            <Button type="submit">
              Search <ArrowRight size={16} />
            </Button>
          </form>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/genie" variant="secondary">
              Speak with Genie
            </ButtonLink>
            <ButtonLink href="/profile" variant="ghost">
              {profile ? "Edit preferences" : "Set diet & city"}
            </ButtonLink>
          </div>
        </div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2.2rem] shadow-[0_40px_80px_-40px_rgba(30,58,47,0.7)]">
          <Image src={HERO_IMAGE} alt="A composed restaurant table" fill className="object-cover" priority />
          <div className="absolute inset-0 bg-gradient-to-t from-forest/70 via-transparent to-transparent" />
          <p className="absolute bottom-6 left-6 right-6 font-display text-3xl text-ivory">
            Authentic kitchens. Exact catalogues. No invented ETAs.
          </p>
        </div>
      </section>

      <section>
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-brass">Cuisines</p>
            <h2 className="mt-2 font-display text-4xl text-forest">A map of appetite</h2>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CUISINES.map((cuisine) => (
            <button
              key={cuisine}
              type="button"
              onClick={() =>
                router.push(`/restaurants?city=${encodeURIComponent(city)}&cuisine=${encodeURIComponent(cuisine)}`)
              }
              className="group relative aspect-[5/4] overflow-hidden rounded-3xl text-left"
            >
              <Image src={CUISINE_IMAGES[cuisine]} alt="" fill className="object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-charcoal/35" />
              <span className="absolute bottom-4 left-4 font-display text-2xl text-ivory">{cuisine}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-brass">Featured in {city}</p>
          <h2 className="mt-2 font-display text-4xl text-forest">Open kitchens, high regard</h2>
        </div>
        {loading ? <Spinner label="Fetching live kitchens…" /> : null}
        {error ? <p className="text-sm text-terracotta">{error}</p> : null}
        {!loading && !error ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        ) : null}
      </section>

      <section>
        <div className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-brass">Popular dishes</p>
          <h2 className="mt-2 font-display text-4xl text-forest">From menus you can actually order</h2>
        </div>
        {!token ? (
          <p className="rounded-3xl bg-cream px-6 py-8 text-sm text-muted">
            Menus are filtered by diet and allergens. Set preferences to see highest-rated dishes from
            open kitchens in {city}.
          </p>
        ) : dishes.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {dishes.map(({ restaurant, dish }) => (
              <button
                key={dish.id}
                type="button"
                onClick={() => router.push(`/restaurants/${restaurant.id}`)}
                className="rounded-3xl border border-linen bg-ivory px-6 py-5 text-left transition hover:border-forest/30"
              >
                <p className="text-xs uppercase tracking-[0.16em] text-muted">{restaurant.name}</p>
                <p className="mt-2 font-display text-2xl text-forest">{dish.name}</p>
                <p className="mt-1 text-sm text-muted">
                  {formatInr(dish.price)} · {dish.veg_type} · {dish.prep_minutes} min prep
                </p>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No filtered dishes were returned for this city yet.</p>
        )}
      </section>
    </div>
  );
}
