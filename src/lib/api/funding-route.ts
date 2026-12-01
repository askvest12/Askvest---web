import "server-only";
import { errorResponse } from "./route-guard";
import { fail } from "./book";
import { FUNDING_MESSAGES } from "./funding";
import type { ApiErrorBody } from "./server";

/** Funding/PIN errors get plain-language copy; everything else uses the shared mapping. */
export function fundingFail(error: ApiErrorBody, status: number) {
  const msg = FUNDING_MESSAGES[error.code];
  if (msg && status !== 401) return errorResponse({ code: error.code.split(".").pop() ?? "error", message: msg }, status >= 500 ? 503 : 400);
  return fail(error, status);
}
