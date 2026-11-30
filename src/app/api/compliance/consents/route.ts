import { z } from "zod";
import { useMocks, type ApiErrorBody } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { toUiError } from "@/lib/api/errors";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { getAccessToken } from "@/lib/api/session";
import { mockActions } from "@/lib/api/mock-home";
import type { LegalDocument } from "@/lib/home-types";

const schema = z.object({ book: z.enum(["practice", "real"]) });

/**
 * Accepts the outstanding legal documents for one mode: practice needs the
 * practice documents, real needs practice + real. These are exactly the ones
 * Home lists. Versions and sha256 come from the backend's own list, so the
 * browser can't pick or fake them.
 *   GET /compliance/documents -> POST /compliance/consents
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;

  if (useMocks) {
    if (!(await getAccessToken())) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
    mockActions.consent();
    return Response.json({ data: { accepted: ["terms", "privacy"] } });
  }

  const list = await authedFetch<{ documents: (LegalDocument & { sha256: string })[] }>(request, "/compliance/documents", { method: "GET" });
  if (!list.ok) return fail(list.error, list.status);

  const scopes = input.data.book === "real" ? ["practice", "real"] : ["practice"];
  const documents = list.data.documents
    .filter((d) => scopes.includes(d.requiredFor) && !d.accepted)
    .map((d) => ({ type: d.type, version: d.version, sha256: d.sha256 }));
  if (documents.length === 0) return Response.json({ data: { accepted: [] } });

  const r = await authedFetch<null>(request, "/compliance/consents", {
    method: "POST",
    body: { documents },
    idempotencyKey: idempotencyKeyFrom(request),
  });
  if (!r.ok) return fail(r.error, r.status);
  return Response.json({ data: { accepted: documents.map((d) => d.type) } });
}

function fail(error: ApiErrorBody, status: number) {
  if (status === 401) return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
  const ui = toUiError(error, status);
  return errorResponse(ui.body, ui.status);
}
