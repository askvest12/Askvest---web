import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { authedFetch } from "@/lib/api/auth-call";
import { fail, parseBook, unauthenticated } from "@/lib/api/book";
import type { Book } from "@/lib/home-types";
import { loadActivity } from "@/lib/api/activity";
import { mockActivity } from "@/lib/api/mock-home";

/**
 * Activity screen: orders for one mode (/practice/orders or /real/orders).
 * A mode the user isn't eligible for returns an empty list with `blocked: true`.
 * Without ?book, picks the same default as Home.
 */
export async function GET(request: Request) {
  const requested = parseBook(request);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockActivity(requested ?? "practice") });
  }

  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  // No mode chosen yet: same default as Home (real money if allowed, otherwise practice).
  let book: Book = requested ?? "practice";
  if (!requested) {
    const e = await authedFetch<{ realAllowed: boolean }>(request, "/compliance/eligibility", { method: "GET" });
    book = e.ok && e.data.realAllowed ? "real" : "practice";
  }

  const items = await loadActivity(request, book, 30);
  return Response.json({ data: { book, blocked: items === null, items: items ?? [] } });
}
