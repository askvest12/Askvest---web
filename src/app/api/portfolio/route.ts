import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, loadBook, parseBook, unauthenticated } from "@/lib/api/book";
import { dayChange, getInstruments, getPrices, getSparklines, safeHttps } from "@/lib/api/market";
import { loadActivity } from "@/lib/api/activity";
import { portfolioChart } from "@/lib/api/sample-data";
import { mockPortfolio } from "@/lib/api/mock-home";
import type { AllocationSlice, PortfolioDetail } from "@/lib/home-types";

/**
 * Portfolio tab. Real: totals, holdings, today's change, allocation by
 * instrument kind (catalog) plus cash, and recent orders. Sample: value chart.
 */
export async function GET(request: Request) {
  const requested = parseBook(request);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockPortfolio(requested) });
  }

  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" }); // refresh happens here, once
  if (!me.ok) return fail(me.error, me.status);

  const book = await loadBook(request, requested);
  if (!book.ok) return book.response;

  const holdings = book.state.status === "ready" ? book.state.portfolio.holdings : [];
  const ids = holdings.map((h) => h.instrumentId);
  const [prices, catalog, sparklines, activity] = await Promise.all([
    getPrices(request, ids),
    getInstruments(request, ids),
    getSparklines(request, ids),
    book.state.status === "ready" ? loadActivity(request, book.book, 3) : Promise.resolve([]),
  ]);

  const allocation: AllocationSlice[] = [];
  if (book.state.status === "ready") {
    const enriched = holdings.map((h) => ({ ...h, kind: catalog.get(h.instrumentId)?.kind ?? null, logo: safeHttps(catalog.get(h.instrumentId)?.logoLink) }));
    book.state.portfolio.holdings = enriched;
    const sum = (k: string | null) => enriched.filter((h) => (k ? h.kind === k : h.kind !== "stock" && h.kind !== "etf")).reduce((a, h) => a + (h.marketValue ?? 0), 0);
    const slices: AllocationSlice[] = [
      { key: "stock", label: "Stocks", value: sum("stock") },
      { key: "etf", label: "ETFs", value: sum("etf") },
      { key: "other", label: "Other", value: sum(null) },
      { key: "cash", label: "Cash", value: book.state.portfolio.totals.cash },
    ];
    allocation.push(...slices.filter((s) => s.value > 0));
  }

  const data: PortfolioDetail = {
    book: book.book,
    state: book.state,
    today: dayChange(holdings, prices),
    allocation,
    activity: activity ?? [],
    sparklines,
    chart: portfolioChart(),
  };
  return Response.json({ data });
}
