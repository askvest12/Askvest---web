import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { fundingFail } from "@/lib/api/funding-route";

const schema = z.object({ password: z.string().min(1).max(256), pin: z.string().regex(/^\d{6}$/) });

const WRONG_PASSWORD = { code: "invalid_credentials", message: "That password isn't right." };

/**
 * POST /account/pin { password, pin }: set the first transaction PIN.
 * Once a PIN exists the backend refuses this; changing it goes through reset.
 * Nothing here is stored or logged.
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  const { password, pin } = input.data;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    if (password !== "Askvest2026x") return errorResponse(WRONG_PASSWORD, 400);
    return Response.json({ data: { reset: true } });
  }
  const r = await authedFetch<unknown>(request, "/account/pin", { method: "POST", idempotencyKey: idempotencyKeyFrom(request), body: { password, pin } });
  if (!r.ok && r.error.code === "auth.invalid_credentials") return errorResponse(WRONG_PASSWORD, 400);
  if (!r.ok && r.error.code === "business.rule_violated") return errorResponse({ code: "pin_exists", message: "You already have a PIN. Use Forgot PIN to change it." }, 400);
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: { reset: true } });
}
