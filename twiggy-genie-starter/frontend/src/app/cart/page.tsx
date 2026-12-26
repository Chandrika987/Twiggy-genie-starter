"use client";

import { CartSummary } from "@/components/cart/CartSummary";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import { useSession } from "@/context/SessionContext";

export default function CartPage() {
  const { ready, token } = useSession();

  if (!ready) return <PageLoading label="Restoring your session…" />;
  if (!token) {
    return (
      <EmptyState
        title="Sign in with a dining profile"
        body="Carts are bound to the bearer token issued by the commerce API."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Cart</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Your table</h1>
      </header>
      <CartSummary />
    </div>
  );
}
