import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { fail, unauthenticated } from "@/lib/api/book";
import { getPrices, num, safeHttps } from "@/lib/api/market";
import { toAddress } from "@/lib/api/crypto";
import { mockCryptoWithdrawSetup } from "@/lib/api/mock-crypto";
import type { CryptoWithdrawSetup, WithdrawableToken } from "@/lib/home-types";

// Crypto withdrawals send tokenized holdings to an external wallet on the
// token's own chain (Wallets module: /real/withdrawals). Only tokens whose
// catalog entry allows external transfers can be withdrawn.

type Holding = { instrumentId: string; symbol: string; name: string; latestPrice: number | null; tokens: { assetCode: string; quantityAvailable: number | string }[] };
type Portfolio = { holdings: Holding[] };
type InstrumentDetail = { instrument: { logoLink?: string | null }; tokens: { id: string; ledgerAssetCode: string }[] };
type TokenDetail = { id: string; chain: { id: string; name: string } | null; decimals: number; externalTransfers: string; status: string };

export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockCryptoWithdrawSetup() });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const [p, book] = await Promise.all([
    authedFetch<Portfolio>(request, "/real/portfolio", { method: "GET" }),
    authedFetch<Parameters<typeof toAddress>[0][]>(request, "/real/withdrawal-addresses", { method: "GET" }),
  ]);
  if (!p.ok) {
    const data: CryptoWithdrawSetup = { available: false, reason: p.error.code, tokens: [], addresses: [] };
    return Response.json({ data });
  }
  const held = p.data.holdings.filter((h) => h.tokens.some((t) => (num(t.quantityAvailable) ?? 0) > 0)).slice(0, 30);
  const [instruments, prices] = await Promise.all([
    Promise.all(held.map((h) => authedFetch<InstrumentDetail>(request, `/catalog/instruments/${encodeURIComponent(h.instrumentId)}`, { method: "GET" }))),
    getPrices(request, held.map((h) => h.instrumentId)),
  ]);

  const candidates: { h: Holding; logo: string | null; tokenId: string; available: number }[] = [];
  held.forEach((h, i) => {
    const d = instruments[i];
    if (!d.ok) return;
    for (const t of h.tokens) {
      const token = d.data.tokens.find((k) => k.ledgerAssetCode === t.assetCode);
      const available = num(t.quantityAvailable) ?? 0;
      if (token && available > 0) candidates.push({ h, logo: safeHttps(d.data.instrument.logoLink), tokenId: token.id, available });
    }
  });
  const details = await Promise.all(candidates.map((c) => authedFetch<TokenDetail>(request, `/catalog/tokens/${c.tokenId}`, { method: "GET" })));

  const tokens: WithdrawableToken[] = [];
  candidates.forEach((c, i) => {
    const d = details[i];
    if (!d.ok || d.data.externalTransfers !== "allowed" || !d.data.chain) return;
    tokens.push({
      tokenId: c.tokenId,
      instrumentId: c.h.instrumentId,
      symbol: c.h.symbol,
      name: c.h.name,
      logo: c.logo,
      chainId: d.data.chain.id,
      network: d.data.chain.name,
      price: prices.get(c.h.instrumentId)?.price ?? c.h.latestPrice,
      available: c.available,
      decimals: d.data.decimals,
    });
  });

  const data: CryptoWithdrawSetup = {
    available: true,
    reason: null,
    tokens,
    addresses: book.ok ? book.data.map(toAddress).filter((a) => a.state !== "removed") : [],
  };
  return Response.json({ data });
}
