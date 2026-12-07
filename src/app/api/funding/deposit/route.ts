import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { fail, unauthenticated } from "@/lib/api/book";
import { toInstruction } from "@/lib/api/funding";
import { toAsset, type RawAssets } from "@/lib/api/crypto";
import { fundingFail } from "@/lib/api/funding-route";
import { mockDepositSetup, mockDepositAccount } from "@/lib/api/mock-funding";
import type { DepositSetup } from "@/lib/home-types";

/**
 * Deposit setup:
 *   GET /deposits/methods          -> is crypto available, and why not
 *   GET /deposits/crypto/assets    -> tokens and networks we accept (converted to USD on arrival)
 *   GET /real/funding/methods      -> currencies that can be funded by bank transfer
 *   GET /real/funding/accounts     -> existing bank instructions
 * The per-token deposit address is fetched when the user picks one (./crypto).
 */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockDepositSetup() });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);
  const [depositMethods, assets, methods, accounts] = await Promise.all([
    authedFetch<{ methods: { type: string; status: string; reason: string | null }[] }>(request, "/deposits/methods", { method: "GET" }),
    authedFetch<RawAssets>(request, "/deposits/crypto/assets", { method: "GET" }),
    authedFetch<{ currency: string }[]>(request, "/real/funding/methods", { method: "GET" }),
    authedFetch<Parameters<typeof toInstruction>[0][]>(request, "/real/funding/accounts", { method: "GET" }),
  ]);
  const crypto = depositMethods.ok ? depositMethods.data.methods.find((m) => m.type === "crypto") : undefined;
  const cryptoReason = !crypto ? "unavailable" : crypto.status === "available" ? null : (crypto.reason ?? "unavailable");
  if (!methods.ok && cryptoReason) {
    const data: DepositSetup = { available: false, reason: methods.error.code, crypto: cryptoReason, assets: [], currencies: [], accounts: [] };
    return Response.json({ data });
  }
  const data: DepositSetup = {
    available: true,
    reason: null,
    crypto: cryptoReason,
    assets: !cryptoReason && assets.ok ? assets.data.assets.map(toAsset).filter((a) => a.networks.some((n) => n.enabled)) : [],
    currencies: methods.ok ? methods.data.map((m) => m.currency) : [],
    accounts: accounts.ok ? accounts.data.map(toInstruction) : [],
  };
  return Response.json({ data });
}

const schema = z.object({ currency: z.string().regex(/^[A-Z]{3}$/) });

/** POST /real/funding/accounts: create or return the bank-transfer instruction for a currency. */
export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockDepositAccount(input.data.currency) });
  }
  const r = await authedFetch<Parameters<typeof toInstruction>[0]>(request, "/real/funding/accounts", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: { currency: input.data.currency },
  });
  if (!r.ok) return fundingFail(r.error, r.status);
  return Response.json({ data: toInstruction(r.data) });
}
