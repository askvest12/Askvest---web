import type { Book } from "@/lib/home-types";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const num = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Real money in dollars; practice in virtual credits (Figma: "516.27 credits"). */
export function money(value: number, book: Book) {
  return book === "real" ? usd.format(value) : `${num.format(value)} cr`;
}

export function signedMoney(value: number, book: Book) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${money(Math.abs(value), book)}`;
}

export function signedPercent(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${num.format(Math.abs(value))}%`;
}

export function price(value: number, currency: string | null) {
  if (currency && /^[A-Z]{3}$/.test(currency)) {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(value);
    } catch {
      /* unknown currency code: fall through */
    }
  }
  return num.format(value);
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function initials(name: string | null, email: string) {
  const source = name?.trim() || email.split("@")[0];
  const parts = source.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export const DOC_LABELS: Record<string, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  risk_disclosure: "Risk Disclosure",
  token_disclosure: "Token Disclosure",
  ai_processing: "AI Processing Notice",
};

/** Money in a display currency. "CREDITS" adds the practice suffix, "PLAIN" is just the number. */
export function moneyIn(value: number, currency: string) {
  if (currency === "CREDITS") return `${num.format(value)} cr`;
  if (currency === "PLAIN") return num.format(value);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(value);
  } catch {
    return `${num.format(value)} ${currency}`;
  }
}

export function signedMoneyIn(value: number, currency: string) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${moneyIn(Math.abs(value), currency)}`;
}

/** "2h ago", "Yesterday", "Nov 12". */
export function ago(iso: string, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (mins < 1) return "Now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  if (hours < 48) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(iso));
}
