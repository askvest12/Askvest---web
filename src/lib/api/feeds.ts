import "server-only";
import { authedFetch } from "./auth-call";
import { num, safeHttps } from "./market";
import type { Book, ChartRange, Checklist, Insight, Notification, Performance, Summary } from "@/lib/home-types";

// Read helpers for the newer backend modules. All best effort: a failed read
// returns null/empty so one section can't break the whole screen.

export const DISPLAY_CURRENCIES = ["USD", "EUR", "NGN", "GBP", "GHS"] as const;
export function parseCurrency(v: string | null): string {
  const c = (v ?? "USD").toUpperCase();
  return (DISPLAY_CURRENCIES as readonly string[]).includes(c) ? c : "USD";
}

type RawSummary = {
  currency: string;
  balance: number;
  empty: boolean;
  partial: boolean;
  todayChange: { amount: number; percent: number | null } | null;
  totalInvested: number;
  currentValue: number;
  cashValue: number;
  unrealizedGain: number;
  unrealizedGainPercent: number | null;
  realizedGain: number;
};

/** GET /{book}/portfolio/summary?currency=. A currency the backend has no rate for fails; callers fall back to USD. */
export async function loadSummary(request: Request, book: Book, currency: string) {
  const r = await authedFetch<RawSummary>(request, `/${book}/portfolio/summary?currency=${currency}`, { method: "GET" });
  if (!r.ok) return { ok: false as const, status: r.status, code: r.error.code };
  const s = r.data;
  const summary: Summary = {
    currency: s.currency,
    balance: num(s.balance) ?? 0,
    empty: s.empty,
    partial: s.partial,
    today: s.todayChange ? { amount: num(s.todayChange.amount) ?? 0, percent: num(s.todayChange.percent) } : null,
    totalInvested: num(s.totalInvested) ?? 0,
    currentValue: num(s.currentValue) ?? 0,
    cashValue: num(s.cashValue) ?? 0,
    unrealized: num(s.unrealizedGain) ?? 0,
    unrealizedPercent: num(s.unrealizedGainPercent),
    realized: num(s.realizedGain) ?? 0,
  };
  return { ok: true as const, summary };
}

const RANGE_PARAM: Record<ChartRange, string> = { "1D": "1d", "1W": "1w", "1M": "1m", "3M": "3m", "1Y": "1y", ALL: "all" };

type RawPerformance = { currency: string; points: { at: string; value: number | string }[]; change: { amount: number; percent: number | null } | null; partialHistory: boolean; empty: boolean };

/** GET /{book}/portfolio/performance?range=&currency=. */
export async function loadPerformance(request: Request, book: Book, range: ChartRange, currency: string): Promise<Performance | null> {
  const r = await authedFetch<RawPerformance>(request, `/${book}/portfolio/performance?range=${RANGE_PARAM[range]}&currency=${currency}`, { method: "GET" });
  if (!r.ok) return null;
  return {
    sample: false,
    empty: r.data.empty,
    partial: r.data.partialHistory,
    currency: r.data.currency,
    points: r.data.points.map((p) => num(p.value)).filter((n): n is number => n !== null),
    change: r.data.change ? { amount: num(r.data.change.amount) ?? 0, percent: num(r.data.change.percent) } : null,
  };
}

/** GET /onboarding/checklist. */
export async function loadChecklist(request: Request): Promise<Checklist | null> {
  const r = await authedFetch<{ completed: number; total: number; steps: { id: string; status: string; estimatedMinutes: number | null }[] }>(request, "/onboarding/checklist", { method: "GET" });
  if (!r.ok) return null;
  return {
    completed: r.data.completed,
    total: r.data.total,
    steps: r.data.steps.map((s) => ({ id: s.id, status: s.status === "done" ? "done" : s.status === "locked" ? "locked" : "pending", minutes: s.estimatedMinutes })),
  };
}

type RawInsight = { id: string; kind: string; label: string; headline: string; summary: string; imageLink: string | null; sourceName: string; sourceLink: string | null; percentMove: number | null; instrumentIds: string[]; publishedAt: string };

/** GET /insights?personalized=true. Boosts items linked to holdings and watchlist. */
export async function loadInsights(request: Request, limit = 3) {
  const r = await authedFetch<{ disclaimer: string; items: RawInsight[] }>(request, `/insights?personalized=true&limit=${limit}`, { method: "GET" });
  if (!r.ok) return { sample: false, disclaimer: null, items: [] as Insight[] };
  return {
    sample: false,
    disclaimer: r.data.disclaimer,
    items: r.data.items.map<Insight>((i) => ({
      id: i.id,
      tag: i.label.toUpperCase(),
      kind: i.kind.toUpperCase(),
      title: i.headline,
      summary: i.summary,
      publishedAt: i.publishedAt,
      source: i.sourceName,
      link: safeHttps(i.sourceLink),
      image: safeHttps(i.imageLink),
      move: num(i.percentMove),
    })),
  };
}

export async function loadUnread(request: Request): Promise<number> {
  const r = await authedFetch<{ unreadCount: number }>(request, "/notifications/unread-count", { method: "GET" });
  return r.ok ? r.data.unreadCount : 0;
}

type RawNotification = { id: string; category: string; book: string; type: string; title: string; body: string; createdAt: string; readAt: string | null };

export async function loadNotifications(request: Request) {
  const r = await authedFetch<{ items: RawNotification[]; unreadCount: number }>(request, "/notifications?limit=50", { method: "GET" });
  if (!r.ok) return null;
  return r.data.items.map<Notification>((n) => ({
    id: n.id,
    category: n.category,
    tab: n.category === "system" ? "updates" : "alerts",
    book: n.book,
    type: n.type,
    title: n.title,
    body: n.body,
    at: n.createdAt,
    unread: n.readAt === null,
  }));
}

type RawExplore = { instrumentId: string; symbol: string; name: string; kind: string; logoLink: string | null; watched: boolean; price: { price: number | string | null; currency: string | null; label: string; previousClose: number | string | null } | null };

/** GET /marketdata/popular: popular instruments with prices (new-account Home). */
export async function loadPopular(request: Request, limit = 3) {
  const r = await authedFetch<RawExplore[]>(request, `/marketdata/popular?limit=${limit}`, { method: "GET" });
  if (!r.ok) return [];
  return r.data.map((i) => {
    const p = num(i.price?.price);
    const prev = num(i.price?.previousClose);
    return {
      instrumentId: i.instrumentId,
      symbol: i.symbol,
      name: i.name,
      kind: i.kind,
      logo: safeHttps(i.logoLink),
      price: p,
      currency: i.price?.currency ?? null,
      label: i.price?.label ?? "unavailable",
      changePercent: p !== null && prev ? ((p - prev) / prev) * 100 : null,
    };
  });
}
