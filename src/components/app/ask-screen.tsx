"use client";

import Link from "next/link";
import { BackButton } from "@/components/ui/back-button";
import { LogoMark } from "@/components/ui/logo";
import { BulbIcon, InfoCircleIcon, SendIcon, WalletIcon } from "./nav-icons";
import { SampleTag } from "./ui";

/**
 * Ask AI, from Figma. A static sample conversation for now: the backend's
 * assistant (/assistant/conversations, /assistant/messages) also needs the
 * user to accept the AI processing notice first, which isn't designed yet.
 */
export function AskScreen() {
  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-3">
        <BackButton fallbackHref="/home" />
        <span className="grid size-10 place-items-center rounded-[12px] bg-mint" aria-hidden="true">
          <LogoMark tone="dark" className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[18px] leading-tight font-extrabold text-navy">Ask AI</h1>
          <p className="text-[10.5px] font-semibold text-ink-muted">Powered by AskVest</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-navy px-3 py-1.5 text-[12px] font-bold text-white">
          <WalletIcon className="size-4" />
          Real Money
          <span className="size-1.5 rounded-full bg-mint" aria-hidden="true" />
        </span>
      </header>

      <div className="mt-5 flex justify-center gap-2">
        <span className="rounded-full bg-surface px-3 py-1 text-[12px] font-medium text-ink-muted">Today, 9:41 AM</span>
        <SampleTag />
      </div>

      <div className="mt-4 flex justify-end">
        <p className="max-w-[78%] rounded-[20px] rounded-br-md bg-navy px-4 py-3 text-[14.5px] font-semibold text-white">Compare NVIDIA and Microsoft.</p>
      </div>

      <div className="mt-4 flex gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-mint" aria-hidden="true">
          <LogoMark tone="dark" className="size-6" />
        </span>
        <div className="min-w-0 flex-1 rounded-[20px] border border-line bg-white p-4">
          <p className="text-[14.5px] font-bold text-navy">Here&apos;s a quick comparison:</p>
          <p className="mt-1 text-[12.5px] font-semibold text-ink-muted">Key Facts</p>
          <ul className="mt-2 space-y-3">
            <li>
              <p className="text-[14px] font-bold text-navy">NVIDIA</p>
              <p className="text-[13.5px] font-medium text-navy">
                $138.75 (<span className="text-success">+1.92%</span> <span className="text-ink-muted">today</span>)
              </p>
            </li>
            <li>
              <p className="text-[14px] font-bold text-navy">Microsoft</p>
              <p className="text-[13.5px] font-medium text-navy">
                $421.30 (<span className="text-danger">−0.32%</span> <span className="text-ink-muted">today</span>)
              </p>
            </li>
          </ul>
          <div className="mt-3 rounded-[14px] bg-mint-50 p-3">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-success">
              <BulbIcon className="size-4" /> AI interpretation
            </p>
            <p className="mt-1 text-[12.5px] leading-snug font-medium text-navy">
              NVIDIA is tied more closely to AI hardware demand, so its price can swing more. Microsoft earns from software, cloud and more. Which fits depends on your goals and risk comfort.
            </p>
          </div>
          <p className="mt-3 flex gap-2 rounded-[14px] bg-surface p-3 text-[12px] font-medium text-ink-muted">
            <InfoCircleIcon className="size-4 shrink-0" />
            Uncertainty: this may be incomplete. Check each company&apos;s own filings.
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {["Why do prices differ?", "Explain the risks"].map((s) => (
          <span key={s} className="rounded-full border border-line px-3.5 py-2 text-[13px] font-semibold text-navy">
            {s}
          </span>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <div className="flex h-14 items-center gap-2 rounded-full bg-surface pr-1.5 pl-5" aria-disabled="true">
          <span className="flex-1 text-[14.5px] font-medium text-ink-subtle">Ask a follow-up question…</span>
          <span className="grid size-11 place-items-center rounded-full bg-navy/40 text-white" aria-hidden="true">
            <SendIcon className="size-5" />
          </span>
        </div>
        <p className="mt-2 text-center text-[12px] font-medium text-ink-subtle">
          Chat is coming soon. Meanwhile, browse <Link href="/explore" className="font-bold text-success">Explore</Link>.
        </p>
      </div>
    </main>
  );
}
