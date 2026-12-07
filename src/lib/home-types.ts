// Shapes shared by our /api routes and the app screens.
// Real fields follow the backend contracts (camelCase JSON) in askvest12/AskVest.
// Anything marked `sample` is design data from lib/api/sample-data.ts, shown
// until the backend has an endpoint for it.

export type Book = "practice" | "real";

export type Blocker = { code: string; message: string };

export type Holding = {
  instrumentId: string;
  symbol: string;
  name: string;
  quantity: number;
  costBasis: number;
  averageCostPerUnit?: number | null;
  latestPrice: number | null;
  marketValue: number | null;
  unrealizedProfit: number | null;
  unrealizedProfitPercent: number | null;
  flags: string[];
  /** From the catalog, when known. */
  logo?: string | null;
  kind?: string | null;
};

export type Totals = {
  cash: number;
  holdingsValue: number;
  costBasis: number;
  unrealized: number;
  realized: number;
  income: number;
  totalValue: number;
};

export type Portfolio = {
  book: Book;
  asOf: string;
  valuationCurrency: string;
  /** True when some holdings could not be priced, so totals are incomplete. */
  partial: boolean;
  holdings: Holding[];
  totals: Totals;
};

export type WatchItem = {
  instrumentId: string;
  symbol: string;
  name: string;
  price: number | null;
  currency: string | null;
  label: string;
  /** Percent change against the previous close, when the price feed has one. */
  changePercent?: number | null;
  kind?: string | null;
  logo?: string | null;
};

export type LegalDocument = { type: string; version: string; url: string | null; requiredFor: string; accepted: boolean };

export type BookState =
  | { status: "ready"; portfolio: Portfolio }
  /** Practice only: eligible, but the virtual account hasn't been started. */
  | { status: "not_started"; startingCredits: number | null }
  | { status: "blocked"; blockers: Blocker[] };

/** Change since the previous close, summed over priced holdings. */
export type DayChange = { amount: number; percent: number | null };

export type ChartRange = "1D" | "1W" | "1M" | "3M" | "1Y" | "ALL";
/** GET /{book}/portfolio/performance. `sample` only in mock mode. */
export type Performance = { sample: boolean; empty: boolean; partial: boolean; currency: string; points: number[]; change: DayChange | null };

/** GET /{book}/portfolio/summary, in the display currency. */
export type Summary = {
  currency: string;
  balance: number;
  empty: boolean;
  partial: boolean;
  today: DayChange | null;
  totalInvested: number;
  currentValue: number;
  cashValue: number;
  unrealized: number;
  unrealizedPercent: number | null;
  realized: number;
};

/** GET /onboarding/checklist: create_account, verify_identity, add_money, first_investment. */
export type Checklist = { completed: number; total: number; steps: { id: string; status: "done" | "pending" | "locked"; minutes: number | null }[] };

export type Insight = { id: string; tag: string; kind: string; title: string; summary: string; publishedAt: string; source: string; link: string | null; symbol?: string; move?: number | null; image?: string | null };

export type HomeData = {
  user: { fullName: string | null; email: string };
  realAllowed: boolean;
  practiceAllowed: boolean;
  book: Book;
  state: BookState;
  /** Documents still to accept for the selected book (for the consent card). */
  documents: LegalDocument[];
  watchlist: WatchItem[];
  sparklines: Record<string, number[]>;
  currency: string;
  summary: Summary | null;
  today: DayChange | null;
  checklist: Checklist | null;
  popular: WatchItem[];
  recent: Activity[];
  insights: { sample: boolean; disclaimer: string | null; items: Insight[] };
  unread: number;
};

export type Activity = {
  id: string;
  kind: "buy" | "sell" | "deposit" | "withdrawal" | "gift" | "other";
  title: string;
  detail: string;
  amount: number | null;
  status: "completed" | "pending" | "failed" | "cancelled";
  at: string;
};

