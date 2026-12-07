import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";
import { toAddress } from "@/lib/api/crypto";
import { fundingFail } from "@/lib/api/funding-route";
import { mockAddAddress } from "@/lib/api/mock-crypto";
import { canonicalAddress, familyName } from "@/lib/crypto-address";

const schema = z.object({
  chainId: z.string().regex(/^[a-z0-9]+:[a-zA-Z0-9-]{1,64}$/),
  address: z.string().trim().min(20).max(128),
  pin: z.string().regex(/^\d{6}$/),
});

/**
 * Save a withdrawal address (the backend only withdraws to saved addresses):
 *   1. POST /auth/step-up { purpose: change_withdrawal_address, pin, binding: canonical address }
 *   2. POST /real/withdrawal-addresses { chainId, address, stepUpToken }
 * The backend screens the address and may hold it in a cooling-off period.
 * The binding must equal the backend's canonical form (EIP-55 for EVM), computed here.
 */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  const { chainId, pin } = input.data;
  const address = canonicalAddress(chainId, input.data.address);
  if (!address) return errorResponse({ code: "address_invalid", message: `This isn't a valid ${familyName(chainId)} address.` }, 400);

  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return mockAddAddress(chainId, address, pin);
  }

  const grant = await authedFetch<{ grantToken: string }>(request, "/auth/step-up", {
    method: "POST",
    body: { purpose: "change_withdrawal_address", pin, binding: address },
  });
  if (!grant.ok) return fundingFail(grant.error, grant.status);

  const r = await authedFetch<Parameters<typeof toAddress>[0]>(request, "/real/withdrawal-addresses", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { chainId, address, label: null, stepUpToken: grant.data.grantToken },
  });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toAddress(r.data) });
}
