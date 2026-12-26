import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { formatPriceBand } from "@/lib/format";
import { restaurantImage } from "@/lib/images";
import type { Restaurant } from "@/lib/types";

export function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  return (
    <Link
      href={`/restaurants/${restaurant.id}`}
      className="group overflow-hidden rounded-3xl bg-ivory shadow-[0_20px_50px_-32px_rgba(30,58,47,0.45)] ring-1 ring-forest/10 transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-30px_rgba(30,58,47,0.55)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Image
          src={restaurantImage(restaurant.cuisine, restaurant.id)}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-transparent to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <Badge tone={restaurant.is_open ? "forest" : "terracotta"}>
            {restaurant.is_open ? "Open" : "Closed"}
          </Badge>
          <span className="text-sm text-ivory">{restaurant.rating.toFixed(1)}</span>
        </div>
      </div>
      <div className="space-y-2 px-5 py-5">
        <p className="text-xs uppercase tracking-[0.18em] text-muted">{restaurant.cuisine}</p>
        <h3 className="font-display text-2xl leading-tight text-forest">{restaurant.name}</h3>
        <p className="text-sm text-muted">
          {restaurant.city} · {formatPriceBand(restaurant.price_band)}
        </p>
      </div>
    </Link>
  );
}