export type AllocationSlice = { key: "stock" | "etf" | "other" | "cash"; label: string; value: number };

export type PortfolioDetail = {
  book: Book;
  state: BookState;
  today: DayChange | null;
  allocation: AllocationSlice[];
  activity: Activity[];
  sparklines: Record<string, number[]>;
  summary: Summary | null;
};

export type ExploreItem = WatchItem & { watched: boolean };

/** GET /notifications. Alerts: security, funding, trading, gifts. Updates: system. */
export type Notification = { id: string; category: string; tab: "alerts" | "updates"; book: string; type: string; title: string; body: string; at: string; unread: boolean };

export type ProfileData = {
  fullName: string | null;
  email: string;
  verified: boolean;
  legal: { terms: string | null; privacy: string | null };
};

/** A tokenized holding that can be gifted (GET /api/gift). */
export type Giftable = { instrumentId: string; symbol: string; name: string; logo: string | null; price: number | null; tokenId: string; available: number };
export type GiftSetup = { available: boolean; reason: string | null; items: Giftable[]; cash: number };
export type GiftReceipt = { sample: boolean; id: string; claimCode: string; status: string; sentAt: string; expiresAt: string };

/** Withdrawals (GET /api/funding/withdraw). Amounts are in the withdrawal currency. */
export type Beneficiary = { id: string; currency: string; display: string; nameVerified: boolean; state: string; activeFrom: string | null };
export type WithdrawMethod = { currency: string; min: number; max: number; flatFee: number; feeBps: number };
export type WithdrawSetup = { available: boolean; reason: string | null; methods: WithdrawMethod[]; beneficiaries: Beneficiary[]; balances: Record<string, number> };
export type WithdrawPreview = { id: string; currency: string; beneficiaryId: string; receiveAmount: number; fee: number; total: number; expiresAt: string | null };
export type Withdrawal = WithdrawPreview & { state: string; detailCode: string | null; requestedAt: string | null; submittedAt: string | null; completedAt: string | null; failedAt: string | null };

/** Deposits (GET /api/funding/deposit). */
export type CryptoNetwork = { chainId: string; name: string; minDeposit: number; confirmations: number; eta: string; warnings: string[]; enabled: boolean };
export type CryptoAsset = { symbol: string; name: string; icon: string | null; priceUsd: number | null; stablecoin: boolean; networks: CryptoNetwork[] };
export type CryptoDepositAddress = {
  asset: string;
  assetName: string;
  network: string;
  networkName: string;
  address: string;
  memo: string | null;
  minDeposit: number;
  confirmations: number;
  eta: string;
  /** Payment URI for the QR code when the network has one, else the plain address. */
  qrValue: string;
  warnings: string[];
};
export type BankInstruction = { currency: string; fields: { label: string; value: string }[] };
/** crypto: why crypto deposits are off ("verification_required", "no_networks"), or null when available. */
export type DepositSetup = { available: boolean; reason: string | null; crypto: string | null; assets: CryptoAsset[]; currencies: string[]; accounts: BankInstruction[] };

// Crypto withdrawals move tokenized holdings to an external wallet on the token's chain.
export type WithdrawableToken = { tokenId: string; instrumentId: string; symbol: string; name: string; logo: string | null; chainId: string; network: string; price: number | null; available: number; decimals: number };
export type WithdrawAddress = { id: string; chainId: string; address: string; label: string | null; state: string; activeFrom: string | null };
export type CryptoWithdrawSetup = { available: boolean; reason: string | null; tokens: WithdrawableToken[]; addresses: WithdrawAddress[] };
export type CryptoWithdrawal = {
  id: string;
  tokenId: string;
  addressId: string;
  chainId: string;
  address: string;
  gross: number;
  fee: number;
  net: number;
  state: string;
  expiresAt: string | null;
  txHash: string | null;
  detailCode: string | null;
  createdAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
};
