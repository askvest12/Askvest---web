import "server-only";
import { num, safeHttps } from "./market";
import type { CryptoAsset, CryptoDepositAddress, CryptoWithdrawal, WithdrawAddress } from "@/lib/home-types";

// Mapping for the crypto endpoints (Wallets module). Money comes back as strings.

type RawNetwork = { chainId: string; displayName: string; minDeposit: string; requiredConfirmations: number; etaText: string; warnings: string[]; status: string };
type RawAsset = { symbol: string; name: string; iconUrl: string | null; priceUsd: string | null; isStablecoin: boolean; networks: RawNetwork[] };
export type RawAssets = { assets: RawAsset[] };

export const toAsset = (a: RawAsset): CryptoAsset => ({
  symbol: a.symbol,
  name: a.name,
  icon: safeHttps(a.iconUrl),
  priceUsd: num(a.priceUsd),
  stablecoin: a.isStablecoin,
  networks: (a.networks ?? []).map((n) => ({
    chainId: n.chainId,
    name: n.displayName,
    minDeposit: num(n.minDeposit) ?? 0,
    confirmations: n.requiredConfirmations,
    eta: n.etaText,
    warnings: (n.warnings ?? []).slice(0, 5),
    enabled: n.status === "enabled",
  })),
});

export type RawDepositAddress = {
  asset: string;
  assetName: string;
  network: string;
  networkName: string;
  address: string;
  memo: string | null;
  minDeposit: string;
  requiredConfirmations: number;
  etaText: string;
  paymentLink: string | null;
  warnings: string[];
};

// Payment links are wallet URIs (stellar:, ethereum:, solana:). Never a web or script URL.
const SAFE_URI = /^(stellar|web\+stellar|ethereum|solana|bitcoin):[^\s<>"']+$/i;

export const toDepositAddress = (a: RawDepositAddress): CryptoDepositAddress => ({
  asset: a.asset,
  assetName: a.assetName,
  network: a.network,
  networkName: a.networkName,
  address: a.address,
  memo: a.memo || null,
  minDeposit: num(a.minDeposit) ?? 0,
  confirmations: a.requiredConfirmations,
  eta: a.etaText,
  qrValue: a.paymentLink && SAFE_URI.test(a.paymentLink) ? a.paymentLink : a.address,
  warnings: (a.warnings ?? []).slice(0, 5),
});

type RawAddress = { id: string; chainId: string; address: string; label: string | null; state: string; activeFrom: string | null };
export const toAddress = (a: RawAddress): WithdrawAddress => ({ id: a.id, chainId: a.chainId, address: a.address, label: a.label, state: a.state, activeFrom: a.activeFrom });

export type RawCryptoWithdrawal = {
  id: string;
  tokenId: string;
  addressId: string;
  chainId: string;
  destinationAddress: string;
  grossQuantity: string;
  fee: string;
  netQuantity: string;
  termsHash: string;
  state: string;
  expiresAt: string | null;
  settlementReference: string | null;
  detailCode: string | null;
  createdAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
};
export const toCryptoWithdrawal = (w: RawCryptoWithdrawal): CryptoWithdrawal => ({
  id: w.id,
  tokenId: w.tokenId,
  addressId: w.addressId,
  chainId: w.chainId,
  address: w.destinationAddress,
  gross: num(w.grossQuantity) ?? 0,
  fee: num(w.fee) ?? 0,
  net: num(w.netQuantity) ?? 0,
  state: w.state,
  expiresAt: w.expiresAt,
  txHash: w.settlementReference,
  detailCode: w.detailCode,
  createdAt: w.createdAt,
  submittedAt: w.submittedAt,
  completedAt: w.completedAt,
  failedAt: w.failedAt,
});
