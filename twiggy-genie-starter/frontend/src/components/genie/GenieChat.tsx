"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { sessionStore, type StoredChatTurn } from "@/lib/storage";
import { useSession } from "@/context/SessionContext";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { OrderPreviewCard } from "@/components/order/OrderPreviewCard";
import type { AgentMessageResponse, AgentStatus, OrderPreview } from "@/lib/types";
import { formatInr } from "@/lib/format";

function asPreview(value: AgentMessageResponse["preview"]): OrderPreview | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<OrderPreview>;
  if (!candidate.confirmation_id || !candidate.items || candidate.total === undefined) return null;
  return candidate as OrderPreview;
}

export function GenieChat() {
  const { token, profile, refreshCart, rememberOrder } = useSession();
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<StoredChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [awaiting, setAwaiting] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void api.agentStatus().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    const storedId = sessionStore.getConversationId();
    if (storedId) {
      setConversationId(storedId);
      setTurns(sessionStore.getConversationTurns());
    }
  }, []);

  useEffect(() => {
    if (conversationId) sessionStore.setConversationTurns(turns);
  }, [conversationId, turns]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns, pending]);

  async function ensureConversation() {
    if (!token) throw new Error("Set dining preferences first.");
    if (conversationId) return conversationId;
    const stored = sessionStore.getConversationId();
    if (stored) {
      setConversationId(stored);
      return stored;
    }
    const created = await api.createConversation(token);
    sessionStore.setConversationId(created.conversation_id);
    setConversationId(created.conversation_id);
    return created.conversation_id;
  }

  async function send(text: string) {
    if (!token || !text.trim()) return;
    setPending(true);
    setError(null);
    const message = text.trim();
    setTurns((current) => [...current, { role: "user", content: message }]);
    setDraft("");
    try {
      const id = await ensureConversation();
      const result = await api.sendAgentMessage(token, id, message);
      const nextPreview = applyResult(result);
      await refreshCart();
      if (result.order && typeof result.order === "object" && "order_id" in result.order) {
        const placed = result.order as { order_id: number; total?: number };
        rememberOrder({
          id: placed.order_id,
          restaurant_name: nextPreview?.restaurant_name ?? "Twiggy order",
          total: Number(placed.total ?? nextPreview?.total ?? 0),
          placed_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        sessionStore.clearConversation();
        setConversationId(null);
        setTurns((current) => current.slice(0, -1));
        setError("That conversation is no longer available. Send again to start a new one.");
      } else {
        setError(err instanceof Error ? err.message : "Genie could not reply.");
      }
    } finally {
      setPending(false);
    }
  }

  function applyResult(result: AgentMessageResponse) {
    setConversationId(result.conversation_id);
    setAwaiting(result.awaiting_confirmation);
    setStage(result.confirmation_stage);
    const nextPreview = asPreview(result.preview);
    if (result.order) setPreview(null);
    else if (nextPreview) setPreview(nextPreview);
    setTurns((current) => [
      ...current,
      {
        role: "assistant",
        content: result.reply,
        tool_calls: result.tool_calls,
      },
    ]);
    return nextPreview ?? preview;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  if (!token || !profile) {
    return (
      <p className="rounded-3xl bg-cream px-6 py-8 text-sm text-muted">
        Genie needs a verified dining profile. Set city, diet, budget, and allergens first.
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
      <section className="flex min-h-[70vh] flex-col overflow-hidden rounded-[2rem] border border-forest/10 bg-[linear-gradient(180deg,#f7f1e6_0%,#efe4cf_100%)]">
        <header className="flex items-center justify-between border-b border-forest/10 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest text-ivory">
              <Sparkles size={18} />
            </span>
            <div>
              <p className="font-display text-2xl text-forest">Genie</p>
              <p className="text-xs uppercase tracking-[0.18em] text-muted">
                {profile.city} · {profile.diet} · budget {formatInr(profile.budget)}
              </p>
            </div>
          </div>
          {status ? (
            <p className="max-w-[14rem] text-right text-[11px] leading-relaxed text-muted">
              {status.configured
                ? `${status.model} via live MCP tools`
                : "LLM key is not configured on the backend"}
            </p>
          ) : null}
        </header>

        <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
          {turns.length === 0 ? (
            <div className="mx-auto max-w-md py-12 text-center">
              <p className="font-display text-4xl text-forest">Ask as you would a maître d’.</p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Name a city dish, a cuisine, an allergy constraint, or a budget. Genie uses the same
                commerce tools as the rest of Twiggy — search, menu, cart, preview, place, track.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {[
                  "Find South Indian kitchens that are open",
                  "Show me a vegetarian menu under my budget",
                  "Add one safe starter and preview to 12 MG Road",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="rounded-full border border-forest/15 bg-ivory px-3 py-2 text-left text-xs text-forest hover:border-forest"
                    onClick={() => void send(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {turns.map((turn, index) => (
            <article
              key={`${turn.role}-${index}`}
              className={
                turn.role === "user"
                  ? "ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-forest px-4 py-3 text-sm text-ivory"
                  : "max-w-[90%] rounded-3xl rounded-bl-md bg-ivory px-4 py-3 text-sm leading-relaxed text-charcoal shadow-sm"
              }
            >
              <p className="whitespace-pre-wrap">{turn.content}</p>
              {turn.tool_calls && turn.tool_calls.length > 0 ? (
                <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-brass">
                  Tools: {turn.tool_calls.join(" · ")}
                </p>
              ) : null}
            </article>
          ))}
          {pending ? <Spinner label="Genie is consulting the kitchens…" /> : null}
        </div>

        {awaiting ? (
          <div className="flex flex-wrap gap-2 border-t border-forest/10 bg-cream/80 px-6 py-3">
            <Button onClick={() => void send(stage === "high_value_confirmation" ? "yes I confirm" : "yes I confirm")}>
              {stage === "high_value_confirmation" ? "Confirm high-value order" : "Confirm and place"}
            </Button>
            <Button variant="secondary" onClick={() => void send("no")}>
              Do not place it
            </Button>
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="border-t border-forest/10 bg-ivory px-4 py-4">
          {error ? <p className="mb-2 text-xs text-terracotta">{error}</p> : null}
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="genie-message">
              Message Genie
            </label>
            <textarea
              id="genie-message"
              rows={2}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask for a kitchen, a dish, or a cart change…"
              className="w-full resize-none rounded-2xl border border-linen bg-cream/40 px-4 py-3 text-sm outline-none ring-forest focus:ring-2"
            />
            <Button type="submit" disabled={pending || !draft.trim()} aria-label="Send">
              <Send size={16} />
            </Button>
          </div>
        </form>
      </section>

      <aside className="space-y-4">
        <div className="rounded-3xl bg-forest px-6 py-6 text-ivory">
          <p className="text-xs uppercase tracking-[0.2em] text-brass">How confirmation works</p>
          <p className="mt-3 text-sm leading-relaxed text-ivory/80">
            A preview is not an order. After Genie shows an itemized preview, confirm here. Totals
            above ₹2,000 need a second confirmation. Placement is gated by the backend, not by the
            model’s wording.
          </p>
        </div>
        {preview ? <OrderPreviewCard preview={preview} /> : (
          <div className="rounded-3xl border border-dashed border-forest/20 px-6 py-10 text-sm text-muted">
            Tool-driven previews will appear here when Genie prepares a checkout.
          </div>
        )}
      </aside>
    </div>
  );
}
