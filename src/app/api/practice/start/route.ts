import { useMocks, type ApiErrorBody } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { toUiError } from "@/lib/api/errors";
import { errorResponse, guardSameOrigin, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { getAccessToken } from "@/lib/api/session";
import { mockActions } from "@/lib/api/mock-home";

/** POST /practice/account: starts the practice account and grants virtual credits once. */
export async function POST(request: Request) {
  const blocked = guardSameOrigin(request);
  if (blocked) return blocked;

  if (useMocks) {
    if (!(await getAccessToken())) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
    mockActions.startPractice();
    return Response.json({ data: { started: true } });
  }

  const r = await authedFetch<{ started: boolean }>(request, "/practice/account", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
  });
  if (!r.ok) return fail(r.error, r.status);
  return Response.json({ data: { started: true } });
}

function fail(error: ApiErrorBody, status: number) {
  if (status === 401) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
  const ui = toUiError(error, status);
  return errorResponse(ui.body, ui.status);
}
