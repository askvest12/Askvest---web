// Shapes shared by our /api routes and the app screens.
// Real fields follow the backend contracts (camelCase JSON) in askvest12/AskVest.
// Anything marked `sample` is design data from lib/api/sample-data.ts, shown
// until the backend has an endpoint for it.

export type Book = "practice" | "real";

export type Blocker = { code: string; message: string };

export type Holding = {
  instrumentId: string;
  symbol: string;
  name: string;
  quantity: number;
  costBasis: number;
  averageCostPerUnit?: number | null;
  latestPrice: number | null;
  marketValue: number | null;
  unrealizedProfit: number | null;
  unrealizedProfitPercent: number | null;
  flags: string[];
  /** From the catalog, when known. */
  logo?: string | null;
  kind?: string | null;
};

export type Totals = {
  cash: number;
  holdingsValue: number;
  costBasis: number;
  unrealized: number;
  realized: number;
  income: number;
  totalValue: number;
};

export type Portfolio = {
  book: Book;
  asOf: string;
  valuationCurrency: string;
  /** True when some holdings could not be priced, so totals are incomplete. */
  partial: boolean;
  holdings: Holding[];
  totals: Totals;
};

export type WatchItem = {
  instrumentId: string;
  symbol: string;
  name: string;
  price: number | null;
  currency: string | null;
  label: string;
  /** Percent change against the previous close, when the price feed has one. */
  changePercent?: number | null;
  kind?: string | null;
  logo?: string | null;
};

export type LegalDocument = { type: string; version: string; url: string | null; requiredFor: string; accepted: boolean };

export type BookState =
  | { status: "ready"; portfolio: Portfolio }
  /** Practice only: eligible, but the virtual account hasn't been started. */
  | { status: "not_started"; startingCredits: number | null }
  | { status: "blocked"; blockers: Blocker[] };

/** Change since the previous close, summed over priced holdings. */
export type DayChange = { amount: number; percent: number | null };

export type ChartRange = "1D" | "1W" | "1M" | "3M" | "1Y" | "ALL";
export type ChartSeries = { sample: true; ranges: Record<ChartRange, number[]> };

export type Insight = { id: string; tag: string; kind: "FACT" | "INTERPRETATION"; title: string; summary: string; ago: string; symbol?: string; move?: number; image?: string | null };

export type HomeData = {
  user: { fullName: string | null; email: string };
  realAllowed: boolean;
  practiceAllowed: boolean;
  book: Book;
  state: BookState;
  /** Documents still to accept for the selected book (for the consent card). */
  documents: LegalDocument[];
  watchlist: WatchItem[];
  sparklines: Record<string, number[]>;
  today: DayChange | null;
  chart: ChartSeries;
  insights: { sample: true; items: Insight[] };
  /** Unread dot on the bell. Always false until the backend has notifications. */
  hasUnread: boolean;
};

export type Activity = {
  id: string;
  kind: "buy" | "sell" | "deposit";
  title: string;
  detail: string;
  amount: number | null;
  status: "completed" | "pending" | "failed" | "cancelled";
  at: string;
};

export type AllocationSlice = { key: "stock" | "etf" | "other" | "cash"; label: string; value: number };

export type PortfolioDetail = {
  book: Book;
  state: BookState;
  today: DayChange | null;
  allocation: AllocationSlice[];
  activity: Activity[];
  sparklines: Record<string, number[]>;
  chart: ChartSeries;
};

export type ExploreItem = WatchItem & { watched: boolean };

export type Notification = { id: string; type: "order" | "price" | "insight" | "lesson" | "deposit"; title: string; detail: string; at: string; group: "today" | "earlier"; unread: boolean; category: "alerts" | "updates" };

export type ProfileData = {
  fullName: string | null;
  email: string;
  verified: boolean;
  legal: { terms: string | null; privacy: string | null };
};
