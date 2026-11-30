import "server-only";
import type { ChartRange, ChartSeries, Insight, Notification } from "@/lib/home-types";

// SAMPLE DATA, copied from the Figma designs.
// The backend has no endpoint for these yet. Each one is marked `sample` so
// the screens show a "Sample" tag. When the backend adds the endpoint,
// replace the function here and drop the tag.
//
//   portfolioChart  -> needs a portfolio value history endpoint
//   insights        -> needs a market news / insights endpoint
//   notifications   -> needs a notifications endpoint

const RANGE_POINTS: Record<ChartRange, number> = { "1D": 56, "1W": 60, "1M": 60, "3M": 64, "1Y": 64, ALL: 64 };

function series(points: number, seed: number) {
  // Deterministic wavy upward line, shaped like the Figma chart.
  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1);
    return 100 + t * 7 + Math.sin(i * 1.7 + seed) * 1.6 + Math.sin(i * 0.55 + seed * 2) * 2.2 + Math.sin(i * 3.1 + seed * 3) * 0.7 - (i > 2 && i < 6 ? 3 : 0);
  });
}

export function portfolioChart(): ChartSeries {
  const ranges = {} as Record<ChartRange, number[]>;
  (Object.keys(RANGE_POINTS) as ChartRange[]).forEach((r, i) => (ranges[r] = series(RANGE_POINTS[r], i + 1)));
  return { sample: true, ranges };
}

export function insights(): { sample: true; items: Insight[] } {
  return {
    sample: true,
    items: [
      {
        id: "s1",
        tag: "EARNINGS",
        kind: "FACT",
        title: "Apple reports quarterly results",
        summary: "Revenue and services growth were in line with company guidance, according to the filing summary.",
        ago: "2h ago",
      },
      {
        id: "s2",
        tag: "PRICE MOVE",
        kind: "FACT",
        title: "NVIDIA moves on data-centre demand outlook",
        summary: "Shares rose during the session after analysts updated their demand estimates.",
        ago: "12h ago",
        symbol: "NVDA",
        move: 1.92,
      },
    ],
  };
}

export function notifications(): { sample: true; items: Notification[] } {
  return {
    sample: true,
    items: [
      { id: "n1", type: "order", title: "Buy order pending: NVIDIA (3 units)", detail: "Real money · Waiting to complete", at: "Now", group: "today", unread: true, category: "alerts" },
      { id: "n2", type: "price", title: "NVDA moved +1.92% today", detail: "On your watchlist · Delayed 15 min", at: "2h", group: "today", unread: false, category: "alerts" },
      { id: "n3", type: "insight", title: "Apple reports quarterly results", detail: "Market insight · Illustrative source", at: "2h", group: "today", unread: false, category: "updates" },
      { id: "n4", type: "lesson", title: "Practice lesson ready", detail: "How ETFs spread risk · 4 min", at: "Yesterday", group: "earlier", unread: false, category: "updates" },
      { id: "n5", type: "deposit", title: "Deposit completed: +$500.00", detail: "Real money · Funds added", at: "Nov 12", group: "earlier", unread: false, category: "alerts" },
    ],
  };
}
