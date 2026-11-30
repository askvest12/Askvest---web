import "server-only";
import { authedFetch } from "./auth-call";
import { toUiError } from "./errors";
import { errorResponse } from "./route-guard";
import { safeHttps } from "./market";
import type { ApiErrorBody } from "./server";
import type { Blocker, Book, BookState, LegalDocument, Portfolio } from "@/lib/home-types";

type Eligibility = { practiceAllowed: boolean; realAllowed: boolean; kycStatus?: string; blockers: { practice: Blocker[]; real: Blocker[] } };

export type BookLoad =
  | { ok: true; book: Book; practiceAllowed: boolean; realAllowed: boolean; kycStatus: string | null; state: BookState; documents: LegalDocument[] }
  | { ok: false; response: Response };

export function parseBook(request: Request): Book | null {
  const v = new URL(request.url).searchParams.get("book");
  return v === "practice" || v === "real" ? v : null;
}

/**
 * Works out which mode to show and loads its portfolio:
 *   /compliance/eligibility
 *   practice: /practice/account then /practice/portfolio
 *   real:     /real/portfolio
 *   blocked by consents: /compliance/documents
 * Call after one sequential authed request, so any token refresh has already happened.
 */
export async function loadBook(request: Request, requested: Book | null): Promise<BookLoad> {
  const eligibility = await authedFetch<Eligibility>(request, "/compliance/eligibility", { method: "GET" });
  if (!eligibility.ok) return { ok: false, response: fail(eligibility.error, eligibility.status) };

  const { practiceAllowed, realAllowed, blockers } = eligibility.data;
  const book: Book = requested ?? (realAllowed ? "real" : "practice");

  let state: BookState;
  if (book === "real" ? !realAllowed : !practiceAllowed) {
    state = { status: "blocked", blockers: book === "real" ? blockers.real : blockers.practice };
  } else if (book === "practice") {
    const account = await authedFetch<{ started: boolean }>(request, "/practice/account", { method: "GET" });
    if (!account.ok) return { ok: false, response: fail(account.error, account.status) };
    if (!account.data.started) {
      state = { status: "not_started", startingCredits: null };
    } else {
      const p = await authedFetch<Portfolio>(request, "/practice/portfolio", { method: "GET" });
      if (!p.ok) return { ok: false, response: fail(p.error, p.status) };
      state = { status: "ready", portfolio: p.data };
    }
  } else {
    const p = await authedFetch<Portfolio>(request, "/real/portfolio", { method: "GET" });
    if (!p.ok) return { ok: false, response: fail(p.error, p.status) };
    state = { status: "ready", portfolio: p.data };
  }

  let documents: LegalDocument[] = [];
  if (state.status === "blocked" && state.blockers.some((b) => b.code === "consent_required")) {
    const docs = await authedFetch<{ documents: LegalDocument[] }>(request, "/compliance/documents", { method: "GET" });
    if (docs.ok) {
      documents = docs.data.documents
        .filter((d) => !d.accepted && (d.requiredFor === "practice" || (book === "real" && d.requiredFor === "real")))
        .map((d) => ({ type: d.type, version: d.version, requiredFor: d.requiredFor, accepted: d.accepted, url: safeHttps(d.url) }));
    }
  }

  return { ok: true, book, practiceAllowed, realAllowed, kycStatus: eligibility.data.kycStatus ?? null, state, documents };
}

export function unauthenticated() {
  return errorResponse({ code: "unauthenticated", message: "Please log in again." }, 401);
}

export function fail(error: ApiErrorBody, status: number) {
  if (status === 401) return unauthenticated();
  const ui = toUiError(error, status);
  return errorResponse(ui.body, ui.status);
}
