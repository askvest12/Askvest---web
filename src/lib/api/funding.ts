import "server-only";
import { num } from "./market";
import type { BankInstruction, Beneficiary, CryptoWallet, WithdrawMethod, WithdrawPreview, Withdrawal } from "@/lib/home-types";

// Mapping for /real/funding/* and /real/wallets responses. Money comes back as strings.

type RawMethod = { currency: string; withdrawalMinimum: number | string; withdrawalMaximum: number | string; withdrawalFlatFee: number | string; withdrawalFeeBps: number };
export const toMethod = (m: RawMethod): WithdrawMethod => ({
  currency: m.currency,
  min: num(m.withdrawalMinimum) ?? 0,
  max: num(m.withdrawalMaximum) ?? 0,
  flatFee: num(m.withdrawalFlatFee) ?? 0,
  feeBps: m.withdrawalFeeBps ?? 0,
});

type RawBeneficiary = { id: string; currency: string; maskedDisplay: string; nameVerified: boolean; state: string; activeFrom: string | null };
export const toBeneficiary = (b: RawBeneficiary): Beneficiary => ({ id: b.id, currency: b.currency, display: b.maskedDisplay, nameVerified: b.nameVerified, state: b.state, activeFrom: b.activeFrom });

export type RawWithdrawal = {
  id: string;
  currency: string;
  beneficiaryId: string;
  receiveAmount: string;
  feeAmount: string;
  totalDebited: string;
  termsHash: string;
  state: string;
  expiresAt: string | null;
  detailCode: string | null;
  requestedAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
};
export const toPreview = (w: RawWithdrawal): WithdrawPreview => ({
  id: w.id,
  currency: w.currency,
  beneficiaryId: w.beneficiaryId,
  receiveAmount: num(w.receiveAmount) ?? 0,
  fee: num(w.feeAmount) ?? 0,
  total: num(w.totalDebited) ?? 0,
  expiresAt: w.expiresAt,
});
export const toWithdrawal = (w: RawWithdrawal): Withdrawal => ({
  ...toPreview(w),
  state: w.state,
  detailCode: w.detailCode,
  requestedAt: w.requestedAt,
  submittedAt: w.submittedAt,
  completedAt: w.completedAt,
  failedAt: w.failedAt,
});

const NETWORKS: Record<string, string> = { "eip155:1": "Ethereum", "eip155:11155111": "Ethereum Sepolia (test)", "eip155:17000": "Ethereum Holesky (test)", "eip155:8453": "Base", "eip155:137": "Polygon" };
type RawWallet = { chainId: string; address: string; memo: string | null };
export const toWallet = (w: RawWallet): CryptoWallet => ({ chainId: w.chainId, network: NETWORKS[w.chainId] ?? w.chainId, address: w.address, memo: w.memo });

const LABELS: Record<string, string> = { bankName: "Bank", accountName: "Account name", accountNumber: "Account number", reference: "Reference", sortCode: "Sort code", iban: "IBAN", bic: "BIC" };
type RawAccount = { currency: string; instruction: Record<string, unknown> };
/** Provider instructions are free-form: show string fields with friendly labels where known. */
export const toInstruction = (a: RawAccount): BankInstruction => ({
  currency: a.currency,
  fields: Object.entries(a.instruction ?? {})
    .filter(([, v]) => typeof v === "string" || typeof v === "number")
    .slice(0, 8)
    .map(([k, v]) => ({ label: LABELS[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()), value: String(v) })),
});

export const FUNDING_MESSAGES: Record<string, string> = {
  "auth.pin_invalid": "That PIN isn't right. Try again.",
  "auth.pin_locked": "Too many wrong PINs. Your PIN is locked for a while.",
  "auth.pin_not_set": "Set a transaction PIN first (Profile, Security).",
  "auth.step_up_invalid": "Your confirmation expired. Please try again.",
  "funding.limit_exceeded": "That amount is outside your withdrawal limits.",
  "funding.beneficiary_invalid": "That bank account can't be used.",
  "funding.beneficiary_cooling_off": "This bank account was added recently and isn't ready for withdrawals yet.",
  "funding.not_available": "Withdrawals aren't available for this currency.",
  "funding.unavailable": "Withdrawals are temporarily unavailable. Try again shortly.",
  "ledger.insufficient_funds": "You don't have enough available to withdraw that.",
  "compliance.not_eligible": "Verify your identity to move real money.",
};
