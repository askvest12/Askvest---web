import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toWithdrawal, type RawWithdrawal } from "@/lib/api/funding";
import { fundingFail } from "@/lib/api/funding-route";
import { mockWithdrawal } from "@/lib/api/mock-funding";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One withdrawal, polled by the progress screen. */
export async function GET(request: Request, ctx: RouteContext<"/api/funding/withdrawals/[id]">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse({ code: "not_found", message: "Withdrawal not found." }, 404);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    const w = mockWithdrawal(id);
    return w ? Response.json({ data: w }) : errorResponse({ code: "not_found", message: "Withdrawal not found." }, 404);
  }
  const r = await authedFetch<RawWithdrawal>(request, `/real/funding/withdrawals/${id}`, { method: "GET" });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toWithdrawal(r.data) });
}
