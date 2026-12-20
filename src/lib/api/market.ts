import "server-only";
import { authedFetch } from "./auth-call";
import type { DayChange, Holding, WatchItem } from "@/lib/home-types";

// Read helpers for market data and the catalog. All best effort: a failing
// lookup leaves the field empty instead of failing the whole screen.

type Price = { instrumentId: string; price: number | null; currency: string | null; label: string; previousClose: number | null };
type Candles = { stale: boolean; candles: { close: number | string }[] };
type Instrument = { id: string; kind: string; name: string; symbol: string; logoLink?: string | null };

/** Backend sends some decimals as strings (orders) and others as numbers (portfolio). */
export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Only https logo links from the catalog are passed to the browser. */
export function safeHttps(url: string | null | undefined): string | null {
  try {
    return url && new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export async function getPrices(request: Request, ids: string[]): Promise<Map<string, Price>> {
  const out = new Map<string, Price>();
  if (ids.length === 0) return out;
  const q = [...new Set(ids)].slice(0, 50).map(encodeURIComponent).join(",");
  const r = await authedFetch<Price[]>(request, `/marketdata/prices?instrumentIds=${q}`, { method: "GET" });
  if (r.ok) for (const p of r.data) out.set(p.instrumentId, { ...p, price: num(p.price), previousClose: num(p.previousClose) });
  return out;
}

export function changePercent(p?: Price): number | null {
  if (!p || p.price === null || !p.previousClose) return null;
  return ((p.price - p.previousClose) / p.previousClose) * 100;
}

/** Today's change in value across holdings that have both a price and a previous close. */
export function dayChange(holdings: Holding[], prices: Map<string, Price>): DayChange | null {
  let amount = 0;
  let base = 0;
  let any = false;
  for (const h of holdings) {
    const p = prices.get(h.instrumentId);
    if (!p || p.price === null || !p.previousClose) continue;
    any = true;
    amount += h.quantity * (p.price - p.previousClose);
    base += h.quantity * p.previousClose;
  }
  return any ? { amount, percent: base > 0 ? (amount / base) * 100 : null } : null;
}

/** Last 24 hours of hourly closes per instrument, for the small trend lines. */
export async function getSparklines(request: Request, ids: string[], max = 10) {
  const list = [...new Set(ids)].slice(0, max);
  const to = new Date();
  const from = new Date(to.getTime() - 24 * 3600_000);
  const q = `interval=1h&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
  const results = await Promise.all(
    list.map((id) => authedFetch<Candles>(request, `/marketdata/instruments/${encodeURIComponent(id)}/candles?${q}`, { method: "GET" })),
  );
  const out: Record<string, number[]> = {};
  results.forEach((r, i) => {
    if (!r.ok) return;
    const closes = r.data.candles.map((c) => num(c.close)).filter((n): n is number => n !== null);
    if (closes.length >= 2) out[list[i]] = closes;
  });
  return out;
}

/** Catalog details (kind, logo, name) for a few instruments. */
export async function getInstruments(request: Request, ids: string[], max = 20): Promise<Map<string, Instrument>> {
  const list = [...new Set(ids)].slice(0, max);
  const results = await Promise.all(
    list.map((id) => authedFetch<{ instrument: Instrument }>(request, `/catalog/instruments/${encodeURIComponent(id)}`, { method: "GET" })),
  );
  const out = new Map<string, Instrument>();
  results.forEach((r, i) => {
    if (r.ok) out.set(list[i], r.data.instrument);
  });
  return out;
}

export async function searchCatalog(request: Request, search: string, kind: "stock" | "etf" | null) {
  const params = new URLSearchParams({ limit: "25" });
  if (search) params.set("search", search);
  if (kind) params.set("kind", kind);
  const r = await authedFetch<{ items: Instrument[] }>(request, `/catalog/instruments?${params}`, { method: "GET" });
  return r.ok ? r.data.items : null;
}

/** Adds day change, kind and logo to watchlist rows. */
export function enrichWatch(items: WatchItem[], prices: Map<string, Price>, catalog: Map<string, Instrument>): WatchItem[] {
  return items.map((w) => ({
    ...w,
    changePercent: changePercent(prices.get(w.instrumentId)),
    kind: catalog.get(w.instrumentId)?.kind ?? null,
    logo: safeHttps(catalog.get(w.instrumentId)?.logoLink),
  }));
}

/**
 * Money and quantities go to the backend as plain decimal strings ("12.5", never
 * 12.5 or "1.2e-7"): its JSON reader rejects decimals sent as numbers.
 */
export function decimalString(value: number, maxDecimals = 8): string {
  return value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: maxDecimals });
}
