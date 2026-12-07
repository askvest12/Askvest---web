import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/route-guard";
import { fail, unauthenticated } from "@/lib/api/book";
import { toCryptoWithdrawal, type RawCryptoWithdrawal } from "@/lib/api/crypto";
import { mockCryptoWithdrawal } from "@/lib/api/mock-crypto";

/** GET /real/withdrawals/{id}: polled by the submitted screen. */
export async function GET(request: Request, ctx: RouteContext<"/api/funding/crypto-withdraw/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return errorResponse({ code: "not_found", message: "Withdrawal not found." }, 404);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    const w = mockCryptoWithdrawal(id);
    return w ? Response.json({ data: w }) : errorResponse({ code: "not_found", message: "Withdrawal not found." }, 404);
  }
  const r = await authedFetch<RawCryptoWithdrawal>(request, `/real/withdrawals/${id}`, { method: "GET" });
  if (!r.ok) return fail(r.error, r.status);
  return Response.json({ data: toCryptoWithdrawal(r.data) });
}
