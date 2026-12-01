import "server-only";
import { errorResponse } from "./route-guard";
import type { BankInstruction, DepositSetup, WithdrawPreview, WithdrawSetup, Withdrawal } from "@/lib/home-types";

// Funding mocks (BACKEND_API_URL empty). Test values:
//   PIN 123456 confirms, anything else is "wrong PIN"
//   Access Bank (•••• 7710) is rejected by the bank, to show the failed screen
//   GTBank (•••• 4821) goes Requested -> Processing -> Completed over ~6 seconds

const GTB = "3f1d0c7a-0000-4000-8000-000000004821";
const ACCESS = "3f1d0c7a-0000-4000-8000-000000007710";
const withdrawals = new Map<string, Withdrawal & { placedAt: number }>();

export function mockWithdrawSetup(): WithdrawSetup {
  return {
    available: true,
    reason: null,
    methods: [{ currency: "NGN", min: 1000, max: 5_000_000, flatFee: 50, feeBps: 0 }],
    beneficiaries: [
      { id: GTB, currency: "NGN", display: "Guaranty Trust Bank •••• 4821 · Amara Okafor", nameVerified: true, state: "active", activeFrom: null },
      { id: ACCESS, currency: "NGN", display: "Access Bank •••• 7710 · Amara Okafor", nameVerified: true, state: "active", activeFrom: null },
    ],
    balances: { NGN: 125_400, USD: 1550.78 },
  };
}

export function mockWithdrawPreview(i: { currency: string; amount: number; beneficiaryId: string }): WithdrawPreview {
  const id = crypto.randomUUID();
  const p: WithdrawPreview = { id, currency: i.currency, beneficiaryId: i.beneficiaryId, receiveAmount: i.amount, fee: 50, total: i.amount + 50, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
  withdrawals.set(id, { ...p, state: "previewed", detailCode: null, requestedAt: null, submittedAt: null, completedAt: null, failedAt: null, placedAt: 0 });
  return p;
}

export function mockWithdrawConfirm(previewId: string, pin: string) {
  const w = withdrawals.get(previewId);
  if (!w) return errorResponse({ code: "not_found", message: "This withdrawal expired. Start again." }, 404);
  if (pin !== "123456") return errorResponse({ code: "pin_invalid", message: "That PIN isn't right. Try again." }, 400);
  const now = new Date().toISOString();
  Object.assign(w, { state: "requested", requestedAt: now, placedAt: Date.now() });
  return Response.json({ data: mockWithdrawal(previewId) });
}

/** Moves the mock withdrawal along with time so the progress screen can be seen working. */
export function mockWithdrawal(id: string): Withdrawal | null {
  const w = withdrawals.get(id);
  if (!w) return null;
  const age = Date.now() - w.placedAt;
  if (w.state === "requested" && age > 2500) Object.assign(w, { state: "submitted", submittedAt: new Date().toISOString() });
  if (w.state === "submitted" && age > 6000) {
    if (w.beneficiaryId === ACCESS) Object.assign(w, { state: "failed", failedAt: new Date().toISOString(), detailCode: "bank_rejected" });
    else Object.assign(w, { state: "completed", completedAt: new Date().toISOString() });
  }
  const { placedAt: _p, ...out } = w;
  void _p;
  return out;
}

export function mockDepositSetup(): DepositSetup {
  return {
    available: true,
    reason: null,
    wallets: [
      { chainId: "eip155:11155111", network: "Ethereum Sepolia (test)", address: "0x9f3C2a7B61d04e8F1c5A2b7D6e9F0a1B2c3D4e5F", memo: null },
      { chainId: "eip155:17000", network: "Ethereum Holesky (test)", address: "0x4A1b2C3d4E5f60718293A4b5C6d7E8f901a2B3c4", memo: null },
    ],
    currencies: ["NGN", "USD"],
    accounts: [],
  };
}

export function mockDepositAccount(currency: string): BankInstruction {
  return {
    currency,
    fields: [
      { label: "Bank", value: "Sample Settlement Bank" },
      { label: "Account name", value: "AskVest / Amara Okafor" },
      { label: "Account number", value: currency === "NGN" ? "9012345678" : "US-SAMPLE-0042" },
    ],
  };
}
