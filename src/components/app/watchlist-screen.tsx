"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import type { HomeData } from "@/lib/home-types";
import { BookmarkIcon } from "./nav-icons";
import { Sparkline } from "./sparkline";
import { AssetLogo, ScreenHeader } from "./ui";
import { price, signedPercent } from "./format";
import { useBook } from "./use-book";

/** Watchlist (View All), from Figma. Edit mode turns the bookmarks into remove buttons. */
export function WatchlistScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [book] = useBook();
  const [editing, setEditing] = useState(false);
  // Same query as Home, so the list is shared and stays in sync.
  const q = useQuery({
    queryKey: ["home", book],
    queryFn: () => apiGet<HomeData>(`/api/home${book ? `?book=${book}` : ""}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const remove = useMutation({
    mutationFn: (id: string) => apiPost("/api/watchlist", { instrumentId: id, watched: false }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["explore"] });
    },
  });

  const items = q.data?.watchlist ?? [];
  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader
        title="Your Watchlist"
        right={
          items.length > 0 && (
            <button onClick={() => setEditing((e) => !e)} className="text-[14px] font-bold text-success" aria-pressed={editing}>
              {editing ? "Done" : "Edit"}
            </button>
          )
        }
      />
      {q.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-4 h-64 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : q.isError && !q.data ? (
        <p role="alert" className="mt-4 text-[14px] font-semibold text-danger">
          {q.error.message}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-4 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">Nothing on your watchlist yet. Save stocks from Explore to follow them here.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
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
              <Sparkline points={q.data!.sparklines[w.instrumentId]} className="h-6 w-12 shrink-0" />
              <div className="shrink-0 text-right">
                <p className="text-[14.5px] font-bold text-navy">{w.price === null ? "No price" : price(w.price, w.currency)}</p>
                {w.changePercent != null && <p className={clsx("text-[12.5px] font-semibold", w.changePercent < 0 ? "text-danger" : "text-success")}>{signedPercent(w.changePercent)}</p>}
              </div>
              <button
                onClick={() => remove.mutate(w.instrumentId)}
                disabled={!editing || (remove.isPending && remove.variables === w.instrumentId)}
                aria-label={editing ? `Remove ${w.name} from watchlist` : `${w.name} is on your watchlist`}
                className={clsx("-mr-2 grid size-9 shrink-0 place-items-center rounded-full", editing ? "text-danger" : "text-success disabled:opacity-100")}
              >
                {editing ? <span className="text-[18px] font-bold" aria-hidden="true">−</span> : <BookmarkIcon filled className="size-5" />}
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
      <Link href="/explore" className="mt-6 grid h-[54px] place-items-center rounded-[16px] border border-line text-[15.5px] font-bold text-navy">
        Explore Investments
      </Link>
    </main>
  );
}
