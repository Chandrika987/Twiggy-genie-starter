import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary:
    "bg-forest text-ivory hover:bg-forest-mid focus-visible:outline-forest disabled:bg-forest/40",
  secondary:
    "bg-transparent text-forest border border-forest/20 hover:border-forest hover:bg-cream focus-visible:outline-forest",
  ghost:
    "bg-transparent text-charcoal hover:text-forest hover:bg-cream/80 focus-visible:outline-forest",
  danger:
    "bg-terracotta text-ivory hover:bg-[#7a3122] focus-visible:outline-terracotta disabled:opacity-50",
};

interface CommonProps {
  children: ReactNode;
  className?: string;
  variant?: Variant;
}

export function Button({
  children,
  className = "",
  variant = "primary",
  ...props
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium tracking-wide transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  children,
  className = "",
  variant = "primary",
}: CommonProps & { href: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium tracking-wide transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
