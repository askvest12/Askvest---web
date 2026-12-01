import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toWithdrawal, type RawWithdrawal } from "@/lib/api/funding";
import { fundingFail } from "@/lib/api/funding-route";
import { mockWithdrawConfirm } from "@/lib/api/mock-funding";

const schema = z.object({ previewId: z.uuid(), pin: z.string().regex(/^\d{6}$/) });

/**
 * Confirm a withdrawal with the transaction PIN:
 *   1. GET the preview for its terms hash (taken from the backend, not the browser)
 *   2. POST /auth/step-up { purpose: authorize_withdrawal, pin, binding: termsHash } -> single-use grant
 *   3. POST /real/funding/withdrawals { previewId, stepUpToken }
 * The PIN is passed straight through and never stored or logged.
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return mockWithdrawConfirm(input.data.previewId, input.data.pin);
  }
  const { previewId, pin } = input.data;

  const preview = await authedFetch<RawWithdrawal>(request, `/real/funding/withdrawals/${previewId}`, { method: "GET" });
  if (!preview.ok) return fundingFail(preview.error, preview.status);

  const grant = await authedFetch<{ grantToken: string }>(request, "/auth/step-up", {
    method: "POST",
    body: { purpose: "authorize_withdrawal", pin, binding: preview.data.termsHash },
  });
  if (!grant.ok) return fundingFail(grant.error, grant.status);

  const placed = await authedFetch<RawWithdrawal>(request, "/real/funding/withdrawals", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { previewId, stepUpToken: grant.data.grantToken },
  });
  if (!placed.ok) return fundingFail(placed.error, placed.status);
  return Response.json({ data: toWithdrawal(placed.data) });
}
