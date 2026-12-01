import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, unauthenticated } from "@/lib/api/book";
import { num } from "@/lib/api/market";
import { toBeneficiary, toMethod } from "@/lib/api/funding";
import { mockWithdrawSetup } from "@/lib/api/mock-funding";
import type { WithdrawSetup } from "@/lib/home-types";

/**
 * Withdraw screen setup: /real/funding/methods (currencies, limits, fees),
 * /real/funding/beneficiaries (bank accounts, masked) and cash balances
 * from /real/portfolio. Needs real-money eligibility (identity verified).
 */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockWithdrawSetup() });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [methods, beneficiaries, portfolio] = await Promise.all([
    authedFetch<Parameters<typeof toMethod>[0][]>(request, "/real/funding/methods", { method: "GET" }),
    authedFetch<Parameters<typeof toBeneficiary>[0][]>(request, "/real/funding/beneficiaries", { method: "GET" }),
    authedFetch<{ cash: { asset: string; available: number | string }[] }>(request, "/real/portfolio", { method: "GET" }),
  ]);
  if (!methods.ok) {
    const data: WithdrawSetup = { available: false, reason: methods.error.code, methods: [], beneficiaries: [], balances: {} };
    return Response.json({ data });
  }
  const balances: Record<string, number> = {};
  if (portfolio.ok) for (const c of portfolio.data.cash) balances[c.asset] = num(c.available) ?? 0;
  const data: WithdrawSetup = {
    available: true,
    reason: null,
    methods: methods.data.map(toMethod),
    beneficiaries: beneficiaries.ok ? beneficiaries.data.map(toBeneficiary).filter((b) => b.state !== "removed") : [],
    balances,
  };
  return Response.json({ data });
}
