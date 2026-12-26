import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "forest" | "brass" | "terracotta";
}) {
  const tones = {
    muted: "bg-linen text-ink/80",
    forest: "bg-forest/10 text-forest",
    brass: "bg-brass/15 text-charcoal",
    terracotta: "bg-terracotta/10 text-terracotta",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
