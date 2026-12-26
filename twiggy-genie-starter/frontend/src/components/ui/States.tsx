import type { ReactNode } from "react";
import { Button } from "./Button";

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-forest/20 bg-cream/40 px-8 py-14 text-center">
      <p className="font-display text-3xl text-forest">{title}</p>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "We could not complete that request",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-3xl border border-terracotta/20 bg-ivory px-8 py-10 text-center">
      <p className="font-display text-3xl text-terracotta">{title}</p>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted">{message}</p>
      {onRetry ? (
        <Button className="mt-6" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
