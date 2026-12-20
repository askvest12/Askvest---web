import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { authedFetch } from "@/lib/api/auth-call";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson, idempotencyKeyFrom } from "@/lib/api/route-guard";
import { fail, unauthenticated } from "@/lib/api/book";
import { decimalString, getPrices, num, safeHttps } from "@/lib/api/market";
import { mockGiftCreate, mockGiftSetup } from "@/lib/api/mock-home";
import type { Giftable } from "@/lib/home-types";

// Real-money gifts: POST /real/gifts { kind: "token" | "cash", tokenId | assetCode, amount, recipientEmail, message }.
// The recipient must already have an AskVest account. The backend returns a
// claim code once; the recipient claims with it (POST /real/gifts/claim).

type Holding = { instrumentId: string; symbol: string; name: string; latestPrice: number | null; tokens: { assetCode: string; quantityAvailable: number | string }[] };
type Portfolio = { holdings: Holding[]; cash: { asset: string; available: number | string }[] };
type CatalogDetail = { instrument: { logoLink?: string | null }; tokens: { id: string; ledgerAssetCode: string; status: string }[] };


/** What the user can gift: tokenized holdings with an available quantity, and USD cash. */
export async function GET(request: Request) {
  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockGiftSetup() });
  }
  const me = await authedFetch<unknown>(request, "/account/me", { method: "GET" });
  if (!me.ok) return fail(me.error, me.status);

  const p = await authedFetch<Portfolio>(request, "/real/portfolio", { method: "GET" });
  if (!p.ok) {
    // Not eligible for real money yet (identity check): the screen explains it.
    return Response.json({ data: { available: false, reason: p.error.code, items: [], cash: 0 } });
  }
  const held = p.data.holdings.filter((h) => h.tokens.some((t) => (num(t.quantityAvailable) ?? 0) > 0));
  const [details, prices] = await Promise.all([
    Promise.all(held.map((h) => authedFetch<CatalogDetail>(request, `/catalog/instruments/${encodeURIComponent(h.instrumentId)}`, { method: "GET" }))),
    getPrices(request, held.map((h) => h.instrumentId)),
  ]);
  const items: Giftable[] = [];
  held.forEach((h, i) => {
    const d = details[i];
    if (!d.ok) return;
    for (const t of h.tokens) {
      const token = d.data.tokens.find((k) => k.ledgerAssetCode === t.assetCode);
      const available = num(t.quantityAvailable) ?? 0;
      if (!token || available <= 0) continue;
      items.push({ instrumentId: h.instrumentId, symbol: h.symbol, name: h.name, logo: safeHttps(d.data.instrument.logoLink), price: prices.get(h.instrumentId)?.price ?? h.latestPrice, tokenId: token.id, available });
    }
  });
  const cash = num(p.data.cash.find((c) => c.asset === "USD")?.available) ?? 0;
  return Response.json({ data: { available: true, reason: null, items, cash } });
}

const schema = z.object({
  kind: z.enum(["stock", "currency"]),
  tokenId: z.uuid().optional(),
  amount: z.number().positive().max(100_000),
  recipient: z.email().max(254),
  note: z.string().trim().max(120).optional(),
});

const MESSAGES: Record<string, string> = {
  "gift.recipient_not_found": "We couldn't find an AskVest account with that email.",
  "gift.limit_exceeded": "You've reached your gift limit for now. Try again later.",
  "ledger.insufficient_funds": "You don't have enough available for this gift.",
  "compliance.not_eligible": "Verify your identity to send gifts.",
};

export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  const d = input.data;
  if (d.kind === "stock" && !d.tokenId) return errorResponse({ code: "validation", message: "Choose what you're gifting." }, 400);

  if (useMocks) {
    if (!(await getAccessToken())) return unauthenticated();
    return Response.json({ data: mockGiftCreate() });
  }

  const r = await authedFetch<{ id: string; status: string; claimCode: string; createdAt: string; expiresAt: string }>(request, "/real/gifts", {
    method: "POST",
    idempotencyKey: idempotencyKeyFrom(request),
    body: {
      kind: d.kind === "stock" ? "token" : "cash",
      tokenId: d.kind === "stock" ? d.tokenId : null,
      assetCode: d.kind === "currency" ? "USD" : null,
      amount: decimalString(d.amount),
      recipientEmail: d.recipient,
      message: d.note || null,
    },
  });
  if (!r.ok) {
    const msg = MESSAGES[r.error.code];
    if (msg) return errorResponse({ code: r.error.code.split(".").pop() ?? "error", message: msg }, r.status === 401 ? 401 : 400);
    return fail(r.error, r.status);
  }
  return Response.json({ data: { sample: false, id: r.data.id, claimCode: r.data.claimCode, status: r.data.status, sentAt: r.data.createdAt, expiresAt: r.data.expiresAt } });
}
