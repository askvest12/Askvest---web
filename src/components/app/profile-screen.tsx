"use client";

import Link from "next/link";
import { useEffect, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import type { ProfileData } from "@/lib/home-types";
import { BellIcon, ChevronRightIcon, DocIcon, DollarIcon, GearIcon, HeadsetIcon, InfoCircleIcon, LockSmallIcon, LogoutIcon, ProfileIcon, ShieldIcon } from "./nav-icons";
import { initials } from "./format";

type Item = { href: string; title: string; note: string; Icon: ComponentType<{ className?: string }>; external?: boolean };

/** Profile tab, from Figma. Sub-pages are placeholders until their screens are designed. */
export function ProfileScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["profile"],
    queryFn: () => apiGet<ProfileData>("/api/profile"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = me.error instanceof ApiError && me.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const logout = useMutation({
    mutationFn: () => apiPost("/api/auth/logout", {}),
    onSettled: () => {
      qc.clear();
      router.replace("/login");
    },
  });

  const p = me.data;
  const items: Item[] = [
    { href: "/profile/account", title: "Account details", note: "View and update your account info", Icon: ProfileIcon },
    { href: "/profile/verification", title: "Verification & eligibility", note: "Verify your identity", Icon: ShieldIcon },
    { href: "/profile/notifications", title: "Notifications", note: "Manage your alerts", Icon: BellIcon },
    { href: "/profile/security", title: "Security", note: "Password, PIN and more", Icon: LockSmallIcon },
    { href: "/profile/preferences", title: "Preferences & currency", note: "Set your preference and preferred currency", Icon: DollarIcon },
    { href: "/profile/help", title: "Help & support", note: "Get help or contact our support team", Icon: HeadsetIcon },
    p?.legal.terms
      ? { href: p.legal.terms, title: "Terms & Privacy", note: "Read our terms and privacy policy", Icon: DocIcon, external: true }
      : { href: "/profile/legal", title: "Terms & Privacy", note: "Read our terms and privacy policy", Icon: DocIcon },
    { href: "/profile/about", title: "About AskVest", note: "Learn more about AskVest", Icon: InfoCircleIcon },
  ];

  return (
    <main className="flex flex-1 flex-col px-5 pt-6 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3.5">
        <span className="grid size-[68px] shrink-0 place-items-center rounded-full bg-navy text-[22px] font-bold text-mint ring-2 ring-mint-100" aria-hidden="true">
          {p ? initials(p.fullName, p.email) : ""}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[21px] font-extrabold text-navy">{p?.fullName || p?.email || (me.isPending ? "Loading…" : "")}</h1>
          <p className="truncate text-[13.5px] font-medium text-ink-muted">{p?.email}</p>
          {p && (
            <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${p.verified ? "bg-mint-50 text-success" : "bg-surface text-ink-muted"}`}>
              <ShieldIcon className="size-3.5" />
              {p.verified ? "Verified Account" : "Not verified yet"}
            </span>
          )}
        </div>
        <Link href="/profile/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-full border border-line text-navy">
          <GearIcon className="size-5" />
        </Link>
      </header>

      <ul className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
        {items.map(({ href, title, note, Icon, external }) => {
          const body = (
            <>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold text-navy">{title}</span>
                <span className="block truncate text-[12px] font-medium text-ink-muted">{note}</span>
              </span>
              <ChevronRightIcon className="size-5 text-ink-subtle" />
            </>
          );
          return (
            <li key={title}>
              {external ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3">
                  {body}
                </a>
              ) : (
                <Link href={href} className="flex items-center gap-3 py-3">
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <button
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="mt-3 flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-white px-4 py-3 text-left disabled:opacity-60"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger-50 text-danger" aria-hidden="true">
          <LogoutIcon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-danger">{logout.isPending ? "Logging out…" : "Log out"}</span>
          <span className="block text-[12.5px] font-medium text-ink-muted">Sign out of your account</span>
        </span>
        <ChevronRightIcon className="size-5 text-ink-subtle" />
      </button>
    </main>
  );
}
