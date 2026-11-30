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
import type { Book, BookState, HomeData, Holding, Insight, Portfolio, WatchItem } from "@/lib/home-types";
import { ArrowInIcon, BellIcon, BookmarkIcon, CapIcon, ChartBarsIcon, GiftSmallIcon, HeadsetIcon, NewsIcon, RefreshIcon, WalletIcon } from "./nav-icons";
import { Sparkline } from "./sparkline";
import { AssetLogo, CurrencySheet, PortfolioHero, SampleTag, SectionHead } from "./ui";
import { DOC_LABELS, greeting, initials, money, price, signedMoney, signedPercent } from "./format";
import { useBook } from "./use-book";

/** 01 · Main Home (Real money / Practice mode), from Figma. */
export function HomeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [book, setBook] = useBook();
  const [hidden, setHidden] = useState(false);

  const home = useQuery({
    queryKey: ["home", book],
    queryFn: () => apiGet<HomeData>(`/api/home${book ? `?book=${book}` : ""}`),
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
            <Body data={data} hidden={hidden} setHidden={setHidden} refresh={refresh} onReload={() => home.refetch()} reloading={home.isFetching} />
          </div>
          {home.isFetching && !home.isError && <RefreshOverlay />}
        </>
      )}
    </main>
  );
}

function Body({ data, hidden, setHidden, refresh, onReload, reloading }: { data: HomeData; hidden: boolean; setHidden: (f: (h: boolean) => boolean) => void; refresh: () => void; onReload: () => void; reloading: boolean }) {
  const real = data.book === "real";
  const ready = data.state.status === "ready";
  const [currencyOpen, setCurrencyOpen] = useState(false);
  return (
    <>
      <div className="mt-4">
        <PortfolioHero
          book={data.book}
          title={real ? "Your Portfolio" : "Practice Portfolio"}
          value={ready ? (data.state as Extract<BookState, { status: "ready" }>).portfolio.totals.totalValue : null}
          today={data.today}
          chart={ready ? data.chart : undefined}
          hidden={hidden}
          onToggleHidden={() => setHidden((h) => !h)}
          action={
            real ? (
              ready && (
                <span className="flex items-center gap-2">
                  <button onClick={onReload} disabled={reloading} aria-label="Refresh prices" className="grid size-8 place-items-center rounded-full border border-white/25 text-white disabled:opacity-60">
                    <RefreshIcon className={clsx("size-4", reloading && "animate-spin")} />
                  </button>
                  <button onClick={() => setCurrencyOpen(true)} aria-label="Display currency: US Dollar" className="flex h-8 items-center gap-1 rounded-full border border-white/25 px-3 text-[12.5px] font-bold text-white">
                    USD <span aria-hidden="true">▾</span>
                  </button>
                </span>
              )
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

      {ready && <Summary portfolio={(data.state as Extract<BookState, { status: "ready" }>).portfolio} book={data.book} hidden={hidden} />}
      {real && <QuickActions />}
      <CurrencySheet open={currencyOpen} onClose={() => setCurrencyOpen(false)} />
      {ready && <Holdings data={data} holdings={(data.state as Extract<BookState, { status: "ready" }>).portfolio.holdings} hidden={hidden} />}

      <p className="mt-5 flex gap-2 rounded-[14px] bg-surface-mint px-3.5 py-3 text-[12.5px] leading-snug font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        Tokenized products: your rights depend on the issuer&apos;s terms. Always check them.
      </p>

      <Watchlist items={data.watchlist} sparklines={data.sparklines} onChanged={refresh} />
      <Insights items={data.insights.items} />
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
        {data?.hasUnread && <span className="absolute top-2.5 right-3 size-2 rounded-full bg-mint ring-2 ring-white" aria-hidden="true" />}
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

function Summary({ portfolio, book, hidden }: { portfolio: Portfolio; book: Book; hidden: boolean }) {
  const { totals } = portfolio;
  const pct = totals.costBasis > 0 ? (totals.unrealized / totals.costBasis) * 100 : null;
  const mask = (s: string) => (hidden ? "••••" : s);
  return (
    <section aria-label="Summary" className="mt-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
      <div className="grid grid-cols-2 divide-x divide-line">
        <div className="pr-3">
          <p className="text-[12.5px] font-medium text-ink-muted">Total invested</p>
          <p className="mt-0.5 text-[20px] font-extrabold text-navy">{mask(money(totals.costBasis, book))}</p>
          <p className="mt-2 inline-block rounded-md bg-mint-50 px-2 py-1 text-[11px] font-semibold text-navy">
            Unrealized gain{" "}
            <span className={totals.unrealized < 0 ? "text-danger" : "text-success"}>
              {mask(signedMoney(totals.unrealized, book))}
              {pct !== null && !hidden && ` (${signedPercent(pct)})`}
            </span>
          </p>
        </div>
        <div className="pl-3">
          <p className="text-[12.5px] font-medium text-ink-muted">Current value</p>
          <p className="mt-0.5 text-[20px] font-extrabold text-navy">{mask(money(totals.holdingsValue, book))}</p>
          <p className="mt-2 inline-block rounded-md bg-mint-50 px-2 py-1 text-[11px] font-semibold text-navy">
            Realized gain <span className={totals.realized < 0 ? "text-danger" : "text-success"}>{mask(signedMoney(totals.realized, book))}</span>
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

function Insights({ items }: { items: Insight[] }) {
  return (
    <section aria-labelledby="insights-h" className="mt-7">
      <div id="insights-h">
        <SectionHead title="Market Insights" extra={<SampleTag />} tone="teal" />
      </div>
      <p className="mt-0.5 text-[13px] font-medium text-ink-muted">Facts first. Interpretation is always labelled.</p>
      <ul className="mt-3 space-y-3">
        {items.map((i) => (
          <li key={i.id} className="rounded-[var(--radius-card)] border border-line bg-white p-4">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-navy px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white">{i.tag}</span>
              <span className="rounded-full border border-line px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-ink-muted">{i.kind}</span>
              <span className="ml-auto text-[12px] font-medium text-ink-subtle">{i.ago}</span>
            </div>
            <div className="mt-2.5 flex gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-snug font-extrabold text-navy">{i.title}</p>
                <p className="mt-1 text-[12.5px] leading-snug font-medium text-ink-muted">{i.summary}</p>
              </div>
              <InsightThumb image={i.image} />
            </div>
            {i.symbol && i.move !== undefined && (
              <p className="mt-2.5 flex items-center gap-2 text-[12.5px] font-bold">
                <span className="rounded-full bg-surface px-2.5 py-1 text-navy">{i.symbol}</span>
                <span className={i.move < 0 ? "text-danger" : "text-success"}>
                  {i.move < 0 ? "▼" : "▲"} {Math.abs(i.move).toFixed(2)}%
                </span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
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

/** Real money only, as in Figma. */
function QuickActions() {
  return (
    <section aria-labelledby="quick-h" className="mt-6">
      <div id="quick-h">
        <SectionHead title="Quick Actions" tone="teal" />
      </div>
      <ul className="mt-3 grid grid-cols-4 rounded-[var(--radius-card)] border border-line bg-white py-3">
        {QUICK.map(({ href, label, Icon }) => (
          <li key={label}>
            <Link href={href} className="flex flex-col items-center gap-1.5 text-[13px] font-semibold text-navy">
              <span className="grid size-11 place-items-center rounded-full bg-surface" aria-hidden="true">
                <Icon className="size-5" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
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
