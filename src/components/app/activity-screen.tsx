"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { InfoIcon } from "@/components/ui/feedback";
import { apiGet, ApiError } from "@/lib/api/client";
import type { Activity, Book } from "@/lib/home-types";
import { ActivityList } from "./portfolio-screen";
import { PillTabs, ScreenHeader } from "./ui";
import { useBook } from "./use-book";

/** Activity (Recent Activity, View All), from Figma. Orders for the chosen mode. */
export function ActivityScreen() {
  const router = useRouter();
  const [saved, setBook] = useBook();
  const q = useQuery({
    queryKey: ["activity", saved],
    queryFn: () => apiGet<{ book: Book; blocked: boolean; items: Activity[] }>(`/api/activity${saved ? `?book=${saved}` : ""}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);
  const book: Book = saved ?? q.data?.book ?? "practice";

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader title="Activity" back="/portfolio" />
      <PillTabs
        className="mt-4"
        label="Account mode"
        value={book}
        onChange={setBook}
        options={[
          { value: "real", label: "Real money" },
          { value: "practice", label: "Practice" },
        ]}
      />
      <h2 className="mt-5 text-[20px] font-extrabold text-navy">Recent Activity</h2>
      {q.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-3 h-48 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : q.isError ? (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-danger">
          {q.error.message}
        </p>
      ) : q.data!.blocked ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-line p-4 text-[13.5px] font-medium text-ink-muted">
          {book === "real" ? "Real money isn't set up yet, so there's no activity to show." : "Start practice on Home to see your simulated trades here."}
        </p>
      ) : (
        <ActivityList items={q.data!.items} book={book} />
      )}
      <p className="mt-4 flex gap-2 text-[12.5px] font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        {book === "real" ? "Showing Real money activity only. Switch to Practice to see simulated trades." : "Showing Practice activity only. These trades are simulated."}
      </p>
    </main>
  );
}
