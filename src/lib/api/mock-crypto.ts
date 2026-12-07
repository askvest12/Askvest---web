import "server-only";
import { errorResponse } from "./route-guard";
import type { CryptoAsset, CryptoDepositAddress, CryptoWithdrawal, CryptoWithdrawSetup, WithdrawAddress } from "@/lib/home-types";

// Crypto mocks (BACKEND_API_URL empty). Test values:
//   PIN 123456 confirms, anything else is "wrong PIN"
//   Any valid address can be saved; it is ready at once (no cooling-off here)
//   A withdrawal goes Requested -> Submitted -> Completed over ~6 seconds

export const MOCK_ASSETS: CryptoAsset[] = [
  {
    symbol: "XLM",
    name: "Stellar Lumens",
    icon: null,
    priceUsd: 0.12,
    stablecoin: false,
    networks: [{ chainId: "stellar:testnet", name: "Stellar Testnet", minDeposit: 1, confirmations: 1, eta: "a few seconds", warnings: ["Include the memo or the deposit can't be matched to your account."], enabled: true }],
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    icon: null,
    priceUsd: 1,
    stablecoin: true,
    networks: [
      { chainId: "eip155:84532", name: "Base Sepolia", minDeposit: 5, confirmations: 12, eta: "about 1 minute", warnings: [], enabled: true },
      { chainId: "solana:devnet", name: "Solana Devnet", minDeposit: 5, confirmations: 32, eta: "under a minute", warnings: [], enabled: true },
    ],
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    icon: null,
    priceUsd: 1,
    stablecoin: true,
    networks: [{ chainId: "eip155:97", name: "BNB Smart Chain Testnet", minDeposit: 5, confirmations: 15, eta: "about 1 minute", warnings: [], enabled: true }],
  },
  {
    symbol: "SOL",
    name: "Solana",
    icon: null,
    priceUsd: 162,
    stablecoin: false,
    networks: [{ chainId: "solana:devnet", name: "Solana Devnet", minDeposit: 0.05, confirmations: 32, eta: "under a minute", warnings: [], enabled: true }],
  },
];

const ADDRESSES: Record<string, string> = {
  stellar: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  eip155: "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  solana: "7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV",
};

export function mockCryptoDepositAddress(asset: string, network: string): CryptoDepositAddress | null {
  const a = MOCK_ASSETS.find((x) => x.symbol === asset.toUpperCase());
  const n = a?.networks.find((x) => x.chainId === network);
  if (!a || !n) return null;
  const address = ADDRESSES[network.split(":")[0]];
  const memo = network.startsWith("stellar:") ? "4821093" : null;
  return {
    asset: a.symbol,
    assetName: a.name,
    network: n.chainId,
    networkName: n.name,
    address,
    memo,
    minDeposit: n.minDeposit,
    confirmations: n.confirmations,
    eta: n.eta,
    qrValue: memo ? `web+stellar:pay?destination=${address}&memo=${memo}` : address,
    warnings: n.warnings,
  };
}

const AAPL = "6f1c2a8e-1111-4c2d-9a00-000000000001";
const NVDA = "6f1c2a8e-1111-4c2d-9a00-000000000002";
const book: WithdrawAddress[] = [];
const withdrawals = new Map<string, CryptoWithdrawal & { placedAt: number }>();

export function mockCryptoWithdrawSetup(): CryptoWithdrawSetup {
  return {
    available: true,
    reason: null,
    tokens: [
      { tokenId: AAPL, instrumentId: "apple", symbol: "AAPL", name: "Apple Inc.", logo: null, chainId: "stellar:testnet", network: "Stellar Testnet", price: 227.52, available: 6, decimals: 7 },
      { tokenId: NVDA, instrumentId: "nvidia", symbol: "NVDA", name: "NVIDIA", logo: null, chainId: "eip155:11155111", network: "Ethereum Sepolia", price: 138.75, available: 10, decimals: 6 },
    ],
    addresses: book,
  };
}

export function mockAddAddress(chainId: string, address: string, pin: string) {
  if (pin !== "123456") return errorResponse({ code: "pin_invalid", message: "That PIN isn't right. Try again." }, 400);
  const existing = book.find((a) => a.chainId === chainId && a.address === address);
  if (existing) return Response.json({ data: existing });
  const row: WithdrawAddress = { id: crypto.randomUUID(), chainId, address, label: null, state: "active", activeFrom: new Date().toISOString() };
  book.push(row);
  return Response.json({ data: row });
}

export function mockCryptoPreview(i: { tokenId: string; addressId: string; quantity: string }) {
  const token = mockCryptoWithdrawSetup().tokens.find((t) => t.tokenId === i.tokenId);
  const address = book.find((a) => a.id === i.addressId);
  if (!token || !address) return errorResponse({ code: "address_invalid", message: "That address can't be used for withdrawals." }, 400);
  if (address.chainId !== token.chainId) return errorResponse({ code: "address_invalid", message: "That address is on a different network." }, 400);
  const gross = Number(i.quantity);
  if (gross > token.available) return errorResponse({ code: "insufficient_funds", message: "You don't have enough available to withdraw that." }, 400);
  const fee = 0.01;
  if (gross <= fee) return errorResponse({ code: "preview_invalid", message: "The amount is too small to cover the network fee." }, 400);
  const id = crypto.randomUUID();
  const w: CryptoWithdrawal = {
    id,
    tokenId: token.tokenId,
    addressId: address.id,
    chainId: token.chainId,
    address: address.address,
    gross,
    fee,
    net: Math.round((gross - fee) * 1e6) / 1e6,
    state: "previewed",
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    txHash: null,
    detailCode: null,
    createdAt: new Date().toISOString(),
    submittedAt: null,
    completedAt: null,
    failedAt: null,
  };
  withdrawals.set(id, { ...w, placedAt: 0 });
  return Response.json({ data: w });
}

export function mockCryptoConfirm(previewId: string, pin: string) {
  const w = withdrawals.get(previewId);
  if (!w) return errorResponse({ code: "not_found", message: "This withdrawal expired. Start again." }, 404);
  if (pin !== "123456") return errorResponse({ code: "pin_invalid", message: "That PIN isn't right. Try again." }, 400);
  Object.assign(w, { state: "requested", placedAt: Date.now() });
  return Response.json({ data: mockCryptoWithdrawal(previewId) });
}

export function mockCryptoWithdrawal(id: string): CryptoWithdrawal | null {
  const w = withdrawals.get(id);
  if (!w) return null;
  const age = Date.now() - w.placedAt;
  if (w.state === "requested" && age > 2000) Object.assign(w, { state: "submitted", submittedAt: new Date().toISOString(), txHash: "a3f9c2e8b71d4f06c2a95b3e7d10f8c4e2b6a9d3c5f7e1b8a0d4c6e2f9b3c21e" });
  if (w.state === "submitted" && age > 6000) Object.assign(w, { state: "completed", completedAt: new Date().toISOString() });
  const { placedAt: _p, ...out } = w;
  void _p;
  return out;
}
