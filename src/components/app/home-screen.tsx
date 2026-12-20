"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InfoIcon } from "@/components/ui/feedback";
import { LogoMark } from "@/components/ui/logo";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import type { Book, BookState, HomeData, Holding, Portfolio, Summary as SummaryData, WatchItem } from "@/lib/home-types";
import { ArrowInIcon, BellIcon, BookmarkIcon, CapIcon, ChartBarsIcon, CheckSmallIcon, ChevronRightIcon, DocIcon, DollarIcon, GiftSmallIcon, HeadsetIcon, NewsIcon, PlusIcon, RefreshIcon, RocketIcon, WalletIcon } from "./nav-icons";
import { Sparkline } from "./sparkline";
import { AssetLogo, CurrencySheet, PortfolioHero, SampleTag, SectionHead, Sheet } from "./ui";
import { ago, DOC_LABELS, greeting, initials, money, moneyIn, price, signedMoneyIn, signedPercent } from "./format";
import { useBook, useDisplayCurrency } from "./use-book";

/** 01 · Main Home (Real money / Practice mode), from Figma. */
export function HomeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [book, setBook] = useBook();
  const [currency, setCurrency] = useDisplayCurrency();
  const [hidden, setHidden] = useState(false);

  const home = useQuery({
    queryKey: ["home", book, currency],
    queryFn: () => apiGet<HomeData>(`/api/home?${new URLSearchParams({ ...(book ? { book } : {}), currency })}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
    // Prices go stale: refresh when the user comes back to the app.
    refetchOnWindowFocus: true,
  });
  const signedOut = home.error instanceof ApiError && home.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["home"] });
  const data = home.data;
  const activeBook: Book = data?.book ?? book ?? "practice";

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <Header data={data} />

      <div role="tablist" aria-label="Account mode" className="mt-5 grid grid-cols-2 rounded-full border border-line bg-surface p-1">
        {(["real", "practice"] as const).map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={activeBook === b}
            onClick={() => setBook(b)}
            className={clsx(
              "flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-bold transition",
              activeBook === b ? "bg-navy text-mint shadow-[0_4px_12px_rgba(3,25,61,0.2)]" : "text-ink-muted",
            )}
          >
            {b === "real" ? <ChartBarsIcon className="size-4" /> : <CapIcon className="size-4" />}
            {b === "real" ? "Real money" : "Practice mode"}
          </button>
        ))}
      </div>

      {home.isPending ? (
        <Skeleton />
      ) : !data ? (
        <div role="alert" className="mt-6 rounded-[var(--radius-card)] border border-line p-5 text-center">
          <p className="text-[14px] font-semibold text-navy">{home.error?.message ?? "Something went wrong."}</p>
          <Button variant="secondary" className="mt-4" onClick={() => home.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {home.isError && <StaleBanner savedAt={home.dataUpdatedAt} onRetry={() => home.refetch()} retrying={home.isFetching} />}
          <div className={clsx(home.isError && "pointer-events-none opacity-55 grayscale-[35%]")} aria-hidden={home.isError || undefined}>
            <Body data={data} hidden={hidden} setHidden={setHidden} refresh={refresh} onReload={() => home.refetch()} reloading={home.isFetching} currency={currency} setCurrency={setCurrency} setBook={setBook} />
          </div>
          {home.isFetching && !home.isError && <RefreshOverlay />}
        </>
      )}
    </main>
  );
}

function Body({
  data,
  hidden,
  setHidden,
  refresh,
  onReload,
  reloading,
  currency,
  setCurrency,
  setBook,
}: {
  data: HomeData;
  hidden: boolean;
  setHidden: (f: (h: boolean) => boolean) => void;
  refresh: () => void;
  onReload: () => void;
  reloading: boolean;
  currency: string;
  setCurrency: (c: string) => void;
  setBook: (b: Book) => void;
}) {
  const real = data.book === "real";
  const ready = data.state.status === "ready";
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const currencyControls = (
    <span className="flex items-center gap-2">
      <button onClick={onReload} disabled={reloading} aria-label="Refresh prices" className="grid size-8 place-items-center rounded-full border border-white/25 text-white disabled:opacity-60">
        <RefreshIcon className={clsx("size-4", reloading && "animate-spin")} />
      </button>
      <button onClick={() => setCurrencyOpen(true)} aria-label={`Display currency: ${data.currency}`} className="flex h-8 items-center gap-1 rounded-full border border-white/25 px-3 text-[12.5px] font-bold text-white">
        {data.currency} <span aria-hidden="true">▾</span>
      </button>
    </span>
  );
  const sheet = (
    <CurrencySheet
      key={data.currency}
      open={currencyOpen}
      onClose={() => setCurrencyOpen(false)}
      value={data.currency}
      onApply={setCurrency}
      unavailable={currency !== data.currency && ready ? currency : null}
    />
  );

  // New real-money account (Figma "new screen"): checklist instead of a portfolio.
  if (real && data.checklist && (!ready || data.summary?.empty)) {
    return (
      <>
        <FreshHome data={data} controls={ready ? currencyControls : null} onPractice={() => setBook("practice")} />
        {sheet}
      </>
    );
  }

  return (
    <>
      <div className="mt-4">
        <PortfolioHero
          book={data.book}
          title={real ? "Your Portfolio" : "Practice Portfolio"}
          value={ready ? (data.summary?.balance ?? (data.state as Extract<BookState, { status: "ready" }>).portfolio.totals.totalValue) : null}
          today={data.today}
          currency={data.currency}
          hidden={hidden}
          onToggleHidden={() => setHidden((h) => !h)}
          action={
            real ? (
              ready && currencyControls
            ) : (
              <span className="flex items-center gap-1.5 rounded-full bg-navy px-2.5 py-1 text-[11px] font-bold tracking-wide text-mint">
                <span className="size-1.5 rounded-full bg-mint" aria-hidden="true" />
                SIMULATED
              </span>
            )
          }
        >
          {!ready && <Gate data={data} onChanged={refresh} />}
        </PortfolioHero>
      </div>

      {ready && <Summary portfolio={(data.state as Extract<BookState, { status: "ready" }>).portfolio} summary={data.summary} book={data.book} hidden={hidden} />}
      {real && <QuickActions />}
      {sheet}
      {ready && <Holdings data={data} holdings={(data.state as Extract<BookState, { status: "ready" }>).portfolio.holdings} hidden={hidden} />}

      <p className="mt-5 flex gap-2 rounded-[14px] bg-surface-mint px-3.5 py-3 text-[12.5px] leading-snug font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        Tokenized products: your rights depend on the issuer&apos;s terms. Always check them.
      </p>

      <Watchlist items={data.watchlist} sparklines={data.sparklines} onChanged={refresh} />
      <Insights insights={data.insights} />
    </>
  );
}

function Header({ data }: { data?: HomeData }) {
  return (
    <header className="flex items-center gap-3">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-navy text-[16px] font-bold text-mint ring-2 ring-mint-100" aria-hidden="true">
        {data ? initials(data.user.fullName, data.user.email) : ""}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-ink-muted">{data ? greeting() : " "}</p>
        <h1 className="truncate text-[19px] font-extrabold text-navy">{data ? data.user.fullName || data.user.email : " "}</h1>
      </div>
      <Link href="/profile/help" aria-label="Help and support" className="grid size-11 place-items-center rounded-full border border-line text-navy">
        <HeadsetIcon className="size-5" />
      </Link>
      <Link href="/notifications" aria-label="Notifications" className="relative grid size-11 place-items-center rounded-full border border-line text-navy">
        <BellIcon className="size-5" />
        {!!data?.unread && <span className="absolute top-2.5 right-3 size-2 rounded-full bg-mint ring-2 ring-white" aria-hidden="true" />}
      </Link>
    </header>
  );
}

/** Shown inside the portfolio card while the mode isn't usable yet. */
function Gate({ data, onChanged }: { data: HomeData; onChanged: () => void }) {
  const real = data.book === "real";
  const state = data.state;
  if (state.status === "not_started") return <StartPractice onChanged={onChanged} />;
  if (data.documents.length > 0) return <Consent data={data} onChanged={onChanged} />;
  if (state.status !== "blocked") return null;
  return (
    <div className="mt-3">
      <p className="text-[17px] font-extrabold">{real ? "Real money isn't available yet" : "Practice isn't available yet"}</p>
      <ul className={clsx("mt-2 space-y-1.5 text-[13px] font-medium", real ? "text-white/80" : "text-ink-muted")}>
        {state.blockers.map((b) => (
          <li key={b.code}>{blockerCopy(b.code, b.message)}</li>
        ))}
      </ul>
    </div>
  );
}

function blockerCopy(code: string, fallback: string) {
  const copy: Record<string, string> = {
    kyc_required: "Verify your identity to invest real money. Identity checks are coming soon in the app.",
    kyc_in_review: "Your identity check is in review.",
    kyc_rejected: "Your identity check wasn't approved. Contact support.",
    kyc_expired: "Your identity check has expired. Please verify again.",
    country_required: "Choose your country of residence in personalisation.",
    country_not_supported: "Real money isn't available in your country yet.",
    real_money_disabled: "Real money investing isn't open yet.",
    learning_required: "Finish the required lessons first.",
    email_not_verified: "Verify your email address first.",
    account_restricted: "Your account is restricted. Contact support.",
    consent_required: "Accept the latest legal documents.",
  };
  return copy[code] ?? fallback;
}

function Consent({ data, onChanged }: { data: HomeData; onChanged: () => void }) {
  const [key] = useState(randomId);
  const accept = useMutation({
    mutationFn: () => apiPost("/api/compliance/consents", { book: data.book }, key),
    onSuccess: onChanged,
  });
  const real = data.book === "real";
  return (
    <div className="mt-3">
      <p className="text-[17px] font-extrabold">Accept the terms to continue</p>
      <p className={clsx("mt-1 text-[13px] font-medium", real ? "text-white/80" : "text-ink-muted")}>Please read and accept these documents:</p>
      <ul className="mt-2 space-y-1.5">
        {data.documents.map((d) => (
          <li key={d.type} className="text-[13.5px] font-semibold">
            {d.url ? (
              <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {DOC_LABELS[d.type] ?? d.type}
              </a>
            ) : (
              (DOC_LABELS[d.type] ?? d.type)
            )}
          </li>
        ))}
      </ul>
      {accept.isError && (
        <p role="alert" className="mt-2 text-[12.5px] font-medium text-danger">
          {accept.error.message}
        </p>
      )}
      <Button variant={real ? "mint" : "primary"} className="mt-4" loading={accept.isPending} loadingText="Saving…" onClick={() => accept.mutate()}>
        I agree
      </Button>
    </div>
  );
}

function StartPractice({ onChanged }: { onChanged: () => void }) {
  const [key] = useState(randomId);
  const start = useMutation({
    mutationFn: () => apiPost("/api/practice/start", {}, key),
    onSuccess: onChanged,
  });
  return (
    <div className="mt-3">
      <p className="text-[20px] font-extrabold">Practice with virtual credits</p>
      <p className="mt-1 text-[13px] font-medium text-ink-muted">Learn how investing works without risking real money.</p>
      {start.isError && (
        <p role="alert" className="mt-2 text-[12.5px] font-medium text-danger">
          {start.error.message}
        </p>
      )}
      <Button className="mt-4" loading={start.isPending} loadingText="Starting…" onClick={() => start.mutate()}>
        Start practising
      </Button>
    </div>
  );
}

function Summary({ portfolio, summary, book, hidden }: { portfolio: Portfolio; summary: SummaryData | null; book: Book; hidden: boolean }) {
  // Prefer the backend summary (display currency); fall back to portfolio totals in USD.
  const t = portfolio.totals;
  const cur = book === "practice" ? "CREDITS" : (summary?.currency ?? "USD");
  const v = summary ?? { totalInvested: t.costBasis, currentValue: t.holdingsValue, unrealized: t.unrealized, unrealizedPercent: t.costBasis > 0 ? (t.unrealized / t.costBasis) * 100 : null, realized: t.realized };
  const mask = (x: string) => (hidden ? "••••" : x);
  return (
    <section aria-label="Summary" className="mt-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
      <div className="grid grid-cols-2 divide-x divide-line">
        <div className="pr-3">
          <p className="text-[12.5px] font-medium text-ink-muted">Total invested</p>
          <p className="mt-0.5 text-[20px] font-extrabold text-navy">{mask(moneyIn(v.totalInvested, cur))}</p>
          <p className="mt-2 inline-block rounded-md bg-mint-50 px-2 py-1 text-[11px] font-semibold text-navy">
            Unrealized gain{" "}
            <span className={v.unrealized < 0 ? "text-danger" : "text-success"}>
              {mask(signedMoneyIn(v.unrealized, cur))}
              {v.unrealizedPercent !== null && !hidden && ` (${signedPercent(v.unrealizedPercent)})`}
            </span>
          </p>
        </div>
        <div className="pl-3">
          <p className="text-[12.5px] font-medium text-ink-muted">Current value</p>
          <p className="mt-0.5 text-[20px] font-extrabold text-navy">{mask(moneyIn(v.currentValue, cur))}</p>
          <p className="mt-2 inline-block rounded-md bg-mint-50 px-2 py-1 text-[11px] font-semibold text-navy">
            Realized gain <span className={v.realized < 0 ? "text-danger" : "text-success"}>{mask(signedMoneyIn(v.realized, cur))}</span>
          </p>
        </div>
      </div>
      <p className="mt-3 rounded-md bg-surface-mint px-2.5 py-2 text-[11.5px] font-medium text-ink-muted">
        <span className="text-success">Unrealized:</span> on holdings you still own. <span className="text-success">Realized:</span> locked in by selling. Deposits aren&apos;t counted as returns.
      </p>
    </section>
  );
}

export function HoldingRow({ h, book, hidden, points, detail }: { h: Holding; book: Book; hidden: boolean; points?: number[]; detail?: string }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <AssetLogo logo={h.logo} symbol={h.symbol} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-navy">{h.name}</p>
        <p className="truncate text-[12.5px] font-medium text-ink-muted">
          {detail ?? `${h.quantity} ${h.quantity === 1 ? "unit" : "units"} · ${h.symbol}`}
        </p>
      </div>
      <Sparkline points={points} className="h-6 w-12 shrink-0" />
      <div className="shrink-0 text-right">
        <p className="text-[14.5px] font-bold text-navy">{h.marketValue === null ? "No price" : hidden ? "••••" : money(h.marketValue, book)}</p>
        {h.unrealizedProfitPercent !== null && (
          <p className={clsx("text-[12.5px] font-semibold", h.unrealizedProfitPercent < 0 ? "text-danger" : "text-success")}>{signedPercent(h.unrealizedProfitPercent)}</p>
        )}
      </div>
    </li>
  );
}

function Holdings({ data, holdings, hidden }: { data: HomeData; holdings: Holding[]; hidden: boolean }) {
  return (
    <section aria-labelledby="holdings-h" className="mt-6">
      <div id="holdings-h">
        <SectionHead title="Your Holdings" href="/portfolio" tone="teal" />
      </div>
      {holdings.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">
          You don&apos;t own anything yet. Your investments will show up here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
          {holdings.slice(0, 3).map((h) => (
            <HoldingRow key={h.instrumentId} h={h} book={data.book} hidden={hidden} points={data.sparklines[h.instrumentId]} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Watchlist({ items, sparklines, onChanged }: { items: WatchItem[]; sparklines: Record<string, number[]>; onChanged: () => void }) {
  const remove = useMutation({
    mutationFn: (id: string) => apiPost("/api/watchlist", { instrumentId: id, watched: false }),
    onSuccess: onChanged,
  });
  return (
    <section aria-labelledby="watch-h" className="mt-6">
      <div id="watch-h">
        <SectionHead title="Your Watchlist" href="/watchlist" linkLabel="View All" tone="teal" />
      </div>
      {items.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">
          Nothing on your watchlist yet. Save stocks from Explore to follow them here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
          {items.map((w) => (
            <li key={w.instrumentId} className="flex items-center gap-3 py-3">
              <AssetLogo logo={w.logo} symbol={w.symbol} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-navy">{w.name}</p>
                <p className="truncate text-[12.5px] font-medium text-ink-muted">
                  {w.symbol}
                  {w.kind ? ` · ${w.kind === "etf" ? "ETF" : "Stock"}` : ""}
                </p>
              </div>
              <Sparkline points={sparklines[w.instrumentId]} className="h-6 w-12 shrink-0" />
              <div className="shrink-0 text-right">
                <p className="text-[14.5px] font-bold text-navy">{w.price === null ? "No price" : price(w.price, w.currency)}</p>
                {w.changePercent != null && (
                  <p className={clsx("text-[12.5px] font-semibold", w.changePercent < 0 ? "text-danger" : "text-success")}>{signedPercent(w.changePercent)}</p>
                )}
              </div>
              <button
                onClick={() => remove.mutate(w.instrumentId)}
                disabled={remove.isPending && remove.variables === w.instrumentId}
                aria-label={`Remove ${w.name} from watchlist`}
                className="-mr-2 grid size-9 shrink-0 place-items-center rounded-full text-success disabled:opacity-50"
              >
                <BookmarkIcon filled className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {remove.isError && (
        <p role="alert" className="mt-2 text-[12.5px] font-medium text-danger">
          {remove.error.message}
        </p>
      )}
    </section>
  );
}

function Insights({ insights }: { insights: HomeData["insights"] }) {
  if (insights.items.length === 0) return null;
  return (
    <section aria-labelledby="insights-h" className="mt-7">
      <div id="insights-h">
        <SectionHead title="Market Insights" extra={insights.sample ? <SampleTag /> : undefined} tone="teal" />
      </div>
      <p className="mt-0.5 text-[13px] font-medium text-ink-muted">{insights.disclaimer ?? "Facts first. Interpretation is always labelled."}</p>
      <ul className="mt-3 space-y-3">
        {insights.items.map((i) => (
          <li key={i.id} className="rounded-[var(--radius-card)] border border-line bg-white p-4">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-navy px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white">{i.tag}</span>
              <span className="rounded-full border border-line px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-ink-muted">{i.kind}</span>
              <span className="ml-auto text-[12px] font-medium text-ink-subtle">{ago(i.publishedAt)}</span>
            </div>
            <div className="mt-2.5 flex gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-snug font-extrabold text-navy">{i.title}</p>
                <p className="mt-1 text-[12.5px] leading-snug font-medium text-ink-muted">{i.summary}</p>
              </div>
              <InsightThumb image={i.image} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] font-semibold">
              {i.symbol && <span className="rounded-full bg-surface px-2.5 py-1 text-navy">{i.symbol}</span>}
              {i.move != null && (
                <span className={i.move < 0 ? "text-danger" : "text-success"}>
                  {i.move < 0 ? "▼" : "▲"} {Math.abs(i.move).toFixed(2)}%
                </span>
              )}
              {i.link ? (
                <a href={i.link} target="_blank" rel="noopener noreferrer" className="ml-auto text-ink-muted underline underline-offset-2">
                  {i.source}
                </a>
              ) : (
                <span className="ml-auto text-ink-subtle">{i.source}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEP_COPY: Record<string, { title: string; note: string; href?: string; cta?: string }> = {
  create_account: { title: "Create your account", note: "Done" },
  verify_identity: { title: "Verify your identity", note: "Takes about 2 minutes", href: "/profile/verification", cta: "Start" },
  add_money: { title: "Add money", note: "Fund your account to start investing", href: "/funding/deposit" },
  first_investment: { title: "Make your first investment", note: "Stocks, ETFs and T-bills", href: "/explore" },
};

/** Figma "new screen": a real-money account that isn't funded or verified yet. */
function FreshHome({ data, controls, onPractice }: { data: HomeData; controls: React.ReactNode; onPractice: () => void }) {
  const c = data.checklist!;
  const cur = data.currency;
  return (
    <>
      <section aria-label="Your portfolio" className="relative mt-4 overflow-hidden rounded-[24px] bg-[linear-gradient(160deg,#113a68_0%,#03193d_60%)] p-5 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-semibold text-mint">Your Portfolio</p>
          {controls}
        </div>
        <p className="mt-1 text-[38px] leading-tight font-extrabold tracking-tight">{moneyIn(data.summary?.balance ?? 0, cur)}</p>
        <p className="text-[13.5px] font-medium text-white/70">{data.state.status === "ready" ? "Your account is ready" : "Finish setting up to start investing"}</p>
        <div className="mt-5 flex items-center gap-2" aria-hidden="true">
          <span className="h-px flex-1 border-t-2 border-dashed border-white/25" />
          <span className="size-3 rounded-full border-2 border-mint" />
        </div>
        <div className="mt-5 grid grid-cols-[1.4fr_1fr] gap-3">
          <Link href="/funding/deposit" className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-mint text-[15px] font-bold text-navy">
            <PlusIcon className="size-5" /> Add money
          </Link>
          <button onClick={onPractice} className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-white/30 text-[15px] font-bold text-white">
            <RocketIcon className="size-5" /> Practice
          </button>
        </div>
      </section>

      <QuickActions />

      <section aria-labelledby="setup-h" className="mt-6">
        <div className="flex items-center justify-between">
          <h2 id="setup-h" className="text-[17px] font-extrabold text-teal">
            Finish setting up
          </h2>
          <p className="text-[14px] font-bold text-teal">
            {c.completed} of {c.total}
          </p>
        </div>
        <div className="mt-3 rounded-[var(--radius-card)] border border-line bg-white p-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.completed} aria-label="Setup progress">
            <div className="h-full rounded-full bg-mint" style={{ width: `${(c.completed / Math.max(1, c.total)) * 100}%` }} />
          </div>
          <ul className="mt-2 divide-y divide-line">
            {c.steps.map((st) => {
              const copy = STEP_COPY[st.id] ?? { title: st.id, note: "" };
              const done = st.status === "done";
              const locked = st.status === "locked";
              const body = (
                <>
                  <span className={clsx("grid size-9 shrink-0 place-items-center rounded-full", done ? "bg-mint text-navy" : "bg-surface text-navy")} aria-hidden="true">
                    {done ? <CheckSmallIcon className="size-5" /> : <ChevronRightIcon className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={clsx("block text-[15px] font-bold", done ? "text-ink-subtle" : "text-navy")}>{copy.title}</span>
                    <span className="block text-[12.5px] font-medium text-ink-muted">{done ? "Done" : locked ? "Unlocks after you verify your identity" : st.minutes ? `Takes about ${st.minutes} minutes` : copy.note}</span>
                  </span>
                  {!done && !locked && copy.cta ? (
                    <span className="rounded-full bg-navy px-4 py-1.5 text-[13px] font-bold text-white">{copy.cta}</span>
                  ) : !done && !locked ? (
                    <ChevronRightIcon className="size-5 text-ink-subtle" />
                  ) : null}
                </>
              );
              return (
                <li key={st.id}>
                  {!done && !locked && copy.href ? (
                    <Link href={copy.href} className="flex items-center gap-3 py-3">
                      {body}
                    </Link>
                  ) : (
                    <div className={clsx("flex items-center gap-3 py-3", locked && "opacity-60")}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {data.popular.length > 0 && (
        <section aria-labelledby="popular-h" className="mt-6">
          <div id="popular-h">
            <SectionHead title="Popular" href="/explore" linkLabel="View All" tone="teal" />
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2.5">
            {data.popular.map((p) => (
              <li key={p.instrumentId} className="rounded-[16px] border border-line bg-white p-3">
                <AssetLogo logo={p.logo} symbol={p.symbol} className="size-10" />
                <p className="mt-3 text-[15px] font-extrabold text-navy">{p.symbol}</p>
                <p className="text-[12.5px] font-medium text-ink-muted">{p.price === null ? "No price" : price(p.price, p.currency)}</p>
                {p.changePercent != null && (
                  <span className={clsx("mt-2 inline-block rounded-md px-2 py-0.5 text-[11.5px] font-bold", p.changePercent < 0 ? "bg-danger-50 text-danger" : "bg-mint-50 text-success")}>
                    {signedPercent(p.changePercent)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-h" className="mt-6">
        <h2 id="recent-h" className="text-[17px] font-extrabold text-teal">
          Recent activity
        </h2>
        {data.recent.length === 0 ? (
          <div className="mt-3 flex flex-col items-center rounded-[var(--radius-card)] border border-line bg-white px-6 py-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-surface-mint text-navy" aria-hidden="true">
              <DocIcon className="size-6" />
            </span>
            <p className="mt-3 text-[15.5px] font-extrabold text-navy">No activity yet</p>
            <p className="mt-1 text-[13px] font-medium text-ink-muted">Your deposits and trades will show up here.</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
            {data.recent.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold text-navy">{a.title}</span>
                  <span className="block text-[12.5px] font-medium text-ink-muted">{a.detail}</span>
                </span>
                {a.amount !== null && <span className="text-[14px] font-bold text-navy">{signedMoneyIn(a.amount, "USD")}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <button onClick={onPractice} className="mt-6 flex w-full items-center gap-3 rounded-[18px] border border-mint-100 bg-mint-50 p-4 text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-teal text-white" aria-hidden="true">
          <RocketIcon className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-extrabold text-navy">Want to try first?</span>
          <span className="block text-[13px] font-medium text-ink-muted">Practice with virtual money. No risk.</span>
        </span>
        <ChevronRightIcon className="size-5 text-navy" />
      </button>
    </>
  );
}

/** Figma "Main Home - refresh": first load. */
function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="mt-4">
      <p className="flex items-center justify-center gap-2 text-[13.5px] font-medium text-ink-muted">
        <span className="size-4 animate-spin rounded-full border-2 border-mint-100 border-t-teal" aria-hidden="true" />
        Refreshing prices…
      </p>
      <div className="mt-4 rounded-[24px] bg-surface p-5">
        <div className="h-3.5 w-1/2 rounded-full bg-white" />
        <div className="mt-4 h-8 w-3/5 rounded-[10px] bg-white" />
        <div className="mt-4 h-3.5 w-2/5 rounded-full bg-white" />
        <div className="mt-4 h-24 rounded-[14px] bg-white" />
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-[16px] bg-surface" />
        ))}
      </div>
      <div className="mt-6 h-5 w-2/5 rounded-full bg-surface" />
      <div className="mt-3 space-y-4 rounded-[var(--radius-card)] border border-line p-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-surface" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-3/5 rounded-full bg-surface" />
              <div className="h-3 w-2/5 rounded-full bg-surface" />
            </div>
            <div className="h-3 w-16 rounded-full bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Figma "Loading": logo over the dimmed screen while a refresh runs. */
function RefreshOverlay() {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 mx-auto grid place-items-center bg-white/35 md:max-w-[430px]" role="status" aria-label="Refreshing">
      <span className="grid size-[124px] animate-pulse place-items-center rounded-full bg-navy shadow-[0_0_0_8px_rgba(255,255,255,0.9),0_12px_40px_rgba(3,25,61,0.25)]">
        <LogoMark className="size-16" />
      </span>
    </div>
  );
}

/** Figma "error": refresh failed, showing the last saved values. */
function StaleBanner({ savedAt, onRetry, retrying }: { savedAt: number; onRetry: () => void; retrying: boolean }) {
  const time = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <div role="alert" className="mt-4 rounded-[18px] bg-danger-50 p-4">
      <div className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white text-danger" aria-hidden="true">
          !
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold text-danger">We couldn&apos;t refresh your data</p>
          <p className="mt-0.5 text-[13px] font-medium text-navy">
            Showing your last saved values{time ? ` from ${time}` : ""}. Prices and balances may be out of date.
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button onClick={onRetry} disabled={retrying} className="h-9 rounded-full bg-navy px-5 text-[13.5px] font-bold text-white disabled:opacity-60">
              {retrying ? "Trying…" : "Try again"}
            </button>
            {time && <span className="text-[12px] font-semibold text-danger">Last saved {time}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

const QUICK = [
  { href: "/funding/deposit", label: "Deposit", Icon: ArrowInIcon },
  { href: "/gift", label: "Gift", Icon: GiftSmallIcon },
  { href: "/funding/withdraw", label: "Withdraw", Icon: WalletIcon },
  { href: "/funding/credit", label: "Credit", Icon: ChartBarsIcon },
];

/** Real money only, as in Figma. Withdraw opens the Figma "Withdraw" sheet (crypto or bank). */
function QuickActions() {
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const router = useRouter();
  const [choice, setChoice] = useState<"/funding/withdraw/crypto" | "/funding/withdraw">("/funding/withdraw/crypto");
  const item = "flex w-full flex-col items-center gap-1.5 text-[13px] font-semibold text-navy";
  return (
    <section aria-labelledby="quick-h" className="mt-6">
      <div id="quick-h">
        <SectionHead title="Quick Actions" tone="teal" />
      </div>
      <ul className="mt-3 grid grid-cols-4 rounded-[var(--radius-card)] border border-line bg-white py-3">
        {QUICK.map(({ href, label, Icon }) => (
          <li key={label}>
            {href === "/funding/withdraw" ? (
              <button onClick={() => setWithdrawOpen(true)} className={item} aria-haspopup="dialog">
                <span className="grid size-11 place-items-center rounded-full bg-surface" aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                {label}
              </button>
            ) : (
              <Link href={href} className={item}>
                <span className="grid size-11 place-items-center rounded-full bg-surface" aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                {label}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <Sheet open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Withdraw">
        <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Withdraw method">
          {(
            [
              { href: "/funding/withdraw/crypto", label: "Withdraw Crypto", Icon: WalletIcon },
              { href: "/funding/withdraw", label: "Via Bank Transfer", Icon: DollarIcon },
            ] as const
          ).map((o) => (
            <div key={o.href}>
              <button
                role="radio"
                aria-checked={choice === o.href}
                onClick={() => setChoice(o.href)}
                className={clsx("flex w-full items-center gap-3 rounded-[16px] border p-3.5 text-left", choice === o.href ? "border-mint-600 bg-mint-50" : "border-line bg-white")}
              >
                <span className="grid size-10 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
                  <o.Icon className="size-5" />
                </span>
                <span className="flex-1 text-[15px] font-bold text-navy">{o.label}</span>
                <ChevronRightIcon className="size-5 text-ink-subtle" />
              </button>
            </div>
          ))}
        </div>
        <button onClick={() => router.push(choice)} className="mt-5 h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
          Continue
        </button>
      </Sheet>
    </section>
  );
}

/** Image slot from Figma. Insights are sample data without images yet, so a neutral tile is shown. */
function InsightThumb({ image }: { image?: string | null }) {
  return (
    <span className="grid size-[88px] shrink-0 place-items-center overflow-hidden rounded-[12px] bg-surface text-ink-subtle" aria-hidden="true">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote https image from the insights feed
        <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <NewsIcon className="size-7" />
      )}
    </span>
  );
}
