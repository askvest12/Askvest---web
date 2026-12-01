import "server-only";
import { sampleInsights, sampleNotifications, samplePerformance } from "./sample-data";
import type { Activity, Book, ChartRange, ExploreItem, GiftReceipt, GiftSetup, HomeData, Notification, Performance, Portfolio, PortfolioDetail, Summary } from "@/lib/home-types";

// Dev mocks for the app screens, used while BACKEND_API_URL is empty. State
// lives in memory and resets when the dev server restarts:
//   1. Practice is blocked until Terms + Privacy are accepted (like the real API)
//   2. Then the practice account must be started
//   3. Real money stays blocked on identity verification (KYC)

const state = { consented: false, practiceStarted: false, watch: new Set(["microsoft", "amazon", "alphabet"]), read: new Set<string>(), readAll: false };

export const mockActions = {
  consent: () => void (state.consented = true),
  startPractice: () => void (state.practiceStarted = true),
  setWatched: (id: string, watched: boolean) => void (watched ? state.watch.add(id) : state.watch.delete(id)),
  readNotifications: (id: string | null) => void (id ? state.read.add(id) : (state.readAll = true)),
};

const RATES: Record<string, number> = { USD: 1, EUR: 0.92, NGN: 1540, GBP: 0.79, GHS: 15.2 };

function mockSummary(p: Portfolio, currency: string): Summary {
  const r = RATES[currency] ?? 1;
  const t = p.totals;
  return {
    currency,
    balance: t.totalValue * r,
    empty: false,
    partial: false,
    today: { amount: 14.6 * r, percent: 0.34 },
    totalInvested: t.costBasis * r,
    currentValue: t.holdingsValue * r,
    cashValue: t.cash * r,
    unrealized: t.unrealized * r,
    unrealizedPercent: t.costBasis ? (t.unrealized / t.costBasis) * 100 : null,
    realized: t.realized * r,
  };
}

export function mockPerformance(range: ChartRange): Performance {
  return samplePerformance(range);
}

export function mockNotifications(): Notification[] {
  return sampleNotifications().map((n) => ({ ...n, unread: n.unread && !state.readAll && !state.read.has(n.id) }));
}

export function mockGiftSetup(): GiftSetup {
  return {
    available: true,
    reason: null,
    cash: 1550.78,
    items: [
      { instrumentId: "apple", symbol: "AAPL", name: "Apple Inc.", logo: null, price: 227.52, tokenId: "6f1c2a8e-1111-4c2d-9a00-000000000001", available: 6 },
      { instrumentId: "nvidia", symbol: "NVDA", name: "NVIDIA", logo: null, price: 138.75, tokenId: "6f1c2a8e-1111-4c2d-9a00-000000000002", available: 10 },
    ],
  };
}

export function mockGiftCreate(): GiftReceipt {
  const now = new Date();
  return { sample: true, id: crypto.randomUUID(), claimCode: "K7Q2-9XMT", status: "pending", sentAt: now.toISOString(), expiresAt: new Date(now.getTime() + 7 * 864e5).toISOString() };
}

const CATALOG = [
  { instrumentId: "apple", symbol: "AAPL", name: "Apple Inc.", kind: "stock", price: 227.52, changePercent: 0.84 },
  { instrumentId: "nvidia", symbol: "NVDA", name: "NVIDIA", kind: "stock", price: 138.75, changePercent: 1.92 },
  { instrumentId: "us-500-index-etf", symbol: "US500", name: "US 500 Index ETF", kind: "etf", price: 511.26, changePercent: 0.21 },
  { instrumentId: "microsoft", symbol: "MSFT", name: "Microsoft", kind: "stock", price: 421.3, changePercent: -0.32 },
  { instrumentId: "amazon", symbol: "AMZN", name: "Amazon", kind: "stock", price: 198.4, changePercent: 0.45 },
  { instrumentId: "alphabet", symbol: "GOOGL", name: "Alphabet", kind: "stock", price: 176.85, changePercent: 1.1 },
];

function wave(seed: number, up: boolean) {
  return Array.from({ length: 24 }, (_, i) => 100 + Math.sin(i / 2 + seed) * 2 + (up ? i : -i) * 0.25);
}
const sparklines = Object.fromEntries(CATALOG.map((c, i) => [c.instrumentId, wave(i, c.changePercent >= 0)]));

const practicePortfolio = (): Portfolio => ({
  book: "practice",
  asOf: new Date().toISOString(),
  valuationCurrency: "USD",
  partial: false,
  holdings: [
    { instrumentId: "apple", symbol: "AAPL", name: "Apple Inc.", kind: "stock", logo: null, quantity: 6, costBasis: 1290, averageCostPerUnit: 215, latestPrice: 227.52, marketValue: 1365.12, unrealizedProfit: 75.12, unrealizedProfitPercent: 5.82, flags: [] },
    { instrumentId: "nvidia", symbol: "NVDA", name: "NVIDIA", kind: "stock", logo: null, quantity: 10, costBasis: 1170, averageCostPerUnit: 117, latestPrice: 138.75, marketValue: 1387.5, unrealizedProfit: 217.5, unrealizedProfitPercent: 18.59, flags: [] },
    { instrumentId: "us-500-index-etf", symbol: "US500", name: "US 500 Index ETF", kind: "etf", logo: null, quantity: 3, costBasis: 1490, averageCostPerUnit: 496.67, latestPrice: 511.26, marketValue: 1533.78, unrealizedProfit: 43.78, unrealizedProfitPercent: 2.94, flags: [] },
  ],
  totals: { cash: 5900, holdingsValue: 4286.4, costBasis: 3950, unrealized: 336.4, realized: 42.15, income: 0, totalValue: 10186.4 },
});

