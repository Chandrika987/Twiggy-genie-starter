"use client";

import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { Button } from "@/components/ui/Button";
import { PageLoading } from "@/components/ui/Spinner";
import { useSession } from "@/context/SessionContext";
import { formatDiet, formatInr, formatAllergen } from "@/lib/format";

export default function ProfilePage() {
  const router = useRouter();
  const { ready, profile, startSession, endSession } = useSession();

  if (!ready) return <PageLoading label="Restoring your session…" />;

  return (
    <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Preferences</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Your dining profile</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          The backend issues an opaque bearer token per profile. Changing city, diet, budget, or
          allergens creates a new user session — carts do not carry over, because they are bound to
          the previous token.
        </p>
        {profile ? (
          <div className="mt-8 rounded-3xl bg-forest px-6 py-6 text-ivory">
            <p className="font-display text-3xl">{profile.city}</p>
            <p className="mt-2 text-sm text-ivory/75">
              {formatDiet(profile.diet)} · budget {formatInr(profile.budget)}
            </p>
            <p className="mt-3 text-xs uppercase tracking-[0.14em] text-brass">
              {profile.allergens.length
                ? profile.allergens.map(formatAllergen).join(" · ")
                : "No allergen exclusions"}
            </p>
            <Button
              variant="secondary"
              className="mt-6 border-ivory/20 text-ivory hover:bg-forest-mid"
              onClick={() => void endSession()}
            >
              End session
            </Button>
          </div>
        ) : null}
      </div>
      <div className="rounded-[2rem] border border-linen bg-ivory p-6 sm:p-8">
        <ProfileForm
          initial={profile ?? undefined}
          submitLabel={profile ? "Issue a new token" : "Begin ordering"}
          onSubmit={async (payload) => {
            await startSession(payload);
            router.push("/restaurants");
          }}
        />
      </div>
    </div>
  );
}
