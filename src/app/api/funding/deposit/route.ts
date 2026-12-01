import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { fail, unauthenticated } from "@/lib/api/book";
import { toInstruction, toWallet } from "@/lib/api/funding";
import { fundingFail } from "@/lib/api/funding-route";
import { mockDepositSetup, mockDepositAccount } from "@/lib/api/mock-funding";
import type { DepositSetup } from "@/lib/home-types";

/**
 * Deposit setup: crypto deposit addresses per chain (/real/wallets),
 * currencies that can be funded (/real/funding/methods) and existing bank
 * instructions (/real/funding/accounts).
 */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockDepositSetup() });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);
  const [wallets, methods, accounts] = await Promise.all([
    authedFetch<Parameters<typeof toWallet>[0][]>(request, "/real/wallets", { method: "GET" }),
    authedFetch<{ currency: string }[]>(request, "/real/funding/methods", { method: "GET" }),
    authedFetch<Parameters<typeof toInstruction>[0][]>(request, "/real/funding/accounts", { method: "GET" }),
  ]);
  if (!wallets.ok && !methods.ok) {
    const data: DepositSetup = { available: false, reason: methods.error.code, wallets: [], currencies: [], accounts: [] };
    return Response.json({ data });
  }
  const data: DepositSetup = {
    available: true,
    reason: null,
    wallets: wallets.ok ? wallets.data.map(toWallet) : [],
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
