export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export type City = (typeof CITIES)[number];

export const DIETS = [
  { value: "veg", label: "Vegetarian", hint: "Plant-based dishes only" },
  { value: "jain", label: "Jain", hint: "Vegetarian and Jain-friendly" },
  { value: "eggetarian", label: "Eggetarian", hint: "Vegetarian plus egg" },
  { value: "nonveg", label: "Non-vegetarian", hint: "No diet restriction" },
] as const;

export type Diet = (typeof DIETS)[number]["value"];

export const CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Seafood",
  "Healthy",
  "Desserts",
] as const;

export const ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
] as const;

export const PRICE_BANDS = [
  { value: "1", label: "₹", name: "Everyday" },
  { value: "2", label: "₹₹", name: "Comfortable" },
  { value: "3", label: "₹₹₹", name: "Elevated" },
  { value: "4", label: "₹₹₹₹", name: "Indulgent" },
] as const;

export const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number] | "CANCELLED";

export const DELIVERY_FEE_NOTE =
  "A ₹40 delivery fee is added at preview. Preparation time is returned by the kitchen; a route-based delivery ETA is not available.";
