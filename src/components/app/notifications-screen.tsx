"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import type { Notification } from "@/lib/home-types";
import { ArrowInIcon, BellIcon, GiftSmallIcon, LockSmallIcon, NewsIcon, TrendUpIcon } from "./nav-icons";
import { PillTabs, SampleTag, ScreenHeader } from "./ui";
import { ago } from "./format";

type Filter = "all" | "alerts" | "updates";
const ICONS: Record<string, (p: { className?: string }) => React.ReactNode> = {
  security: LockSmallIcon,
  funding: ArrowInIcon,
  trading: TrendUpIcon,
  gifts: GiftSmallIcon,
  system: NewsIcon,
};
const BOOK_LABEL: Record<string, string> = { real: "Real money", practice: "Practice", account: "Account" };

/** Notifications from GET /notifications, with mark-as-read (one or all) and the empty state. */
export function NotificationsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiGet<{ sample: boolean; items: Notification[] }>("/api/notifications"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const read = useMutation({
    mutationFn: (body: { all: true } | { id: string }) => apiPost("/api/notifications", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["home"] });
    },
  });

  const all = q.data?.items ?? [];
  const items = all.filter((n) => filter === "all" || n.tab === filter);
  // Only read the clock once data is loaded (never during prerender).
  const today = q.data ? new Date().toDateString() : "";
  const groups = [
    { label: "TODAY", list: items.filter((n) => new Date(n.at).toDateString() === today) },
    { label: "EARLIER", list: items.filter((n) => new Date(n.at).toDateString() !== today) },
  ];
  const hasUnread = all.some((n) => n.unread);

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <ScreenHeader
        title="Notifications"
        right={
          <button onClick={() => read.mutate({ all: true })} disabled={!hasUnread || read.isPending} className="text-[14px] font-bold text-success disabled:text-ink-subtle">
            Mark all read
          </button>
        }
      />
      <div className="mt-4 flex items-center justify-between gap-2">
        <PillTabs
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "alerts", label: "Alerts" },
            { value: "updates", label: "Updates" },
          ]}
        />
        {q.data?.sample && <SampleTag />}
      </div>

      {q.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-5 h-48 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : q.isError ? (
        <p role="alert" className="mt-5 text-[14px] font-semibold text-danger">
          {q.error.message}
        </p>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
          <span className="relative grid size-[120px] place-items-center rounded-full bg-mint-50" aria-hidden="true">
            <span className="grid size-[76px] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9fff8,#7ff0dc_60%,#5de9d1)] text-navy shadow-[0_8px_24px_rgba(93,233,209,0.35)]">
              <BellIcon className="size-8" />
            </span>
          </span>
          <p className="mt-6 text-[19px] font-extrabold text-navy">No notifications yet</p>
          <p className="mt-1.5 text-[14px] font-medium text-ink-muted">You&apos;ll see your alerts, updates and important activity here.</p>
        </div>
      ) : (
        groups.map(
          (g) =>
            g.list.length > 0 && (
              <section key={g.label} aria-label={g.label} className="mt-5">
                <h2 className="text-[12px] font-bold tracking-wide text-ink-subtle">{g.label}</h2>
                <ul className="mt-2 space-y-2.5">
                  {g.list.map((n) => {
                    const Icon = ICONS[n.category] ?? BellIcon;
                    return (
                      <li key={n.id}>
                        <button
                          onClick={() => n.unread && read.mutate({ id: n.id })}
                          className={clsx("flex w-full items-center gap-3 rounded-[var(--radius-card)] border p-4 text-left", n.unread ? "border-mint-100 bg-mint-50" : "border-line bg-white")}
                        >
                          <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-navy ring-1 ring-line" aria-hidden="true">
                            <Icon className="size-5" />
                            {n.unread && <span className="absolute top-1 right-1 size-2 rounded-full bg-mint" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13.5px] leading-snug font-bold text-navy">
                              {n.title}
                              {n.unread && <span className="sr-only"> (unread)</span>}
                            </span>
                            <span className="mt-0.5 block text-[12px] font-medium text-ink-muted">
                              {[BOOK_LABEL[n.book], n.body].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <span className="self-start text-[12px] font-medium text-ink-subtle">{ago(n.at)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ),
        )
      )}
    </main>
  );
}
