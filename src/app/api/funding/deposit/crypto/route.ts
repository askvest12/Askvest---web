import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toDepositAddress, type RawDepositAddress } from "@/lib/api/crypto";
import { fundingFail } from "@/lib/api/funding-route";
import { mockCryptoDepositAddress } from "@/lib/api/mock-crypto";

const query = z.object({
  asset: z.string().regex(/^[A-Za-z0-9.]{1,16}$/),
  network: z.string().regex(/^[a-z0-9]+:[a-zA-Z0-9-]{1,64}$/),
});

/** GET /real/deposits/crypto/address?asset&network: the user's address for one token on one network (created on first ask). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = query.safeParse({ asset: url.searchParams.get("asset"), network: url.searchParams.get("network") });
  if (!q.success) return errorResponse({ code: "validation", message: "Choose a token and network." }, 400);
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    const a = mockCryptoDepositAddress(q.data.asset, q.data.network);
    return a ? Response.json({ data: a }) : errorResponse({ code: "not_found", message: "That network isn't supported for this token." }, 404);
  }
  const params = new URLSearchParams({ asset: q.data.asset, network: q.data.network });
  const r = await authedFetch<RawDepositAddress>(request, `/real/deposits/crypto/address?${params}`, { method: "GET" });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toDepositAddress(r.data) });
}
