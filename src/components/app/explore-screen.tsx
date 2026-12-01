"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import type { ExploreItem } from "@/lib/home-types";
import { BookmarkIcon, SearchIcon } from "./nav-icons";
import { Sparkline } from "./sparkline";
import { AssetLogo, PillTabs, ScreenHeader } from "./ui";
import { price, signedPercent } from "./format";

type Filter = "featured" | "popular" | "etf" | "stock" | "t-bills" | "crypto" | "pre-ipo" | "bonds" | "mutual-funds" | "real-estate";
type Result = { unsupported: boolean; items: ExploreItem[]; sparklines?: Record<string, number[]> };

/** Explore, from Figma: catalog search with filters, prices and watchlist toggle. */
export function ExploreScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("featured");
  const search = useDeferredValue(text.trim());

  const q = useQuery({
    queryKey: ["explore", search, filter],
    queryFn: () => apiGet<Result>(`/api/explore?${new URLSearchParams({ q: search, filter })}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
    placeholderData: (prev) => prev,
  });
  const signedOut = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const toggle = useMutation({
    mutationFn: (v: { id: string; watched: boolean }) => apiPost("/api/watchlist", { instrumentId: v.id, watched: v.watched }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["explore"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    },
  });

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader title="Explore" />
      <label className="mt-4 flex h-[52px] items-center gap-2.5 rounded-[14px] border border-line bg-white px-4 focus-within:border-mint-600">
        <SearchIcon className="size-5 text-ink-subtle" />
        <span className="sr-only">Search stocks and ETFs</span>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={64}
          placeholder="Search stocks and ETFs"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-medium text-navy outline-none placeholder:text-ink-subtle"
        />
      </label>
      <PillTabs
        className="mt-3 -mr-5 pr-5"
        label="Filter"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "featured", label: "Featured" },
          { value: "popular", label: "Popular" },
          { value: "etf", label: "ETFs" },
          { value: "stock", label: "Stocks" },
          { value: "t-bills", label: "T-bills" },
          { value: "crypto", label: "Crypto" },
          { value: "pre-ipo", label: "Pre-IPO" },
          { value: "bonds", label: "Bonds" },
          { value: "mutual-funds", label: "Mutual Funds" },
          { value: "real-estate", label: "Real Estate" },
        ]}
      />

      <p className="mt-5 text-[12px] font-bold tracking-wide text-ink-subtle">RESULTS</p>
      {q.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-2 h-60 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : q.isError ? (
        <p role="alert" className="mt-2 text-[14px] font-semibold text-danger">
          {q.error.message}
        </p>
      ) : q.data!.unsupported ? (
        <p className="mt-2 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">Coming soon. AskVest currently lists stocks and ETFs.</p>
      ) : q.data!.items.length === 0 ? (
        <p className="mt-2 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">{search ? `No results for "${search}".` : "No instruments available yet."}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4" aria-busy={q.isFetching}>
          {q.data!.items.map((i) => (
            <li key={i.instrumentId} className="flex items-center gap-3 py-3">
              <AssetLogo logo={i.logo} symbol={i.symbol} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-navy">{i.name}</p>
                <p className="truncate text-[12.5px] font-medium text-ink-muted">
                  {i.symbol} · {i.kind === "etf" ? "ETF" : "Stock"}
                </p>
              </div>
              <Sparkline points={q.data!.sparklines?.[i.instrumentId]} className="h-6 w-12 shrink-0" />
              <div className="shrink-0 text-right">
                <p className="text-[14.5px] font-bold text-navy">{i.price === null ? "No price" : price(i.price, i.currency)}</p>
                {i.changePercent != null && <p className={clsx("text-[12.5px] font-semibold", i.changePercent < 0 ? "text-danger" : "text-success")}>{signedPercent(i.changePercent)}</p>}
              </div>
              <button
                onClick={() => toggle.mutate({ id: i.instrumentId, watched: !i.watched })}
                disabled={toggle.isPending && toggle.variables?.id === i.instrumentId}
                aria-pressed={i.watched}
                aria-label={i.watched ? `Remove ${i.name} from watchlist` : `Add ${i.name} to watchlist`}
                className={clsx("-mr-2 grid size-9 shrink-0 place-items-center rounded-full disabled:opacity-50", i.watched ? "text-success" : "text-ink-subtle")}
              >
                <BookmarkIcon filled={i.watched} className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {toggle.isError && (
        <p role="alert" className="mt-2 text-[12.5px] font-medium text-danger">
          {toggle.error.message}
        </p>
      )}
    </main>
  );
}
