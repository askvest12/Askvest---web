import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, unauthenticated } from "@/lib/api/book";
import { guardJson } from "@/lib/api/route-guard";
import { loadNotifications } from "@/lib/api/feeds";
import { mockActions, mockNotifications } from "@/lib/api/mock-home";

/** GET /notifications (newest first, with unread state). */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: { sample: true, items: mockNotifications() } });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" }); // single token refresh
  if (!me.ok) return fail(me.error, me.status);
  const items = await loadNotifications(request);
  if (items === null) return fail({ code: "unavailable", message: "" }, 503);
  return Response.json({ data: { sample: false, items } });
}

const schema = z.union([z.object({ all: z.literal(true) }), z.object({ id: z.uuid() })]);

/** Mark read: { all: true } -> POST /notifications/read-all, { id } -> POST /notifications/{id}/read. */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    mockActions.readNotifications("all" in input.data ? null : input.data.id);
    return Response.json({ data: { ok: true } });
  }
  const path = "all" in input.data ? "/notifications/read-all" : `/notifications/${input.data.id}/read`;
  const r = await authedFetch<unknown>(request, path, { method: "POST" });
  if (!r.ok) return fail(r.error, r.status);
  return Response.json({ data: { ok: true } });
}
