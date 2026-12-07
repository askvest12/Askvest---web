import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toCryptoWithdrawal, type RawCryptoWithdrawal } from "@/lib/api/crypto";
import { fundingFail } from "@/lib/api/funding-route";
import { mockCryptoPreview } from "@/lib/api/mock-crypto";

const schema = z.object({
  tokenId: z.uuid(),
  addressId: z.uuid(),
  // Sent as a decimal string, as the backend expects (no float rounding on the way).
  quantity: z.string().regex(/^\d{1,18}(\.\d{1,18})?$/),
});

/** POST /real/withdrawals/previews: fee and amount received, with frozen terms. */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (Number(input.data.quantity) <= 0) return errorResponse({ code: "validation", message: "Enter an amount." }, 400);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return mockCryptoPreview(input.data);
  }
  const r = await authedFetch<RawCryptoWithdrawal>(request, "/real/withdrawals/previews", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { tokenId: input.data.tokenId, addressId: input.data.addressId, grossQuantity: input.data.quantity },
  });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toCryptoWithdrawal(r.data) });
}
