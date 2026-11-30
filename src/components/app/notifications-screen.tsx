"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/client";
import type { Notification } from "@/lib/home-types";
import { ArrowInIcon, BellIcon, CapIcon, NewsIcon, TrendUpIcon, WalletIcon } from "./nav-icons";
import { PillTabs, SampleTag, ScreenHeader } from "./ui";

type Filter = "all" | "alerts" | "updates";
const ICONS = { order: WalletIcon, price: TrendUpIcon, insight: NewsIcon, lesson: CapIcon, deposit: ArrowInIcon };

/** Notifications, from Figma, with its empty state. Sample data in mock mode only. */
export function NotificationsScreen() {
  const [filter, setFilter] = useState<Filter>("all");
  const [readAll, setReadAll] = useState(false);
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => apiGet<{ sample: boolean; items: Notification[] }>("/api/notifications") });

  const items = (q.data?.items ?? []).filter((n) => filter === "all" || n.category === filter);
  const groups = [
    { key: "today", label: "TODAY" },
    { key: "earlier", label: "EARLIER" },
  ] as const;

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <ScreenHeader
        title="Notifications"
        right={
          <button onClick={() => setReadAll(true)} className="text-[14px] font-bold text-success">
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
        groups.map((g) => {
          const list = items.filter((n) => n.group === g.key);
          if (list.length === 0) return null;
          return (
            <section key={g.key} aria-label={g.label} className="mt-5">
              <h2 className="text-[12px] font-bold tracking-wide text-ink-subtle">{g.label}</h2>
              <ul className="mt-2 space-y-2.5">
                {list.map((n) => {
                  const Icon = ICONS[n.type];
                  const unread = n.unread && !readAll;
                  return (
                    <li key={n.id} className={clsx("flex items-center gap-3 rounded-[var(--radius-card)] border p-4", unread ? "border-mint-100 bg-mint-50" : "border-line bg-white")}>
                      <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-navy ring-1 ring-line" aria-hidden="true">
                        <Icon className="size-5" />
                        {unread && <span className="absolute top-1 right-1 size-2 rounded-full bg-mint" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] leading-snug font-bold text-navy">
                          {n.title}
                          {unread && <span className="sr-only"> (unread)</span>}
                        </p>
                        <p className="mt-0.5 text-[12px] font-medium text-ink-muted">{n.detail}</p>
                      </div>
                      <span className="self-start text-[12px] font-medium text-ink-subtle">{n.at}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </main>
  );
}
