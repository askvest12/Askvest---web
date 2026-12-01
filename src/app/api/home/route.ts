import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, loadBook, parseBook, unauthenticated } from "@/lib/api/book";
import { enrichWatch, getInstruments, getPrices, getSparklines, safeHttps } from "@/lib/api/market";
import { loadChecklist, loadInsights, loadPopular, loadSummary, loadUnread, parseCurrency } from "@/lib/api/feeds";
import { loadActivity } from "@/lib/api/activity";
import { mockHome } from "@/lib/api/mock-home";
import type { HomeData, WatchItem } from "@/lib/home-types";

/**
 * Everything the Home screen needs in one call.
 *   /account/me, eligibility + portfolio (lib/api/book.ts), /watchlist,
 *   /{book}/portfolio/summary?currency (hero, today, summary card),
 *   /onboarding/checklist + /marketdata/popular + /{book}/activity (new real-money account),
 *   /insights, /notifications/unread-count, prices, candles and catalog logos.
 * The value chart loads separately from /api/performance (one call per range).
 */
export async function GET(request: Request) {
  const requested = parseBook(request);
  let currency = parseCurrency(new URL(request.url).searchParams.get("currency"));

  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockHome(requested, currency) });
  }

  // Sequential first call: if the access token expired, the single refresh happens here.
  const me = await authedFetch<{ email: string; fullName: string | null }>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [book, watchlist, insights, unread] = await Promise.all([
    loadBook(request, requested),
    authedFetch<{ items: WatchItem[] }>(request, "/watchlist", { method: "GET" }),
    loadInsights(request),
    loadUnread(request),
  ]);
  if (!book.ok) return book.response;

  const ready = book.state.status === "ready";
  let summary = null;
  if (ready) {
    let s = await loadSummary(request, book.book, currency);
    if (!s.ok && currency !== "USD") {
      currency = "USD"; // no rate for that currency yet: fall back
      s = await loadSummary(request, book.book, currency);
    }
    if (s.ok) summary = s.summary;
  }

  // New real-money account: the "Finish setting up" Home.
  const fresh = book.book === "real" && (!ready || (summary?.empty ?? false));
  const [checklist, popular, recent] = fresh
    ? await Promise.all([loadChecklist(request), loadPopular(request), ready ? loadActivity(request, "real", 3) : Promise.resolve([])])
    : [null, [], []];

  const watch = watchlist.ok ? watchlist.data.items : [];
  const holdings = ready && book.state.status === "ready" ? book.state.portfolio.holdings : [];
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
    currency,
    summary,
    today: summary?.today ?? null,
    checklist,
    popular,
    recent: recent ?? [],
    insights,
    unread,
  };
  return Response.json({ data });
}
