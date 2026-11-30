import { z } from "zod";
import { useMocks, type ApiErrorBody } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { toUiError } from "@/lib/api/errors";
import { errorResponse, guardJson } from "@/lib/api/route-guard";
import { getAccessToken } from "@/lib/api/session";
import { mockActions } from "@/lib/api/mock-home";

// Catalog instrument ids are lowercase slugs (CatalogImportValidator.SlugPattern).
const schema = z.object({
  instrumentId: z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  watched: z.boolean(),
});

/** Add or remove a watchlist item: PUT or DELETE /watchlist/{instrumentId} (both idempotent on the backend). */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  const { instrumentId, watched } = input.data;

  if (useMocks) {
    if (!(await getAccessToken())) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
    mockActions.setWatched(instrumentId, watched);
    return Response.json({ data: { instrumentId, watched } });
  }

  const r = await authedFetch<unknown>(request, `/watchlist/${instrumentId}`, { method: watched ? "PUT" : "DELETE" });
  if (!r.ok) {
    if (r.error.code === "portfolio.watchlist_full") {
      return errorResponse({ code: "watchlist_full", message: "Your watchlist is full. Remove an item first." }, 409);
    }
    return fail(r.error, r.status);
  }
  return Response.json({ data: { instrumentId, watched } });
}

function fail(error: ApiErrorBody, status: number) {
  if (status === 401) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
  const ui = toUiError(error, status);
  return errorResponse(ui.body, ui.status);
}
