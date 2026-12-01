import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { authedFetch } from "@/lib/api/auth-call";
import { fail, unauthenticated } from "@/lib/api/book";
import { changePercent, getPrices, getSparklines, safeHttps, searchCatalog } from "@/lib/api/market";
import { mockExplore } from "@/lib/api/mock-home";
import type { ExploreItem, WatchItem } from "@/lib/home-types";

const FILTERS = ["featured", "popular", "etf", "stock", "t-bills", "crypto", "pre-ipo", "bonds", "mutual-funds", "real-estate"] as const;
// The catalog has stocks and ETFs only; the other Figma filters say "coming soon".
const UNSUPPORTED: Filter[] = ["t-bills", "crypto", "pre-ipo", "bonds", "mutual-funds", "real-estate"];
type Filter = (typeof FILTERS)[number];

/**
 * Explore: catalog search (/catalog/instruments?search&kind) with prices,
 * trend lines and watchlist state.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 64);
  const filter: Filter = (FILTERS as readonly string[]).includes(params.get("filter") ?? "") ? (params.get("filter") as Filter) : "featured";

  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockExplore(q, filter) });
  }
  if (UNSUPPORTED.includes(filter)) return Response.json({ data: { unsupported: true, items: [] } });

  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [found, watchlist] = await Promise.all([
    searchCatalog(request, q, filter === "etf" || filter === "stock" ? filter : null),
    authedFetch<{ items: WatchItem[] }>(request, "/watchlist", { method: "GET" }),
  ]);
  if (found === null) return fail({ code: "unavailable", message: "" }, 503);

  const ids = found.map((i) => i.id);
  const [prices, sparklines] = await Promise.all([getPrices(request, ids), getSparklines(request, ids)]);
  const watched = new Set(watchlist.ok ? watchlist.data.items.map((w) => w.instrumentId) : []);

  const items: ExploreItem[] = found.map((i) => {
    const p = prices.get(i.id);
    return {
      instrumentId: i.id,
      symbol: i.symbol,
      name: i.name,
      kind: i.kind,
      logo: safeHttps(i.logoLink),
      price: p?.price ?? null,
      currency: p?.currency ?? null,
      label: p?.label ?? "unavailable",
      changePercent: changePercent(p),
      watched: watched.has(i.id),
    };
  });
  return Response.json({ data: { unsupported: false, items, sparklines } });
}
