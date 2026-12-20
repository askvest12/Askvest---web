import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toPreview, type RawWithdrawal } from "@/lib/api/funding";
import { fundingFail } from "@/lib/api/funding-route";
import { decimalString } from "@/lib/api/market";
import { mockWithdrawPreview } from "@/lib/api/mock-funding";

const schema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  amount: z.number().positive().max(1_000_000_000),
  beneficiaryId: z.uuid(),
});

/** POST /real/funding/withdrawals/previews: amount, fee and total, priced before the user confirms. */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockWithdrawPreview(input.data) });
  }
  const r = await authedFetch<RawWithdrawal>(request, "/real/funding/withdrawals/previews", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { currency: input.data.currency, receiveAmount: decimalString(input.data.amount, 2), beneficiaryId: input.data.beneficiaryId },
  });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toPreview(r.data) });
}
