import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
let csrf = "";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(method !== "GET" ? { "x-csrf-token": csrf } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      data.message || "The request could not be completed.",
      response.status,
      data.fields,
    );
  return data as T;
}
export async function initializeCsrf() {
  csrf = (await api<{ token: string }>("/auth/csrf")).token;
}
export type Preferences = {
  currency: string;
  travel_class: string;
  airlines: string[];
  price_alerts: boolean;
  recommendation_alerts: boolean;
};
export type User = {
  id: string;
  name: string;
  email: string;
  preferences: Preferences;
};
export type Segment = {
  origin: string;
  destination: string;
  departure: string;
  arrival: string;
  airline: string;
  flight_number: string;
  duration: number;
};
export type Flight = {
  id: string;
  origin: string;
  destination: string;
  outbound: Segment[];
  inbound: Segment[];
  departure_date: string;
  return_date: string | null;
  duration: number;
  stops: number;
  airlines: string[];
  passengers: number;
  travel_class: string;
  price: number;
  currency: string;
  first_departure: number;
};
export type Prediction = {
  status: string;
  recommendation: "Wait" | "Book Now" | null;
  current_price: number | null;
  currency: string;
  points: { date: string; price: number }[];
  purchase_date: string | null;
  savings: number | null;
  generated_at: number;
  reason: string | null;
  timezone: string;
};
export type Tracked = {
  id: string;
  flight: Flight;
  initial_price: number;
  current_recommendation: string | null;
  historical_recommendation: string | null;
  last_success_at: number;
  last_attempt_at: number;
  next_check_at: number;
  status: string;
  update_status: string;
  stale: boolean;
};
export type Notice = {
  id: string;
  kind: string;
  origin: string;
  destination: string;
  new_price: number;
  old_price: number | null;
  currency: string;
  created_at: number;
  read_at: number | null;
  offer_id: string;
};
export type Meta = {
  airports: { code: string; city: string; name: string; zone: string }[];
  airlines: Record<string, string>;
  classes: string[];
  currencies: string[];
  demo_mode: boolean;
};
export type Criteria = {
  origin: string;
  destination: string;
  departure_date: string;
  return_date: string | null;
  passengers: number;
  travel_class: string;
};
export const money = (value: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
export const dayLabel = (
  value: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) => new Date(value + "T12:00:00").toLocaleDateString("en-GB", options);
export const stamp = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export const duration = (minutes: number) =>
  `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
export const localTime = (value: string, zone: string) =>
  new Date(value).toLocaleTimeString("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
  });
export const isoDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const flightNumber = (number: string) =>
  number.replace(/^([A-Z0-9]{2})(\d+)$/, "$1 $2");
