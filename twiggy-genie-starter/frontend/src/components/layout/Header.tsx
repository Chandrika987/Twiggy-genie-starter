"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/context/SessionContext";
import { formatDiet } from "@/lib/format";

const links = [
  { href: "/", label: "Atelier" },
  { href: "/restaurants", label: "Kitchens" },
  { href: "/genie", label: "Genie" },
  { href: "/cart", label: "Cart" },
  { href: "/orders", label: "Orders" },
];

export function Header() {
  const pathname = usePathname();
  const { profile, cart } = useSession();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-forest/10 bg-ivory/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="font-display text-2xl tracking-tight text-forest">Twiggy</span>
          <span className="text-xs uppercase tracking-[0.28em] text-brass">Genie</span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm tracking-wide transition ${
                  active ? "text-forest" : "text-muted hover:text-forest"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {profile ? (
            <Link
              href="/profile"
              className="hidden text-xs uppercase tracking-[0.16em] text-muted hover:text-forest sm:block"
            >
              {profile.city} · {formatDiet(profile.diet)}
            </Link>
          ) : (
            <Link
              href="/profile"
              className="hidden text-xs uppercase tracking-[0.16em] text-forest sm:block"
            >
              Set preferences
            </Link>
          )}
          <Link
            href="/genie"
            className="hidden rounded-full border border-forest/15 p-2 text-forest hover:bg-cream md:inline-flex"
            aria-label="Open Genie"
          >
            <Sparkles size={16} />
          </Link>
          <Link
            href="/cart"
            className="relative rounded-full border border-forest/15 p-2 text-forest hover:bg-cream"
            aria-label={`Cart, ${cart.item_count} items`}
          >
            <ShoppingBag size={16} />
            {cart.item_count > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] text-ivory">
                {cart.item_count}
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            className="rounded-full border border-forest/15 p-2 text-forest md:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label="Toggle menu"
          >
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="border-t border-forest/10 bg-ivory px-4 py-4 md:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="text-sm text-forest"
              >
                {link.label}
              </Link>
            ))}
            <Link href="/profile" onClick={() => setOpen(false)} className="text-sm text-muted">
              Preferences
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
