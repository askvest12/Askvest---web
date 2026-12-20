"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/back-button";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/client";
import type { Book, ChartRange, DayChange, Performance } from "@/lib/home-types";
import { EyeIcon } from "./nav-icons";
import { moneyIn, signedMoneyIn, signedPercent } from "./format";

/** Back button + centred title, as on Portfolio, Activity, Explore, Notifications. */
export function ScreenHeader({ title, right, back = "/home" }: { title: string; right?: ReactNode; back?: string }) {
  return (
    <header className="relative flex h-12 items-center justify-center">
      <div className="absolute left-0">
        <BackButton fallbackHref={back} />
      </div>
      <h1 className="text-[18px] font-extrabold text-navy">{title}</h1>
      {right && <div className="absolute right-0">{right}</div>}
    </header>
  );
}

/** Marks design data shown until the backend has an endpoint for it. */
export function SampleTag({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase",
        tone === "dark" ? "bg-white/15 text-white/85" : "bg-surface text-ink-subtle",
        className,
      )}
      title="Sample data until the backend provides this"
    >
      Sample
    </span>
  );
}

export function PillTabs<T extends string>({ options, value, onChange, label, className }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={clsx("flex gap-2 overflow-x-auto [scrollbar-width:none]", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold transition",
            value === o.value ? "bg-navy text-white" : "border border-line bg-white text-navy",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Instrument logo from the catalog (https only), or the ticker as a fallback. */
export function AssetLogo({ logo, symbol, className }: { logo?: string | null; symbol: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={clsx("grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface", className)} aria-hidden="true">
      {logo && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- logos come from the catalog on arbitrary https hosts
        <img src={logo} alt="" className="size-full object-cover" onError={() => setBroken(true)} referrerPolicy="no-referrer" />
      ) : (
        <span className="text-[11px] font-extrabold text-navy">{symbol.slice(0, 4)}</span>
      )}
    </span>
  );
}

export function SectionHead({ title, href, linkLabel = "View all", extra, tone = "navy" }: { title: string; href?: string; linkLabel?: string; extra?: ReactNode; tone?: "navy" | "teal" }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className={clsx("flex items-center gap-2 font-extrabold", tone === "teal" ? "text-[17px] text-teal" : "text-[19px] text-navy")}>
        {title}
        {extra}
      </h2>
      {href && (
        <Link href={href} className="text-[14px] font-bold text-success">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

const RANGES: ChartRange[] = ["1D", "1W", "1M", "3M", "1Y", "ALL"];

function AreaChart({ points, dark }: { points: number[]; dark: boolean }) {
  const id = useId();
  const w = 310;
  const h = 110;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * w, 8 + (h - 16) * (1 - (p - min) / span)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const stroke = dark ? "#5de9d1" : "#0e8f84";
  const [lx, ly] = xy[xy.length - 1];
  const base = 8 + (h - 16) * (1 - (points[0] - min) / span);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-[110px] w-full" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={dark ? "#64d8cb" : "#64d8cb"} stopOpacity={dark ? 0.3 : 0.35} />
          <stop offset="1" stopColor="#64d8cb" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={base} y2={base} stroke={dark ? "#ffffff" : "#0e8f84"} strokeOpacity="0.35" strokeDasharray="4 4" />
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="4" fill={stroke} />
    </svg>
  );
}

/**
 * The portfolio card from Figma ("Portfolio Card / Real" and the practice
 * variant): value, today's change, value chart and range tabs.
 */
export function PortfolioHero({
  book,
  title,
  value,
  today,
  currency = "USD",
  withChart = true,
  hidden,
  onToggleHidden,
  action,
  children,
}: {
  book: Book;
  title: string;
  value: number | null;
  today: DayChange | null;
  /** Display currency for real money (practice is always shown in credits). */
  currency?: string;
  withChart?: boolean;
  hidden: boolean;
  onToggleHidden: () => void;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const dark = book === "real";
  const [range, setRange] = useState<ChartRange>("1D");
  const up = (today?.amount ?? 0) >= 0;
  const cur = book === "real" ? currency : "CREDITS";
  const perf = useQuery({
    queryKey: ["performance", book, range, currency],
    queryFn: () => apiGet<Performance>(`/api/performance?${new URLSearchParams({ book, range, currency })}`),
    enabled: withChart && value !== null,
    placeholderData: (prev) => prev,
  });
  return (
    <section
      aria-label={title}
      className={clsx(
        "relative overflow-hidden rounded-[24px] p-5",
        dark ? "bg-[linear-gradient(160deg,#113a68_0%,#03193d_60%)] text-white" : "bg-[linear-gradient(160deg,#ffffff_0%,#dff3f1_100%)] text-navy ring-1 ring-mint-100",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={clsx("flex items-center gap-1.5 text-[14px] font-semibold", dark ? "text-mint" : "text-navy")}>
          {title}
          {value !== null && (
            <button onClick={onToggleHidden} aria-label={hidden ? "Show balances" : "Hide balances"} className="grid size-7 place-items-center rounded-full">
              <EyeIcon off={hidden} className="size-4" />
            </button>
          )}
        </p>
        {action}
      </div>

      {value === null ? (
        children
      ) : (
        <>
          <p className="mt-1 text-[38px] leading-tight font-extrabold tracking-tight">
            {hidden ? "••••••" : book === "real" ? moneyIn(value, cur) : (
              <>
                {moneyIn(value, "PLAIN")} <span className="text-[20px] font-bold">credits</span>
              </>
            )}
          </p>
          {today && (
            <p className={clsx("mt-1 flex items-center gap-1.5 text-[14.5px] font-bold", up ? (dark ? "text-mint" : "text-success") : dark ? "text-[#ff8a8a]" : "text-danger")}>
              <span aria-hidden="true">{up ? "▲" : "▼"}</span>
              {hidden ? "••••" : signedMoneyIn(today.amount, cur)}
              {today.percent !== null && !hidden && ` (${signedPercent(today.percent)})`}
              <span className={clsx("font-medium", dark ? "text-white/70" : "text-ink-muted")}>Today</span>
            </p>
          )}
          {withChart && (
            <>
              <div className="relative" aria-busy={perf.isFetching}>
                {perf.data && perf.data.points.length >= 2 ? (
                  <AreaChart points={perf.data.points} dark={dark} />
                ) : (
                  <div className={clsx("mt-4 grid h-[110px] place-items-center rounded-[14px] text-[12.5px] font-medium", dark ? "bg-white/5 text-white/60" : "bg-white/60 text-ink-muted")}>
                    {perf.isPending ? "Loading chart…" : "Your value history will show here as it builds up."}
                  </div>
                )}
                {perf.data?.sample && <SampleTag tone={dark ? "dark" : "light"} className="absolute top-3 right-0" />}
              </div>
              <div role="tablist" aria-label="Chart range" className="mt-3 flex justify-between">
                {RANGES.map((r) => (
                  <button
                    key={r}
                    role="tab"
                    aria-selected={range === r}
                    onClick={() => setRange(r)}
                    className={clsx(
                      "h-8 rounded-full px-3.5 text-[13px] font-bold transition",
                      range === r ? (dark ? "bg-mint text-navy" : "bg-navy text-white") : dark ? "text-white/75" : "text-ink-muted",
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          )}
          {children}
        </>
      )}
    </section>
  );
}

/** Bottom sheet over a dimmed backdrop (Figma: currency picker, gift review). Closes on Escape or backdrop tap. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 mx-auto flex flex-col justify-end md:max-w-[430px]" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-navy/45" />
      <div className="relative rounded-t-[28px] bg-white px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(3,25,61,0.15)]">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-line" aria-hidden="true" />
        <div className="mt-3 flex items-center justify-between">
          <h2 className="text-[20px] font-extrabold text-navy">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full text-navy">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const CURRENCIES = [
  { code: "USD", name: "US Dollar", where: "United States", flag: "us" },
  { code: "EUR", name: "Euro", where: "Eurozone", flag: "eu" },
  { code: "NGN", name: "Nigerian Naira", where: "Nigeria", flag: "ng" },
  { code: "GBP", name: "British Pound", where: "United Kingdom", flag: "gb" },
  { code: "GHS", name: "Ghanaian Cedi", where: "Ghana", flag: "gh" },
];

/**
 * Display currency picker (Figma). The backend converts portfolio values with
 * its display rates; if it has no rate for a currency, Home falls back to USD
 * and the sheet says so.
 */
export function CurrencySheet({ open, onClose, value, onApply, unavailable }: { open: boolean; onClose: () => void; value: string; onApply: (c: string) => void; unavailable?: string | null }) {
  const [picked, setPicked] = useState(value);
  return (
    <Sheet open={open} onClose={onClose} title="Display currency">
      <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Choose the currency you want to view your portfolio in.</p>
      {unavailable && (
        <p role="status" className="mt-2 rounded-[10px] bg-danger-50 px-3 py-2 text-[12.5px] font-semibold text-danger">
          {unavailable} isn&apos;t available yet, so values are shown in USD.
        </p>
      )}
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Display currency">
        {CURRENCIES.map((c) => {
          const on = c.code === picked;
          return (
            <div key={c.code}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(c.code)}
                className={clsx("flex w-full items-center gap-3 rounded-[14px] border px-3.5 py-3 text-left", on ? "border-mint-600 bg-mint-50" : "border-line")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local static flag */}
                <img src={`/flags/${c.flag}.svg`} alt="" className="size-8 rounded-full object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-bold text-navy">{c.name}</span>
                  <span className="block text-[12px] font-medium text-ink-muted">
                    {c.code} · {c.where}
                  </span>
                </span>
                <span className={clsx("grid size-5 place-items-center rounded-full border-2", on ? "border-teal bg-teal" : "border-line")} aria-hidden="true">
                  {on && <span className="size-2 rounded-full bg-white" />}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <button
        onClick={() => {
          onApply(picked);
          onClose();
        }}
        className="mt-5 h-[54px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white"
      >
        Apply
      </button>
    </Sheet>
  );
}
