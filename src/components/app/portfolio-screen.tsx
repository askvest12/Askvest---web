"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiGet, ApiError } from "@/lib/api/client";
import type { Activity, AllocationSlice, Book, PortfolioDetail } from "@/lib/home-types";
import { ArrowInIcon, GiftSmallIcon, PlusIcon, TrendDownIcon, TrendUpIcon, WalletIcon } from "./nav-icons";
import { HoldingRow } from "./home-screen";
import { PortfolioHero, ScreenHeader, SectionHead } from "./ui";
import { money, moneyIn, signedMoney, signedMoneyIn } from "./format";
import { useBook, useDisplayCurrency } from "./use-book";

const SLICE_COLORS: Record<AllocationSlice["key"], string> = { stock: "#03193d", etf: "#64d8cb", other: "#9fb3c8", cash: "#d9e2ec" };
type SortKey = "value" | "gain" | "name";

/** Portfolio tab, from Figma. */
export function PortfolioScreen() {
  const router = useRouter();
  const [book] = useBook();
  const [currency] = useDisplayCurrency();
  const [hidden, setHidden] = useState(false);
  const [sort, setSort] = useState<SortKey>("value");

  const q = useQuery({
    queryKey: ["portfolio", book, currency],
    queryFn: () => apiGet<PortfolioDetail>(`/api/portfolio?${new URLSearchParams({ ...(book ? { book } : {}), currency })}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const d = q.data;
  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader title="Portfolio" />
      {q.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-4 h-72 animate-pulse rounded-[24px] bg-surface" />
      ) : q.isError ? (
        <div role="alert" className="mt-6 rounded-[var(--radius-card)] border border-line p-5 text-center">
          <p className="text-[14px] font-semibold text-navy">{q.error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={() => q.refetch()}>
            Try again
          </Button>
        </div>
      ) : d!.state.status !== "ready" ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line p-5">
          <p className="text-[16px] font-bold text-navy">{d!.book === "real" ? "Real money isn't set up yet" : "Practice isn't set up yet"}</p>
          <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Finish the steps on Home to see your portfolio here.</p>
          <Link href="/home" className="mt-4 inline-block text-[14px] font-bold text-success">
            Go to Home
          </Link>
        </div>
      ) : (
        <Ready d={d!} hidden={hidden} setHidden={setHidden} sort={sort} setSort={setSort} />
      )}
    </main>
  );
}

function Ready({ d, hidden, setHidden, sort, setSort }: { d: PortfolioDetail; hidden: boolean; setHidden: (f: (h: boolean) => boolean) => void; sort: SortKey; setSort: (s: SortKey) => void }) {
  if (d.state.status !== "ready") return null;
  const { totals, holdings } = d.state.portfolio;
  const mask = (s: string) => (hidden ? "••••" : s);
  const cur = d.book === "practice" ? "CREDITS" : (d.summary?.currency ?? "USD");
  const sorted = [...holdings].sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) : sort === "gain" ? (b.unrealizedProfitPercent ?? -Infinity) - (a.unrealizedProfitPercent ?? -Infinity) : (b.marketValue ?? 0) - (a.marketValue ?? 0),
  );
  const nextSort: Record<SortKey, SortKey> = { value: "gain", gain: "name", name: "value" };
  const sortLabel: Record<SortKey, string> = { value: "Value", gain: "Gain", name: "Name" };

  return (
    <>
      <div className="mt-4">
        <PortfolioHero book={d.book} title="Total value" value={d.summary?.balance ?? totals.totalValue} today={d.today} currency={d.summary?.currency ?? "USD"} hidden={hidden} onToggleHidden={() => setHidden((h) => !h)} />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <Stat label="Total invested" value={mask(moneyIn(d.summary?.totalInvested ?? totals.costBasis, cur))} />
        <Stat label="Today" value={d.today ? mask(signedMoneyIn(d.today.amount, cur)) : "No data"} tone={d.today ? (d.today.amount < 0 ? "down" : "up") : undefined} />
        <Stat label="Cash" value={mask(moneyIn(d.summary?.cashValue ?? totals.cash, cur))} />
      </div>

      {d.allocation.length > 0 && <Allocation slices={d.allocation} book={d.book} hidden={hidden} />}

      <section aria-labelledby="pf-holdings" className="mt-6">
        <div className="flex items-center justify-between">
          <h2 id="pf-holdings" className="text-[19px] font-extrabold text-navy">
            Holdings
          </h2>
          <button onClick={() => setSort(nextSort[sort])} className="text-[14px] font-bold text-success" aria-label={`Sort holdings, currently by ${sortLabel[sort]}`}>
            Sort: {sortLabel[sort]}
          </button>
        </div>
        {sorted.length === 0 ? (
          <p className="mt-3 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">You don&apos;t own anything yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
            {sorted.map((h) => (
              <HoldingRow
                key={h.instrumentId}
                h={h}
                book={d.book}
                hidden={hidden}
                points={d.sparklines[h.instrumentId]}
                detail={`${h.quantity} ${h.quantity === 1 ? "unit" : "units"}${h.averageCostPerUnit ? ` · avg ${money(h.averageCostPerUnit, d.book)}` : ` · ${h.symbol}`}`}
              />
            ))}
            {totals.cash > 0 && (
              <li className="flex items-center gap-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- local static flag */}
                <img src="/flags/us.svg" alt="" className="size-11 shrink-0 rounded-full object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-navy">{d.book === "practice" ? "Practice credits" : "US Dollar"}</p>
                  <p className="text-[12.5px] font-medium text-ink-muted">{d.book === "practice" ? "Available to invest" : "Currency wallet"}</p>
                </div>
                <p className="shrink-0 text-[14.5px] font-bold text-navy">{hidden ? "••••" : money(totals.cash, d.book)}</p>
              </li>
            )}
          </ul>
        )}
      </section>

      <section aria-labelledby="pf-activity" className="mt-6">
        <div id="pf-activity">
          <SectionHead title="Recent activity" href="/activity" />
        </div>
        <ActivityList items={d.activity} book={d.book} compact />
      </section>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-[14px] border border-line bg-white px-2.5 py-3">
      <p className="text-[12px] font-medium text-ink-muted">{label}</p>
      <p className={clsx("mt-1 text-[13.5px] leading-tight font-extrabold whitespace-nowrap", tone === "up" ? "text-success" : tone === "down" ? "text-danger" : "text-navy")}>{value}</p>
    </div>
  );
}

function compact(v: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
}

function Allocation({ slices, book, hidden }: { slices: AllocationSlice[]; book: Book; hidden: boolean }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = 15.9155; // circumference 100
  const pcts = slices.map((s) => (total > 0 ? (s.value / total) * 100 : 0));
  const offsets = pcts.map((_, i) => 25 - pcts.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <section aria-labelledby="alloc-h" className="mt-6">
      <h2 id="alloc-h" className="text-[19px] font-extrabold text-navy">
        Allocation
      </h2>
      <div className="mt-3 flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
        <div className="relative size-[132px] shrink-0">
          <svg viewBox="0 0 42 42" className="size-full" aria-hidden="true">
            {slices.map((s, i) => (
              <circle key={s.key} cx="21" cy="21" r={r} fill="none" stroke={SLICE_COLORS[s.key]} strokeWidth="7" strokeDasharray={`${pcts[i]} ${100 - pcts[i]}`} strokeDashoffset={offsets[i]} />
            ))}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-[17px] font-extrabold text-navy">{hidden ? "••••" : book === "real" ? `$${compact(total)}` : compact(total)}</p>
              <p className="text-[11.5px] font-medium text-ink-muted">Total</p>
            </div>
          </div>
        </div>
        <ul className="min-w-0 flex-1 space-y-2.5">
          {slices.map((s) => (
            <li key={s.key} className="flex items-center gap-2.5">
              <span className="size-3 shrink-0 rounded-full" style={{ background: SLICE_COLORS[s.key] }} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-navy">{s.label}</p>
                <p className="text-[11.5px] font-medium text-ink-muted">{hidden ? "••••" : money(s.value, book)}</p>
              </div>
              <p className="text-[14px] font-bold text-navy">{total > 0 ? Math.round((s.value / total) * 100) : 0}%</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ActivityList({ items, book, compact: small }: { items: Activity[]; book: Book; compact?: boolean }) {
  if (items.length === 0) {
    return <p className="mt-3 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">No activity yet.</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 py-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
            {a.kind === "deposit" ? <ArrowInIcon className="size-5" /> : a.kind === "withdrawal" ? <WalletIcon className="size-5" /> : a.kind === "gift" ? <GiftSmallIcon className="size-5" /> : a.kind === "sell" ? <TrendDownIcon className="size-5" /> : small ? <PlusIcon className="size-5" /> : <TrendUpIcon className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold text-navy">{a.title}</p>
            <p className="truncate text-[12.5px] font-medium text-ink-muted">{a.detail}</p>
          </div>
          <div className="shrink-0 text-right">
            {a.amount !== null && <p className={clsx("text-[14.5px] font-bold", a.amount > 0 ? "text-success" : "text-navy")}>{book === "practice" ? signedMoney(a.amount, book) : signedMoneyIn(a.amount, "USD")}</p>}
            {!small && <StatusChip status={a.status} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

function StatusChip({ status }: { status: Activity["status"] }) {
  const map = {
    completed: { label: "Completed", cls: "bg-mint-50 text-success" },
    pending: { label: "Pending", cls: "bg-surface text-navy" },
    failed: { label: "Failed", cls: "bg-danger-50 text-danger" },
    cancelled: { label: "Cancelled", cls: "bg-surface text-ink-muted" },
  }[status];
  return <span className={clsx("mt-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold", map.cls)}>{map.label}</span>;
}
