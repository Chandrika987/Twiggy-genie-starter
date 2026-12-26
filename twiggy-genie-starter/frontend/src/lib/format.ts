import { PRICE_BANDS } from "./constants";

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPriceBand(band: string | null | undefined): string {
  const match = PRICE_BANDS.find((item) => item.value === String(band));
  return match ? `${match.label} ${match.name}` : "Price unset";
}

export function formatAllergen(value: string): string {
  return value.replaceAll("_", " ");
}

export function formatDiet(diet: string): string {
  const labels: Record<string, string> = {
    veg: "Vegetarian",
    jain: "Jain",
    eggetarian: "Eggetarian",
    nonveg: "Non-vegetarian",
  };
  return labels[diet] ?? diet;
}

export function formatSpice(level: string | number | null | undefined): string {
  if (level === null || level === undefined || level === "") return "Spice unset";
  return `Spice ${level}`;
}

export function formatVegType(vegType: string, jainFriendly: boolean): string {
  const labels: Record<string, string> = {
    veg: "Vegetarian",
    egg: "Contains egg",
    nonveg: "Non-vegetarian",
  };
  const base = labels[vegType] ?? vegType;
  return jainFriendly ? `${base} · Jain friendly` : base;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function minutesLabel(minutes: number): string {
  return `${minutes} min prep`;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
