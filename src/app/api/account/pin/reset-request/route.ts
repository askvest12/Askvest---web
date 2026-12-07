import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardSameOrigin, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { fail, unauthenticated } from "@/lib/api/book";
import { fundingFail } from "@/lib/api/funding-route";

/** "a•••••@email.com" */
const mask = (email: string) => {
  const [user, domain] = email.split("@");
  return domain ? `${user.slice(0, 1)}${"•".repeat(Math.max(3, Math.min(user.length - 1, 6)))}@${domain}` : "your email";
};

/** GET: where the code goes (the masked account email). */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: { email: mask("amara@email.com") } });
  }
  const me = await authedFetch<{ email: string }>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);
  return Response.json({ data: { email: mask(me.data.email) } });
}

/** POST /account/pin/reset-request: emails a 6-digit PIN reset code. */
export async function POST(request: Request) {
  const blocked = guardSameOrigin(request);
  if (blocked) return blocked;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: { sent: true } });
  }
  const r = await authedFetch<unknown>(request, "/account/pin/reset-request", { method: "POST", idempotencyKey: idempotencyKeyFrom(request), body: {} });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: { sent: true } });
}
