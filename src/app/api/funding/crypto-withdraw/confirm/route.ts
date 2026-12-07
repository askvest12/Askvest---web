import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toCryptoWithdrawal, type RawCryptoWithdrawal } from "@/lib/api/crypto";
import { fundingFail } from "@/lib/api/funding-route";
import { mockCryptoConfirm } from "@/lib/api/mock-crypto";

const schema = z.object({ previewId: z.uuid(), pin: z.string().regex(/^\d{6}$/) });

/**
 * Confirm a crypto withdrawal with the PIN:
 *   1. GET the preview for its terms hash (from the backend, not the browser)
 *   2. POST /auth/step-up { purpose: authorize_withdrawal, pin, binding: termsHash }
 *   3. POST /real/withdrawals { previewId, stepUpToken }
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return mockCryptoConfirm(input.data.previewId, input.data.pin);
  }
  const { previewId, pin } = input.data;
  const preview = await authedFetch<RawCryptoWithdrawal>(request, `/real/withdrawals/${previewId}`, { method: "GET" });
  if (!preview.ok) return fundingFail(preview.error, preview.status);

  const grant = await authedFetch<{ grantToken: string }>(request, "/auth/step-up", {
    method: "POST",
    body: { purpose: "authorize_withdrawal", pin, binding: preview.data.termsHash },
  });
  if (!grant.ok) return fundingFail(grant.error, grant.status);

  const placed = await authedFetch<RawCryptoWithdrawal>(request, "/real/withdrawals", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { previewId, stepUpToken: grant.data.grantToken },
  });
  if (!placed.ok) return fundingFail(placed.error, placed.status);
  return Response.json({ data: toCryptoWithdrawal(placed.data) });
}
