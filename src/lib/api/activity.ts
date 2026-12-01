import "server-only";
import { authedFetch } from "./auth-call";
import { num } from "./market";
import type { Activity, Book } from "@/lib/home-types";

// GET /{book}/activity: the backend's unified feed (orders, trades, deposits,
// withdrawals, conversions, practice credits), newest first. Titles come from
// the backend; we only pick the icon, sign and status chip.
type FeedItem = {
  id: string;
  type: string;
  status: string;
  at: string;
  title: string;
  amount: number | string | null;
  currency: string | null;
  symbol: string | null;
  side: string | null;
};

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (iso: string) => (new Date(iso).toDateString() === new Date().toDateString() ? "Today" : dateFmt.format(new Date(iso)));

function kindOf(i: FeedItem): Activity["kind"] {
  if (i.type === "order" || i.type === "trade") return i.side === "sell" ? "sell" : "buy";
  if (i.type === "deposit" || i.type === "deposit_intent" || i.type === "practice_credit") return "deposit";
  if (i.type === "withdrawal") return "withdrawal";
  if (i.type.startsWith("gift")) return "gift";
  return "other";
}

function statusOf(s: string): Activity["status"] {
  if (s === "completed" || s === "filled" || s === "claimed") return "completed";
  if (s === "cancelled" || s === "expired") return "cancelled";
  if (s === "failed" || s === "rejected") return "failed";
  return "pending";
}

export function toActivity(i: FeedItem): Activity {
  const kind = kindOf(i);
  const raw = num(i.amount);
  // Money in is positive, money out negative, whatever sign the feed uses.
  const out = kind === "buy" || kind === "withdrawal" || (kind === "gift" && !/received|claimed/i.test(i.title));
  return {
    id: i.id,
    kind,
    title: i.title,
    detail: [i.symbol, when(i.at)].filter(Boolean).join(" · "),
    amount: raw === null ? null : out ? -Math.abs(raw) : Math.abs(raw),
    status: statusOf(i.status),
    at: i.at,
  };
}

/** Returns null when the feed can't be read (for example, the mode isn't allowed yet). */
export async function loadActivity(request: Request, book: Book, limit = 20): Promise<Activity[] | null> {
  const r = await authedFetch<{ items: FeedItem[] }>(request, `/${book}/activity?limit=${limit}`, { method: "GET" });
  return r.ok ? r.data.items.map(toActivity) : null;
}
