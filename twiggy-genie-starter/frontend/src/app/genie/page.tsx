"use client";

import { GenieChat } from "@/components/genie/GenieChat";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { PageLoading } from "@/components/ui/Spinner";
import { useSession } from "@/context/SessionContext";

export default function GeniePage() {
  const { ready, token } = useSession();

  if (!ready) return <PageLoading label="Restoring your session…" />;
  if (!token) {
    return (
      <EmptyState
        title="Genie needs a verified guest"
        body="Conversations are user-bound. Create a dining profile so the agent can call authenticated MCP tools with your token."
        action={<ButtonLink href="/profile">Set preferences</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-brass">Concierge</p>
        <h1 className="mt-2 font-display text-5xl text-forest">Order in conversation</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This is the live Genie agent talking to the FastAPI backend. If the LLM key is unset, the
          API returns HTTP 503 and commerce still works from the kitchen pages.
        </p>
      </header>
      <GenieChat />
    </div>
  );
}
