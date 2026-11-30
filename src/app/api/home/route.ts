import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, loadBook, parseBook, unauthenticated } from "@/lib/api/book";
import { dayChange, enrichWatch, getInstruments, getPrices, getSparklines, safeHttps } from "@/lib/api/market";
import { insights, portfolioChart } from "@/lib/api/sample-data";
import { mockHome } from "@/lib/api/mock-home";
import type { HomeData, WatchItem } from "@/lib/home-types";

/**
 * Everything the Home screen needs in one call.
 * Real: /account/me, eligibility + portfolio (lib/api/book.ts), /watchlist,
 *       /marketdata/prices (today's change), candles (trend lines), catalog (logos).
 * Sample until the backend has endpoints: value chart, Market Insights.
 */
export async function GET(request: Request) {
  const requested = parseBook(request);

  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockHome(requested) });
  }

  // Sequential first call: if the access token expired, the single refresh happens here.
  const me = await authedFetch<{ email: string; fullName: string | null }>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [book, watchlist] = await Promise.all([
    loadBook(request, requested),
    authedFetch<{ items: WatchItem[] }>(request, "/watchlist", { method: "GET" }),
  ]);
  if (!book.ok) return book.response;

  const watch = watchlist.ok ? watchlist.data.items : [];
  const holdings = book.state.status === "ready" ? book.state.portfolio.holdings : [];
  const ids = [...holdings.map((h) => h.instrumentId), ...watch.map((w) => w.instrumentId)];

  const [prices, catalog, sparklines] = await Promise.all([getPrices(request, ids), getInstruments(request, ids), getSparklines(request, ids)]);

  if (book.state.status === "ready") {
    book.state.portfolio.holdings = holdings.map((h) => ({ ...h, kind: catalog.get(h.instrumentId)?.kind ?? null, logo: safeHttps(catalog.get(h.instrumentId)?.logoLink) }));
  }

  const data: HomeData = {
    user: { fullName: me.data.fullName, email: me.data.email },
    realAllowed: book.realAllowed,
    practiceAllowed: book.practiceAllowed,
    book: book.book,
    state: book.state,
    documents: book.documents,
    watchlist: enrichWatch(watch, prices, catalog),
    sparklines,
    today: dayChange(holdings, prices),
    chart: portfolioChart(),
    insights: insights(),
    hasUnread: false,
  };
  return Response.json({ data });
}
