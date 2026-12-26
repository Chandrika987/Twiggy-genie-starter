"use client";

import { useState } from "react";
import { ALLERGENS, CITIES, DIETS, type City, type Diet } from "@/lib/constants";
import { formatAllergen } from "@/lib/format";
import type { EvalTokenRequest, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/Button";

interface ProfileFormProps {
  initial?: Partial<UserProfile>;
  submitLabel: string;
  onSubmit: (payload: EvalTokenRequest) => Promise<void>;
}

export function ProfileForm({ initial, submitLabel, onSubmit }: ProfileFormProps) {
  const [diet, setDiet] = useState<Diet>((initial?.diet as Diet) || "veg");
  const [city, setCity] = useState<City>((initial?.city as City) || "Bengaluru");
  const [budget, setBudget] = useState(initial?.budget ?? 800);
  const [allergens, setAllergens] = useState<string[]>(initial?.allergens ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function toggleAllergen(value: string) {
    setAllergens((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSubmit({ diet, city, budget, allergens });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save preferences.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-xs uppercase tracking-[0.2em] text-muted">Diet</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {DIETS.map((option) => (
            <label
              key={option.value}
              className={`cursor-pointer rounded-2xl border px-4 py-3 transition ${
                diet === option.value
                  ? "border-forest bg-forest text-ivory"
                  : "border-linen bg-ivory hover:border-forest/40"
              }`}
            >
              <input
                type="radio"
                name="diet"
                className="sr-only"
                checked={diet === option.value}
                onChange={() => setDiet(option.value)}
              />
              <span className="block font-medium">{option.label}</span>
              <span className={`mt-1 block text-xs ${diet === option.value ? "text-ivory/70" : "text-muted"}`}>
                {option.hint}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-xs uppercase tracking-[0.2em] text-muted">City</span>
          <select
            className="w-full rounded-2xl border border-linen bg-ivory px-4 py-3 text-sm outline-none ring-forest focus:ring-2"
            value={city}
            onChange={(event) => setCity(event.target.value as City)}
          >
            {CITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-xs uppercase tracking-[0.2em] text-muted">
            Budget per order (₹)
          </span>
          <input
            type="number"
            min={1}
            max={100000}
            value={budget}
            onChange={(event) => setBudget(Number(event.target.value))}
            className="w-full rounded-2xl border border-linen bg-ivory px-4 py-3 text-sm outline-none ring-forest focus:ring-2"
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-3 text-xs uppercase tracking-[0.2em] text-muted">
          Exclude allergens
        </legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((item) => {
            const selected = allergens.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleAllergen(item)}
                className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] transition ${
                  selected
                    ? "border-terracotta bg-terracotta text-ivory"
                    : "border-linen bg-ivory text-ink hover:border-forest/40"
                }`}
              >
                {formatAllergen(item)}
              </button>
            );
          })}
        </div>
      </fieldset>

      {error ? <p className="text-sm text-terracotta">{error}</p> : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
