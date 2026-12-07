import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { fundingFail } from "@/lib/api/funding-route";

const schema = z.object({
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(1).max(256),
  pin: z.string().regex(/^\d{6}$/),
});

const WRONG_PASSWORD = { code: "invalid_credentials", message: "That password isn't right." };

/**
 * POST /account/pin/reset { code, password, pin }: the backend checks the
 * emailed code and the account password, then sets the new PIN.
 * Nothing here is stored or logged.
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  const { code, password, pin } = input.data;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    if (code !== "123456") return errorResponse({ code: "invalid_code", message: "That code isn't right or has expired." }, 400);
    if (password !== "Askvest2026x") return errorResponse(WRONG_PASSWORD, 400);
    return Response.json({ data: { reset: true } });
  }
  const r = await authedFetch<unknown>(request, "/account/pin/reset", { method: "POST", idempotencyKey: idempotencyKeyFrom(request), body: { code, password, pin } });
  // A wrong password comes back as 401 auth.invalid_credentials: that is not a lost session.
  if (!r.ok && r.error.code === "auth.invalid_credentials") return errorResponse(WRONG_PASSWORD, 400);
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: { reset: true } });
}
