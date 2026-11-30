import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { authedFetch } from "@/lib/api/auth-call";
import { fail, unauthenticated } from "@/lib/api/book";
import { safeHttps } from "@/lib/api/market";
import type { LegalDocument, ProfileData } from "@/lib/home-types";

/**
 * Profile tab: /account/me, KYC status from /compliance/eligibility
 * ("Verified Account" only when approved), and the Terms/Privacy links from /compliance/documents.
 */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    const data: ProfileData = { fullName: "Amara Okafor", email: "amara@email.com", verified: false, legal: { terms: "https://askvest.example/legal/terms", privacy: "https://askvest.example/legal/privacy" } };
    return Response.json({ data });
  }

  const me = await authedFetch<{ email: string; fullName: string | null }>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [eligibility, docs] = await Promise.all([
    authedFetch<{ kycStatus?: string }>(request, "/compliance/eligibility", { method: "GET" }),
    authedFetch<{ documents: LegalDocument[] }>(request, "/compliance/documents", { method: "GET" }),
  ]);
  const url = (type: string) => safeHttps(docs.ok ? docs.data.documents.find((d) => d.type === type)?.url : null);

  const data: ProfileData = {
    fullName: me.data.fullName,
    email: me.data.email,
    verified: eligibility.ok && eligibility.data.kycStatus === "Approved",
    legal: { terms: url("terms"), privacy: url("privacy") },
  };
  return Response.json({ data });
}
