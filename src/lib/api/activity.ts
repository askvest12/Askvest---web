import "server-only";
import { authedFetch } from "./auth-call";
import { getInstruments, num } from "./market";
import type { Activity, Book } from "@/lib/home-types";

// Practice: GET /practice/orders -> { items: [...] }, enums camelCase (buy, filled, open, cancelled)
// Real:     GET /real/orders     -> [...], states pending_submission, submitting, submitted, executed, failed, cancelled, needs_reconciliation
type PracticeOrder = { id: string; instrumentId: string; side: string; state: string; filledQuantity: string | null; requestedQuantity: string | null; cashAmount: string | null; createdAt: string; filledAt: string | null };
type RealOrder = { id: string; instrumentId: string; side: string; state: string; quantity: string; total: string; createdAt: string; executedAt: string | null };

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function when(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString() ? "Today" : dateFmt.format(d);
}

function units(q: number | null) {
  if (q === null) return "";
  return `${q} ${q === 1 ? "unit" : "units"}`;
}

/** Recent orders for one mode, newest first, as activity rows. Returns null if the orders call failed. */
export async function loadActivity(request: Request, book: Book, limit = 20): Promise<Activity[] | null> {
  let raw: { id: string; instrumentId: string; side: string; status: Activity["status"]; quantity: number | null; amount: number | null; at: string }[];

  if (book === "practice") {
    const r = await authedFetch<{ items: PracticeOrder[] }>(request, `/practice/orders?limit=${limit}`, { method: "GET" });
    if (!r.ok) return null;
    raw = r.data.items.map((o) => ({
      id: o.id,
      instrumentId: o.instrumentId,
      side: o.side,
      status: o.state === "filled" ? "completed" : o.state === "cancelled" ? "cancelled" : "pending",
      quantity: num(o.filledQuantity) ?? num(o.requestedQuantity),
      amount: num(o.cashAmount),
      at: o.filledAt ?? o.createdAt,
    }));
  } else {
    const r = await authedFetch<RealOrder[]>(request, `/real/orders`, { method: "GET" });
    if (!r.ok) return null;
    raw = r.data.slice(0, limit).map((o) => ({
      id: o.id,
      instrumentId: o.instrumentId,
      side: o.side,
      status: o.state === "executed" ? "completed" : o.state === "failed" ? "failed" : o.state === "cancelled" ? "cancelled" : "pending",
      quantity: num(o.quantity),
      amount: num(o.total),
      at: o.executedAt ?? o.createdAt,
    }));
  }

  const catalog = await getInstruments(request, raw.map((o) => o.instrumentId));
  return raw.map((o) => {
    const inst = catalog.get(o.instrumentId);
    const name = inst ? inst.name : o.instrumentId;
    const sell = o.side === "sell";
    return {
      id: o.id,
      kind: sell ? "sell" : "buy",
      title: `${sell ? "Sold" : o.status === "completed" ? "Bought" : "Buy"} ${name}`,
      detail: [units(o.quantity), when(o.at)].filter(Boolean).join(" · "),
      // Money leaving the account is negative, money coming in is positive.
      amount: o.amount === null ? null : sell ? Math.abs(o.amount) : -Math.abs(o.amount),
      status: o.status,
      at: o.at,
    };
  });
}
