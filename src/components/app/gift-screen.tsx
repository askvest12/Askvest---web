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
import type { ExploreItem } from "@/lib/home-types";
import { ChartBarsIcon, ChevronRightIcon, DollarIcon, GiftSmallIcon, PlusIcon, SearchIcon, SendIcon } from "./nav-icons";
import { AssetLogo, SampleTag, ScreenHeader, Sheet } from "./ui";
import { initials, price } from "./format";

type Contact = { id: string; name: string; short: string; handle: string };
type Receipt = { sample: boolean; transactionId: string; sentAt: string; status: string };
const NOTE_MAX = 120;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Send a gift, from Figma: form, review sheet, then "Gift sent". */
export function GiftScreen() {
  const router = useRouter();
  const [kind, setKind] = useState<"stock" | "currency">("stock");
  const [shares, setShares] = useState(1);
  const [amount, setAmount] = useState("");
  const [picked, setPicked] = useState<ExploreItem | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [contactId, setContactId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // One idempotency key per gift attempt, made on first send (not during render).
  const key = useRef<string | null>(null);

  const setup = useQuery({
    queryKey: ["gift-setup"],
    queryFn: () => apiGet<{ available: boolean; contacts: Contact[] }>("/api/gift"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const list = useQuery({
    queryKey: ["explore", "", "featured"],
    queryFn: () => apiGet<{ unsupported: boolean; items: ExploreItem[] }>("/api/explore?q=&filter=featured"),
  });
  const signedOut = (setup.error instanceof ApiError && setup.error.status === 401) || (list.error instanceof ApiError && list.error.status === 401);
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const instrument = picked ?? list.data?.items.find((i) => i.price !== null) ?? null;
  const contacts = setup.data?.contacts ?? [];
  const contact = contacts.find((c) => c.id === contactId) ?? null;
  const to = contact ? contact.handle : recipient.trim();
  const amountNum = Number(amount);
  const value = kind === "stock" ? (instrument?.price ?? 0) * shares : Number.isFinite(amountNum) ? amountNum : 0;
  const receives = kind === "stock" && instrument ? `${shares} ${shares === 1 ? "share" : "shares"} of ${instrument.name.replace(/ Inc\.?$/, "")}` : usd.format(value || 0);
  const ready = to.length >= 3 && (kind === "stock" ? !!instrument && instrument.price !== null : value > 0 && value <= 10_000);

  const send = useMutation({
    mutationFn: () => {
      key.current ??= randomId();
      return apiPost<Receipt>(
        "/api/gift",
        kind === "stock"
          ? { kind, instrumentId: instrument!.instrumentId, shares, recipient: to, note: note || undefined }
          : { kind, amount: value, recipient: to, note: note || undefined },
        key.current,
      );
    },
    onSuccess: (r) => {
      setReviewing(false);
      setReceipt(r);
    },
  });

  if (receipt) {
    return <GiftSent receipt={receipt} name={contact?.name ?? to} short={contact?.short ?? to} receives={receives} value={value} instrument={kind === "stock" ? instrument : null} />;
  }

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <ScreenHeader title="Send a gift" />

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
          <button onClick={() => setChoosing(true)} className="flex items-center gap-3 rounded-[16px] border border-line bg-white p-3.5 text-left" aria-label="Change what you're gifting">
            {instrument ? <AssetLogo logo={instrument.logo} symbol={instrument.symbol} /> : <span className="size-11 rounded-full bg-surface" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-navy">{instrument?.name ?? (list.isPending ? "Loading…" : "Choose an investment")}</span>
              {instrument && (
                <span className="block truncate text-[12.5px] font-medium text-ink-muted">
                  {instrument.symbol} · {instrument.price === null ? "No price" : `${price(instrument.price, instrument.currency)} per share`}
                </span>
              )}
            </span>
            <span className="text-[13.5px] font-bold text-success">Change</span>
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
            <button onClick={() => setShares((n) => Math.min(100, n + 1))} disabled={shares >= 100} aria-label="One share more" className="grid size-11 place-items-center rounded-full bg-mint text-navy disabled:opacity-40">
              <PlusIcon className="size-5" />
            </button>
          </div>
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
      <label className="flex h-[52px] items-center gap-2.5 rounded-[14px] border border-line bg-white px-4 focus-within:border-mint-600">
        <SearchIcon className="size-5 text-ink-subtle" />
        <input
          id="gift-to"
          value={contact ? contact.handle : recipient}
          onChange={(e) => {
            setContactId(null);
            setRecipient(e.target.value.slice(0, 120));
          }}
          placeholder="Email, username or phone"
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-medium text-navy outline-none placeholder:text-ink-subtle"
        />
      </label>

      {contacts.length > 0 && (
        <ul className="mt-3 flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Recent contacts">
          {contacts.map((c) => {
            const on = c.id === contactId;
            return (
              <li key={c.id}>
                <button onClick={() => setContactId(on ? null : c.id)} aria-pressed={on} className="flex w-[60px] flex-col items-center gap-1.5">
                  <span className={clsx("relative grid size-14 place-items-center rounded-full bg-navy text-[16px] font-bold text-mint", on && "ring-2 ring-mint-600 ring-offset-2")}>
                    {initials(c.name, c.handle)}
                    {on && (
                      <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full bg-navy ring-2 ring-white">
                        <CheckIcon className="size-3 text-white" />
                      </span>
                    )}
                  </span>
                  <span className="text-[12.5px] font-semibold text-navy">{c.short}</span>
                </button>
              </li>
            );
          })}
          <li>
            <span className="flex w-[60px] flex-col items-center gap-1.5 text-ink-subtle">
              <span className="grid size-14 place-items-center rounded-full border-2 border-dashed border-line">
                <PlusIcon className="size-5" />
              </span>
              <span className="text-[12.5px] font-semibold">Invite</span>
            </span>
          </li>
        </ul>
      )}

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
          <p>{contact ? `${contact.short} receives` : "They receive"}</p>
        </div>
        <div className="text-right text-[13.5px] font-extrabold text-navy">
          <p>{usd.format(value || 0)}</p>
          <p>{receives}</p>
        </div>
      </div>

      {setup.data && !setup.data.available && (
        <p className="mt-3 flex gap-2 text-[12.5px] font-medium text-ink-muted">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          Gifting isn&apos;t available yet. You can fill this in, but sending is switched off for now.
        </p>
      )}

      <button
        onClick={() => setReviewing(true)}
        disabled={!ready}
        className="mt-5 h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:bg-line disabled:text-ink-subtle"
      >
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
                {instrument.symbol} · {price(instrument.price, instrument.currency)} per share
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

      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Choose an investment">
        <ul className="mt-3 max-h-[55dvh] divide-y divide-line overflow-y-auto">
          {(list.data?.items ?? []).map((i) => (
            <li key={i.instrumentId}>
              <button
                onClick={() => {
                  setPicked(i);
                  setChoosing(false);
                }}
                disabled={i.price === null}
                className="flex w-full items-center gap-3 py-3 text-left disabled:opacity-50"
              >
                <AssetLogo logo={i.logo} symbol={i.symbol} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-navy">{i.name}</span>
                  <span className="block text-[12.5px] font-medium text-ink-muted">{i.symbol}</span>
                </span>
                <span className="text-[14px] font-bold text-navy">{i.price === null ? "No price" : price(i.price, i.currency)}</span>
              </button>
            </li>
          ))}
          {list.data && list.data.items.length === 0 && <li className="py-4 text-[13.5px] font-medium text-ink-muted">No investments available yet.</li>}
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

/** Figma "Gift sent" (frame named "Verification — Success"). */
function GiftSent({ receipt, name, short, receives, value, instrument }: { receipt: Receipt; name: string; short: string; receives: string; value: number; instrument: ExploreItem | null }) {
  const when = useMemo(
    () => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(receipt.sentAt)).replace(",", "").replace(/, (\d)/, " · $1"),
    [receipt.sentAt],
  );
  const [shared, setShared] = useState<string | null>(null);
  const share = async () => {
    const text = `AskVest gift: ${receives} (${usd.format(value)}) to ${name}. Transaction ${receipt.transactionId}.`;
    try {
      if (navigator.share) await navigator.share({ title: "AskVest gift receipt", text });
      else {
        await navigator.clipboard.writeText(text);
        setShared("Receipt copied.");
      }
    } catch {
      /* user cancelled the share sheet */
    }
  };
  return (
    <main className="flex flex-1 flex-col px-5 pt-8 pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="relative mx-auto grid size-[220px] place-items-center rounded-full border border-mint-100" aria-hidden="true">
        <div className="grid size-[150px] place-items-center rounded-full bg-mint-50">
          <div className="grid size-[84px] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9fff8,#7ff0dc_60%,#5de9d1)] shadow-[0_10px_24px_rgba(93,233,209,0.4)]">
            <CheckIcon className="size-9 text-navy" />
          </div>
        </div>
      </div>
      <h1 className="mt-4 flex items-center justify-center gap-2 text-center text-[30px] font-extrabold text-navy">
        Gift sent {receipt.sample && <SampleTag />}
      </h1>
      <p className="mt-1 text-center text-[14.5px] font-medium text-ink-muted">
        {name} has received {receives}
      </p>

      <section aria-label="Receipt" className="mt-5 rounded-[18px] border border-line bg-white p-4">
        <div className="flex items-center gap-3 border-b border-line pb-3">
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
          <div className="text-right">
            <p className="text-[18px] font-extrabold text-navy">{usd.format(value)}</p>
            <p className="text-[11.5px] font-medium text-ink-muted">Gift value</p>
          </div>
        </div>
        <dl className="mt-3 space-y-2.5 text-[13.5px]">
          <Row k="To" v={name} />
          <Row k="Date" v={when} />
          <Row k="Transaction ID" v={receipt.transactionId} />
          <div className="flex justify-between">
            <dt className="font-medium text-ink-muted">Status</dt>
            <dd className="rounded-full bg-mint-50 px-2.5 py-0.5 text-[12px] font-bold text-success capitalize">{receipt.status}</dd>
          </div>
        </dl>
      </section>
      <p className="mt-2.5 flex gap-1.5 text-[12px] font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
        {short} has been notified by email and in the app.
      </p>

      <div className="mt-auto space-y-3 pt-6">
        <button onClick={share} className="flex h-[56px] w-full items-center justify-center gap-2 rounded-[16px] bg-navy text-[16px] font-bold text-white">
          Share receipt
        </button>
        {shared && (
          <p role="status" className="text-center text-[12.5px] font-semibold text-success">
            {shared}
          </p>
        )}
        <Link href="/home" className="grid h-[56px] place-items-center rounded-[16px] border border-line text-[16px] font-bold text-navy">
          Back to home
        </Link>
      </div>
    </main>
  );
}
