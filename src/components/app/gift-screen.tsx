"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery } from "@tanstack/react-query";
import { InfoIcon } from "@/components/ui/feedback";
import { CheckIcon } from "@/components/ui/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import type { Giftable, GiftReceipt, GiftSetup } from "@/lib/home-types";
import { ChartBarsIcon, ChevronRightIcon, DollarIcon, GiftSmallIcon, PlusIcon, SendIcon } from "./nav-icons";
import { AssetLogo, SampleTag, ScreenHeader, Sheet } from "./ui";
import { price } from "./format";

const NOTE_MAX = 120;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const shortName = (n: string) => n.replace(/,? Inc\.?$/, "");

/**
 * Send a gift (Figma GIFT + review + Gift sent + RECEIPT).
 * Backend: POST /real/gifts. Gifts go to an existing AskVest account by email
 * and are claimed with a one-time claim code, which the sender shares.
 */
export function GiftScreen() {
  const router = useRouter();
  const [kind, setKind] = useState<"stock" | "currency">("stock");
  const [shares, setShares] = useState(1);
  const [amount, setAmount] = useState("");
  const [picked, setPicked] = useState<Giftable | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [note, setNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState<GiftReceipt | null>(null);
  // One idempotency key per gift attempt, made on first send (not during render).
  const key = useRef<string | null>(null);

  const setup = useQuery({
    queryKey: ["gift-setup"],
    queryFn: () => apiGet<GiftSetup>("/api/gift"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = setup.error instanceof ApiError && setup.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const items = setup.data?.items ?? [];
  const instrument = picked ?? items[0] ?? null;
  const maxShares = Math.max(1, Math.floor(instrument?.available ?? 1));
  const amountNum = Number(amount);
  const value = kind === "stock" ? (instrument?.price ?? 0) * shares : Number.isFinite(amountNum) ? amountNum : 0;
  const receives = kind === "stock" && instrument ? `${shares} ${shares === 1 ? "share" : "shares"} of ${shortName(instrument.name)}` : usd.format(value || 0);
  const to = recipient.trim();
  const ready =
    !!setup.data?.available &&
    EMAIL.test(to) &&
    (kind === "stock" ? !!instrument && shares <= (instrument.available ?? 0) : value > 0 && value <= (setup.data?.cash ?? 0));

  const send = useMutation({
    mutationFn: () => {
      key.current ??= randomId();
      return apiPost<GiftReceipt>(
        "/api/gift",
        kind === "stock" ? { kind, tokenId: instrument!.tokenId, amount: shares, recipient: to, note: note || undefined } : { kind, amount: value, recipient: to, note: note || undefined },
        key.current,
      );
    },
    onSuccess: (r) => {
      setReviewing(false);
      setReceipt(r);
    },
  });

  if (receipt) return <GiftSent receipt={receipt} to={to} receives={receives} value={value} instrument={kind === "stock" ? instrument : null} note={note} />;

  const unavailable = setup.data && !setup.data.available;

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <ScreenHeader title="Send a gift" />

      {unavailable && (
        <p role="status" className="mt-4 flex gap-2 rounded-[14px] bg-surface-mint p-3.5 text-[13px] font-medium text-navy">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          Gifts use real money. Verify your identity to start sending gifts.
        </p>
      )}

      <div role="tablist" aria-label="Gift type" className="mt-4 grid grid-cols-2 rounded-full border border-line bg-surface p-1">
        {(["stock", "currency"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={clsx("flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-bold transition", kind === k ? "bg-navy text-mint" : "text-ink-muted")}
          >
            {k === "stock" ? <ChartBarsIcon className="size-4" /> : <DollarIcon className="size-4" />}
            {k === "stock" ? "Stock" : "Currency"}
          </button>
        ))}
      </div>

      {kind === "stock" ? (
        <>
          <Label>What are you gifting?</Label>
          <button onClick={() => setChoosing(true)} disabled={items.length === 0} className="flex items-center gap-3 rounded-[16px] border border-line bg-white p-3.5 text-left disabled:opacity-70" aria-label="Change what you're gifting">
            {instrument ? <AssetLogo logo={instrument.logo} symbol={instrument.symbol} /> : <span className="size-11 rounded-full bg-surface" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-navy">{instrument?.name ?? (setup.isPending ? "Loading…" : "Nothing to gift yet")}</span>
              <span className="block truncate text-[12.5px] font-medium text-ink-muted">
                {instrument ? `${instrument.symbol} · ${instrument.price === null ? "No price" : `${price(instrument.price, "USD")} per share`}` : "Only investments you own can be gifted"}
              </span>
            </span>
            {items.length > 1 && <span className="text-[13.5px] font-bold text-success">Change</span>}
            <ChevronRightIcon className="size-5 text-ink-subtle" />
          </button>

          <Label>How many shares?</Label>
          <div className="flex items-center justify-between rounded-[16px] border border-line bg-white p-2.5">
            <button onClick={() => setShares((n) => Math.max(1, n - 1))} disabled={shares <= 1} aria-label="One share fewer" className="grid size-11 place-items-center rounded-full bg-mint-50 text-[22px] font-bold text-navy disabled:opacity-40">
              −
            </button>
            <div className="text-center" aria-live="polite">
              <p className="text-[28px] leading-none font-extrabold text-navy">{shares}</p>
              <p className="mt-1 text-[12px] font-medium text-ink-muted">
                {shares === 1 ? "share" : "shares"}
                {instrument?.price != null && ` ≈ ${usd.format(instrument.price * shares)}`}
              </p>
            </div>
            <button onClick={() => setShares((n) => Math.min(maxShares, n + 1))} disabled={shares >= maxShares} aria-label="One share more" className="grid size-11 place-items-center rounded-full bg-mint text-navy disabled:opacity-40">
              <PlusIcon className="size-5" />
            </button>
          </div>
          {instrument && <p className="mt-1.5 text-[12px] font-medium text-ink-muted">You can gift up to {instrument.available} {instrument.available === 1 ? "share" : "shares"}.</p>}
        </>
      ) : (
        <>
          <Label htmlFor="gift-amount">How much?</Label>
          <label className="flex h-[58px] items-center gap-2 rounded-[16px] border border-line bg-white px-4 focus-within:border-mint-600">
            <span className="text-[20px] font-extrabold text-ink-subtle">$</span>
            <input
              id="gift-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 9))}
              placeholder="0.00"
              className="h-full min-w-0 flex-1 bg-transparent text-[22px] font-extrabold text-navy outline-none placeholder:text-ink-subtle"
            />
            <span className="text-[13px] font-bold text-ink-muted">USD</span>
          </label>
          <p className="mt-1.5 text-[12px] font-medium text-ink-muted">Available: {usd.format(setup.data?.cash ?? 0)}</p>
          <div className="mt-2 flex gap-2">
            {[10, 25, 50, 100].map((v) => (
              <button key={v} onClick={() => setAmount(String(v))} className="h-9 flex-1 rounded-full border border-line text-[13.5px] font-semibold text-navy">
                ${v}
              </button>
            ))}
          </div>
        </>
      )}

      <Label htmlFor="gift-to">Send to</Label>
      <input
        id="gift-to"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        value={recipient}
        onChange={(e) => setRecipient(e.target.value.slice(0, 254))}
        placeholder="Their AskVest email"
        className="h-[52px] rounded-[14px] border border-line bg-white px-4 text-[15px] font-medium text-navy outline-none placeholder:text-ink-subtle focus:border-mint-600"
      />
      <p className="mt-1.5 text-[12px] font-medium text-ink-muted">They need an AskVest account with this email to claim it.</p>

      <Label htmlFor="gift-note">Add a note (optional)</Label>
      <div className="rounded-[14px] border border-line bg-white px-4 pt-3 pb-2 focus-within:border-mint-600">
        <textarea
          id="gift-note"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
          rows={2}
          placeholder="Happy birthday! Here's your first share."
          className="w-full resize-none bg-transparent text-[14.5px] font-medium text-navy outline-none placeholder:text-ink-subtle"
        />
        <p className="text-right text-[11.5px] font-medium text-ink-subtle">
          {note.length}/{NOTE_MAX}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-surface-mint p-3.5">
        <span className="grid size-11 place-items-center rounded-full bg-mint text-navy" aria-hidden="true">
          <GiftSmallIcon className="size-5" />
        </span>
        <div className="flex-1 text-[13.5px] font-medium text-ink-muted">
          <p>Gift value</p>
          <p>They receive</p>
        </div>
        <div className="text-right text-[13.5px] font-extrabold text-navy">
          <p>{usd.format(value || 0)}</p>
          <p>{receives}</p>
        </div>
      </div>

      <button onClick={() => setReviewing(true)} disabled={!ready} className="mt-5 h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:bg-line disabled:text-ink-subtle">
        Review gift
      </button>

      <Sheet open={reviewing} onClose={() => setReviewing(false)} title="Review your gift">
        <div className="mt-4 flex items-center gap-3 border-b border-line pb-4">
          {kind === "stock" && instrument ? (
            <AssetLogo logo={instrument.logo} symbol={instrument.symbol} className="size-14" />
          ) : (
            <span className="grid size-14 place-items-center rounded-full bg-mint text-navy">
              <DollarIcon className="size-6" />
            </span>
          )}
          <div>
            <p className="text-[16px] font-extrabold text-navy">{kind === "stock" ? instrument?.name : "US Dollar"}</p>
            {kind === "stock" && instrument?.price != null && (
              <p className="text-[12.5px] font-medium text-ink-muted">
                {instrument.symbol} · {price(instrument.price, "USD")} per share
              </p>
            )}
          </div>
        </div>
        <dl className="mt-3 space-y-2 text-[14px]">
          {kind === "stock" && <Row k="Shares" v={String(shares)} />}
          <Row k={kind === "stock" ? "Estimated value" : "Amount"} v={usd.format(value || 0)} />
          <Row k="Recipient" v={to} />
          {note && <Row k="Note" v={note} />}
        </dl>
        <p className="mt-3 text-[12px] font-medium text-ink-muted">You&apos;ll get a claim code to share. If it isn&apos;t claimed before it expires, the gift comes back to you.</p>
        {send.isError && (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">
            {send.error.message}
          </p>
        )}
        <button onClick={() => send.mutate()} disabled={send.isPending} className="mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:opacity-70">
          <SendIcon className="size-5" />
          {send.isPending ? "Sending…" : "Send Gift"}
        </button>
      </Sheet>

      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Choose what to gift">
        <ul className="mt-3 max-h-[55dvh] divide-y divide-line overflow-y-auto">
          {items.map((i) => (
            <li key={i.tokenId}>
              <button
                onClick={() => {
                  setPicked(i);
                  setShares(1);
                  setChoosing(false);
                }}
                className="flex w-full items-center gap-3 py-3 text-left"
              >
                <AssetLogo logo={i.logo} symbol={i.symbol} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-navy">{i.name}</span>
                  <span className="block text-[12.5px] font-medium text-ink-muted">
                    {i.symbol} · {i.available} available
                  </span>
                </span>
                <span className="text-[14px] font-bold text-navy">{i.price === null ? "No price" : price(i.price, "USD")}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </main>
  );
}

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mt-5 mb-2 block text-[15px] font-bold text-navy">
      {children}
    </label>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="font-medium text-ink-muted">{k}</dt>
      <dd className="truncate text-right font-bold text-navy">{v}</dd>
    </div>
  );
}

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/** Figma "Gift sent" + "RECEIPT". Status is "Pending" until the recipient claims it. */
function GiftSent({ receipt, to, receives, value, instrument, note }: { receipt: GiftReceipt; to: string; receives: string; value: number; instrument: Giftable | null; note: string }) {
  const [shared, setShared] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const when = useMemo(() => dateTime(receipt.sentAt), [receipt.sentAt]);
  const expires = useMemo(() => dateTime(receipt.expiresAt), [receipt.expiresAt]);
  const share = async () => {
    const text = `I sent you a gift on AskVest: ${receives}. Claim it in the app with code ${receipt.claimCode} before ${expires}.`;
    try {
      if (navigator.share) await navigator.share({ title: "Your AskVest gift", text });
      else {
        await navigator.clipboard.writeText(text);
        setShared("Copied. Paste it in a message to them.");
      }
    } catch {
      /* share sheet cancelled */
    }
  };
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(receipt.claimCode);
      setShared("Claim code copied.");
    } catch {
      setShared(null);
    }
  };

  if (showReceipt) {
    return (
      <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))] print:p-0">
        <div className="print:hidden">
          <ScreenHeader title="Receipt" />
        </div>
        <section aria-label="Transaction receipt" className="mt-4 rounded-[20px] border border-line bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-[18px] font-extrabold text-navy">AskVest</p>
            <p className="text-[12px] font-semibold text-ink-muted">Transaction receipt</p>
          </div>
          <p className="mt-4 text-[13.5px] font-medium text-ink-muted">Gift of {receives}</p>
          <p className="text-[30px] font-extrabold text-navy">{usd.format(value)}</p>
          <p className="text-[12.5px] font-medium text-ink-muted">{when}</p>
          <p className="mt-4 text-[11.5px] font-bold tracking-wide text-ink-subtle">GIFT DETAILS</p>
          <dl className="mt-2 space-y-2.5 text-[13.5px]">
            <Row k="Type" v={instrument ? "Stock" : "Currency"} />
            {instrument && <Row k="Asset" v={`${instrument.name} (${instrument.symbol})`} />}
            {instrument && instrument.price != null && <Row k="Price per share" v={usd.format(instrument.price)} />}
            <Row k="To" v={to} />
            {note && <Row k="Note" v={note} />}
            <Row k="Transaction ID" v={receipt.id} />
            <Row k="Status" v={receipt.status === "pending" ? "Waiting to be claimed" : receipt.status} />
          </dl>
          <p className="mt-5 text-center text-[12px] font-medium text-ink-muted">Thank you for investing with AskVest.</p>
        </section>
        <div className="mt-auto space-y-3 pt-6 print:hidden">
          <button onClick={() => window.print()} className="h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
            Download PDF
          </button>
          <button onClick={() => setShowReceipt(false)} className="h-[56px] w-full rounded-[16px] border border-line text-[16px] font-bold text-navy">
            Back
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col px-5 pt-8 pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="relative mx-auto grid size-[200px] place-items-center rounded-full border border-mint-100" aria-hidden="true">
        <div className="grid size-[140px] place-items-center rounded-full bg-mint-50">
          <div className="grid size-[80px] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9fff8,#7ff0dc_60%,#5de9d1)] shadow-[0_10px_24px_rgba(93,233,209,0.4)]">
            <CheckIcon className="size-9 text-navy" />
          </div>
        </div>
      </div>
      <h1 className="mt-4 flex items-center justify-center gap-2 text-center text-[30px] font-extrabold text-navy">
        Gift sent {receipt.sample && <SampleTag />}
      </h1>
      <p className="mt-1 text-center text-[14.5px] font-medium text-ink-muted">
        Share the claim code with {to} so they can collect {receives}.
      </p>

      <section aria-label="Claim code" className="mt-5 rounded-[18px] bg-navy p-4 text-center text-white">
        <p className="text-[12px] font-bold tracking-wide text-mint">CLAIM CODE</p>
        <p className="mt-1 font-mono text-[28px] font-extrabold tracking-[0.15em]">{receipt.claimCode}</p>
        <button onClick={copyCode} className="mt-2 rounded-full border border-white/25 px-4 py-1.5 text-[13px] font-bold">
          Copy code
        </button>
        <p className="mt-2 text-[12px] font-medium text-white/70">Expires {expires}. Unclaimed gifts come back to you.</p>
      </section>

      <section aria-label="Gift summary" className="mt-4 rounded-[18px] border border-line bg-white p-4">
        <div className="flex items-center gap-3">
          {instrument ? (
            <AssetLogo logo={instrument.logo} symbol={instrument.symbol} />
          ) : (
            <span className="grid size-11 place-items-center rounded-full bg-mint text-navy">
              <DollarIcon className="size-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold text-navy">{receives}</p>
            <p className="text-[12.5px] font-medium text-ink-muted">{instrument ? "Stock gift" : "Currency gift"}</p>
          </div>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[12px] font-bold text-navy">Pending claim</span>
        </div>
        <button onClick={() => setShowReceipt(true)} className="mt-3 text-[13.5px] font-bold text-success">
          View receipt
        </button>
      </section>
      {shared && (
        <p role="status" className="mt-2 text-center text-[12.5px] font-semibold text-success">
          {shared}
        </p>
      )}

      <div className="mt-auto space-y-3 pt-6">
        <button onClick={share} className="h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
          Share claim code
        </button>
        <Link href="/home" className="grid h-[56px] place-items-center rounded-[16px] border border-line text-[16px] font-bold text-navy">
          Back to home
        </Link>
      </div>
    </main>
  );
}