function bookState(book: Book) {
  const practiceBlockers = state.consented ? [] : [{ code: "consent_required", message: "Accept the current documents: terms, privacy." }];
  if (book === "real") return { state: { status: "blocked" as const, blockers: [...practiceBlockers, { code: "kyc_required", message: "Identity verification has not been started." }] }, documents: [] };
  if (!state.consented) {
    return {
      state: { status: "blocked" as const, blockers: practiceBlockers },
      documents: [
        { type: "terms", version: "dev-1", url: "https://askvest.example/legal/terms", requiredFor: "practice", accepted: false },
        { type: "privacy", version: "dev-1", url: "https://askvest.example/legal/privacy", requiredFor: "practice", accepted: false },
      ],
    };
  }
  if (!state.practiceStarted) return { state: { status: "not_started" as const, startingCredits: null }, documents: [] };
  return { state: { status: "ready" as const, portfolio: practicePortfolio() }, documents: [] };
}

export function mockHome(requested: Book | null, currency: string): HomeData {
  const book: Book = requested ?? "practice";
  const { state: s, documents } = bookState(book);
  const summary = s.status === "ready" ? mockSummary(s.portfolio, currency) : null;
  return {
    user: { fullName: "Amara Okafor", email: "amara@email.com" },
    practiceAllowed: state.consented,
    realAllowed: false,
    book,
    state: s,
    documents,
    watchlist: CATALOG.filter((c) => state.watch.has(c.instrumentId)).map((c) => ({ ...c, currency: "USD", label: "delayed", logo: null })),
    sparklines,
    currency: summary ? currency : "USD",
    summary,
    today: summary?.today ?? null,
    // Real money is blocked on identity in mock mode, so Real shows "Finish setting up".
    checklist:
      book === "real"
        ? { completed: 1, total: 4, steps: [{ id: "create_account", status: "done", minutes: null }, { id: "verify_identity", status: "pending", minutes: 2 }, { id: "add_money", status: "locked", minutes: null }, { id: "first_investment", status: "pending", minutes: null }] }
        : null,
    popular: book === "real" ? CATALOG.slice(0, 3).map((c) => ({ ...c, currency: "USD", label: "delayed", logo: null })) : [],
    recent: [],
    insights: sampleInsights(),
    unread: mockNotifications().filter((n) => n.unread).length,
  };
}

const ACTIVITY: Activity[] = [
  { id: "a1", kind: "buy", title: "Bought Apple Inc.", detail: "AAPL · Nov 14, 2026", amount: -455.04, status: "completed", at: "2026-11-14T10:00:00Z" },
  { id: "a2", kind: "buy", title: "Buy NVIDIA", detail: "NVDA · Today", amount: -416.25, status: "pending", at: new Date().toISOString() },
  { id: "a3", kind: "deposit", title: "Practice credit", detail: "Nov 12, 2026", amount: 10000, status: "completed", at: "2026-11-12T10:00:00Z" },
  { id: "a4", kind: "sell", title: "Sold US 500 Index ETF", detail: "US500 · Nov 9, 2026", amount: 511.26, status: "completed", at: "2026-11-09T10:00:00Z" },
];

export function mockActivity(book: Book) {
  const ready = book === "practice" && state.consented && state.practiceStarted;
  return { book, blocked: book === "real", items: ready ? ACTIVITY : [] };
}

export function mockPortfolio(requested: Book | null, currency: string): PortfolioDetail {
  const book: Book = requested ?? "practice";
  const { state: s } = bookState(book);
  const ready = s.status === "ready";
  return {
    book,
    state: s,
    today: ready ? { amount: 14.6, percent: 0.34 } : null,
    allocation: ready
      ? [
          { key: "stock", label: "Stocks", value: 2752.62 },
          { key: "etf", label: "ETFs", value: 1533.78 },
          { key: "cash", label: "Cash", value: 5900 },
        ]
      : [],
    activity: ready ? ACTIVITY.slice(0, 3) : [],
    sparklines,
    summary: s.status === "ready" ? mockSummary(s.portfolio, currency) : null,
  };
}

const UNSUPPORTED = ["crypto", "pre-ipo", "t-bills", "bonds", "mutual-funds", "real-estate"];

export function mockExplore(q: string, filter: string) {
  if (UNSUPPORTED.includes(filter)) return { unsupported: true, items: [] as ExploreItem[] };
  const needle = q.toLowerCase();
  const items: ExploreItem[] = CATALOG.filter((c) => (filter === "etf" || filter === "stock" ? c.kind === filter : true))
    .filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.symbol.toLowerCase().includes(needle))
    .map((c) => ({ ...c, currency: "USD", label: "delayed", logo: null, watched: state.watch.has(c.instrumentId) }));
  return { unsupported: false, items, sparklines };
}
