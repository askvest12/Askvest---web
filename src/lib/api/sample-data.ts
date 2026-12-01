import "server-only";
import type { ChartRange, Insight, Notification, Performance } from "@/lib/home-types";

// SAMPLE DATA for mock mode only (BACKEND_API_URL empty), copied from the
// Figma designs. With the real API every one of these comes from the backend:
//   performance   -> /{book}/portfolio/performance
//   insights      -> /insights
//   notifications -> /notifications

const RANGE_POINTS: Record<ChartRange, number> = { "1D": 56, "1W": 60, "1M": 60, "3M": 64, "1Y": 64, ALL: 64 };

export function samplePerformance(range: ChartRange): Performance {
  const n = RANGE_POINTS[range];
  const seed = Object.keys(RANGE_POINTS).indexOf(range) + 1;
  const points = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return 100 + t * 7 + Math.sin(i * 1.7 + seed) * 1.6 + Math.sin(i * 0.55 + seed * 2) * 2.2 + Math.sin(i * 3.1 + seed * 3) * 0.7 - (i > 2 && i < 6 ? 3 : 0);
  });
  return { sample: true, empty: false, partial: false, currency: "USD", points, change: { amount: 14.6, percent: 0.34 } };
}

const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

export function sampleInsights() {
  const items: Insight[] = [
    { id: "s1", tag: "EARNINGS", kind: "FACT", title: "Apple reports quarterly results", summary: "Revenue and services growth were in line with company guidance, according to the filing summary.", publishedAt: ago(2), source: "Sample source", link: null },
    { id: "s2", tag: "PRICE MOVE", kind: "FACT", title: "NVIDIA moves on data-centre demand outlook", summary: "Shares rose during the session after analysts updated their demand estimates.", publishedAt: ago(12), source: "Sample source", link: null, symbol: "NVDA", move: 1.92 },
  ];
  return { sample: true, disclaimer: "Facts first. Interpretation is always labelled.", items };
}

export function sampleNotifications(): Notification[] {
  return [
    { id: "6a7f0000-0000-4000-8000-000000000001", category: "trading", tab: "alerts", book: "real", type: "order_pending", title: "Buy order pending: NVIDIA (3 units)", body: "Real money · Waiting to complete", at: ago(0.05), unread: true },
    { id: "6a7f0000-0000-4000-8000-000000000002", category: "trading", tab: "alerts", book: "real", type: "price_move", title: "NVDA moved +1.92% today", body: "On your watchlist · Delayed 15 min", at: ago(2), unread: false },
    { id: "6a7f0000-0000-4000-8000-000000000003", category: "system", tab: "updates", book: "account", type: "insight", title: "Apple reports quarterly results", body: "Market insight", at: ago(2.2), unread: false },
    { id: "6a7f0000-0000-4000-8000-000000000004", category: "system", tab: "updates", book: "practice", type: "lesson", title: "Practice lesson ready", body: "How ETFs spread risk · 4 min", at: ago(26), unread: false },
    { id: "6a7f0000-0000-4000-8000-000000000005", category: "funding", tab: "alerts", book: "real", type: "deposit_completed", title: "Deposit completed: +$500.00", body: "Real money · Funds added", at: ago(24 * 18), unread: false },
  ];
}
