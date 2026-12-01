import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { unauthenticated } from "@/lib/api/book";
import { loadPerformance, parseCurrency } from "@/lib/api/feeds";
import { mockPerformance } from "@/lib/api/mock-home";
import type { ChartRange } from "@/lib/home-types";

const RANGES: ChartRange[] = ["1D", "1W", "1M", "3M", "1Y", "ALL"];

/** Value chart: GET /{book}/portfolio/performance?range&currency. Empty result when the mode isn't usable. */
export async function GET(request: Request) {
  if (!(await getAccessToken()) && useMocks) return unauthenticated();
  const p = new URL(request.url).searchParams;
  const book = p.get("book") === "real" ? "real" : "practice";
  const range = (RANGES as string[]).includes(p.get("range") ?? "") ? (p.get("range") as ChartRange) : "1D";
  const currency = parseCurrency(p.get("currency"));
  if (useMocks) return Response.json({ data: mockPerformance(range) });
  const perf = (await loadPerformance(request, book, range, currency)) ?? (currency !== "USD" ? await loadPerformance(request, book, range, "USD") : null);
  return Response.json({ data: perf ?? { sample: false, empty: true, partial: false, currency, points: [], change: null } });
}
