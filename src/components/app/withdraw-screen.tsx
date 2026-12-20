"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery } from "@tanstack/react-query";
import { InfoIcon } from "@/components/ui/feedback";
import { CheckIcon } from "@/components/ui/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import type { Beneficiary, Withdrawal, WithdrawPreview, WithdrawSetup } from "@/lib/home-types";
import { ChevronRightIcon, PlusIcon } from "./nav-icons";
import { ScreenHeader, Sheet } from "./ui";
import { moneyIn } from "./format";

const PIN_LENGTH = 6; // backend rule: exactly 6 digits

/**
 * Withdraw (Figma: withdraw, review, pin, progress, success, failed).
 *   1. POST /api/funding/withdraw/preview -> amount, fee, total (priced by the backend)
 *   2. Review sheet, then PIN pad
 *   3. POST /api/funding/withdraw/confirm { previewId, pin } -> step-up + place
 *   4. Poll the withdrawal until it completes or fails
 */
export function WithdrawScreen() {
  const router = useRouter();
  const setup = useQuery({
    queryKey: ["withdraw-setup"],
    queryFn: () => apiGet<WithdrawSetup>("/api/funding/withdraw"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = setup.error instanceof ApiError && setup.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const [placed, setPlaced] = useState<Withdrawal | null>(null);
  if (placed) return <Progress initial={placed} beneficiary={setup.data?.beneficiaries.find((b) => b.id === placed.beneficiaryId) ?? null} balance={setup.data?.balances[placed.currency] ?? null} onRetry={() => setPlaced(null)} />;

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <ScreenHeader title="Withdraw" />
      {setup.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-5 h-60 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : setup.isError ? (
        <p role="alert" className="mt-5 text-[14px] font-semibold text-danger">
          {setup.error.message}
        </p>
      ) : !setup.data.available || setup.data.methods.length === 0 ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line p-5">
          <p className="text-[16px] font-bold text-navy">Verify your identity to withdraw</p>
          <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Withdrawals are for real money accounts. Finish setting up on Home first.</p>
          <Link href="/home" className="mt-4 inline-block text-[14px] font-bold text-success">
            Go to Home
          </Link>
        </div>
      ) : (
        <Form setup={setup.data} onPlaced={setPlaced} />
      )}
    </main>
  );
}

function Form({ setup, onPlaced }: { setup: WithdrawSetup; onPlaced: (w: Withdrawal) => void }) {
  const [currency, setCurrency] = useState(setup.methods[0].currency);
  const method = setup.methods.find((m) => m.currency === currency)!;
  const accounts = setup.beneficiaries.filter((b) => b.currency === currency);
  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(accounts.find((b) => b.state === "active")?.id ?? null);
  const [amount, setAmount] = useState("");
  const [preview, setPreview] = useState<WithdrawPreview | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const previewKey = useRef<string | null>(null);

  const balance = setup.balances[currency] ?? 0;
  const value = Number(amount) || 0;
  const tooLow = value > 0 && value < method.min;
  const tooHigh = value > method.max || value > balance;
  const ready = value > 0 && !tooLow && !tooHigh && !!beneficiaryId;

  const previewMut = useMutation({
    mutationFn: () => {
      previewKey.current = randomId(); // each Continue prices a fresh preview
      return apiPost<WithdrawPreview>("/api/funding/withdraw/preview", { currency, amount: value, beneficiaryId }, previewKey.current);
    },
    onSuccess: setPreview,
  });

  const account = accounts.find((b) => b.id === beneficiaryId) ?? null;
  return (
    <>
      <section aria-label="Available to withdraw" className="mt-4 rounded-[18px] bg-[linear-gradient(160deg,#113a68_0%,#03193d_70%)] p-4 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[12.5px] font-semibold text-mint">Available to withdraw</p>
          <button onClick={() => setAmount(String(Math.min(balance, method.max)))} className="rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold">
            Use max
          </button>
        </div>
        <p className="mt-1 text-[26px] font-extrabold">{moneyIn(balance, currency)}</p>
      </section>

      <label htmlFor="wd-amount" className="mt-4 block rounded-[18px] border border-line bg-white p-4 focus-within:border-mint-600">
        <span className="flex items-center justify-between">
          <span className="text-[12.5px] font-medium text-ink-muted">Amount to withdraw</span>
          {setup.methods.length > 1 ? (
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency" className="rounded-full bg-surface px-2 py-1 text-[12.5px] font-bold text-navy">
              {setup.methods.map((m) => (
                <option key={m.currency}>{m.currency}</option>
              ))}
            </select>
          ) : (
            <span className="rounded-full bg-surface px-2.5 py-1 text-[12.5px] font-bold text-navy">{currency}</span>
          )}
        </span>
        <input
          id="wd-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 12))}
          placeholder="0"
          className="mt-1 w-full bg-transparent text-[30px] font-extrabold text-navy outline-none placeholder:text-ink-subtle"
        />
        <span className={clsx("text-[12px] font-medium", tooLow || tooHigh ? "text-danger" : "text-ink-muted")}>
          {tooHigh ? (value > balance ? "That's more than you have available." : `Maximum is ${moneyIn(method.max, currency)}.`) : tooLow ? `Minimum is ${moneyIn(method.min, currency)}.` : `Fee ${moneyIn(method.flatFee, currency)}${method.feeBps ? ` + ${method.feeBps / 100}%` : ""}`}
        </span>
      </label>

      <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Bank account">
        {accounts.map((b) => {
          const on = b.id === beneficiaryId;
          const usable = b.state === "active";
          return (
            <div key={b.id}>
              <button
                role="radio"
                aria-checked={on}
                disabled={!usable}
                onClick={() => setBeneficiaryId(b.id)}
                className={clsx("flex w-full items-center gap-3 rounded-[16px] border p-3.5 text-left disabled:opacity-60", on ? "border-mint-600 bg-mint-50" : "border-line bg-white")}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-[12px] font-extrabold text-navy" aria-hidden="true">
                  {bankInitials(b.display)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold text-navy">{bankName(b.display)}</span>
                  <span className="block truncate text-[12px] font-medium text-ink-muted">{usable ? bankRest(b.display) : "Being set up. Usable soon."}</span>
                </span>
                <span className={clsx("grid size-6 place-items-center rounded-full border-2", on ? "border-navy bg-navy text-white" : "border-line")} aria-hidden="true">
                  {on && <CheckIcon className="size-3.5" />}
                </span>
              </button>
            </div>
          );
        })}
        <div>
          <Link href="/funding/bank-accounts" className="flex items-center gap-3 rounded-[16px] border border-dashed border-line p-3.5">
            <span className="grid size-10 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
              <PlusIcon className="size-5" />
            </span>
            <span className="flex-1 text-[14.5px] font-bold text-navy">Add new bank account</span>
            <ChevronRightIcon className="size-5 text-ink-subtle" />
          </Link>
        </div>
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] font-medium text-ink-muted">
        <InfoIcon className="size-3.5" /> Withdrawals go to a bank account in your name.
      </p>

      {previewMut.isError && (
        <p role="alert" className="mt-3 text-center text-[13px] font-semibold text-danger">
          {previewMut.error.message}
        </p>
      )}
      <button onClick={() => previewMut.mutate()} disabled={!ready || previewMut.isPending} className="mt-auto h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:bg-line disabled:text-ink-subtle">
        {previewMut.isPending ? "Checking…" : "Continue"}
      </button>

      <Sheet open={!!preview && !pinOpen} onClose={() => setPreview(null)} title="Review withdrawal">
        {preview && (
          <>
            <p className="mt-3 text-center text-[13px] font-medium text-ink-muted">You&apos;re about to withdraw</p>
            <p className="text-center text-[34px] font-extrabold text-navy">{moneyIn(preview.receiveAmount, preview.currency)}</p>
            <dl className="mt-4 space-y-3 rounded-[16px] bg-surface p-4 text-[13.5px]">
              <div>
                <dt className="text-[11.5px] font-bold tracking-wide text-ink-subtle">FROM</dt>
                <dd className="font-bold text-navy">AskVest cash balance</dd>
                <dd className="text-[12px] font-medium text-ink-muted">Balance {moneyIn(balance, preview.currency)}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-bold tracking-wide text-ink-subtle">TO</dt>
                <dd className="font-bold text-navy">{account ? bankName(account.display) : "Your bank"}</dd>
                <dd className="text-[12px] font-medium text-ink-muted">{account ? bankRest(account.display) : ""}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3">
                <dt className="font-medium text-ink-muted">Fee</dt>
                <dd className="font-bold text-navy">{moneyIn(preview.fee, preview.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-medium text-ink-muted">Total from your balance</dt>
                <dd className="font-bold text-navy">{moneyIn(preview.total, preview.currency)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-center text-[12px] font-medium text-ink-muted">Withdrawals can&apos;t be cancelled once sent.</p>
            <button onClick={() => setPinOpen(true)} className="mt-4 h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
              Confirm withdrawal
            </button>
            <button onClick={() => setPreview(null)} className="mt-2 h-11 w-full text-[14px] font-bold text-success">
              Edit details
            </button>
          </>
        )}
      </Sheet>

      {preview && pinOpen && (
        <PinSheet
          preview={preview}
          onClose={() => setPinOpen(false)}
          onPlaced={(w) => {
            setPinOpen(false);
            onPlaced(w);
          }}
        />
      )}
    </>
  );
}

// maskedDisplay looks like "Guaranty Trust Bank •••• 4821 · Amara Okafor"
const bankName = (d: string) => d.split(/\s+[•*]{2,}/)[0].trim();
const bankRest = (d: string) => d.slice(bankName(d).length).trim();
const bankInitials = (d: string) =>
  bankName(d)
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();

function PinSheet({ preview, onClose, onPlaced }: { preview: WithdrawPreview; onClose: () => void; onPlaced: (w: Withdrawal) => void }) {
  const [pin, setPin] = useState("");
  const key = useRef<string | null>(null);
  const confirm = useMutation({
    mutationFn: (p: string) => {
      key.current ??= randomId(); // same key on retries of this withdrawal
      return apiPost<Withdrawal>("/api/funding/withdraw/confirm", { previewId: preview.id, pin: p }, key.current);
    },
    onSuccess: onPlaced,
    onError: () => setPin(""),
  });
  const press = (d: string) => {
    if (confirm.isPending) return;
    const next = (pin + d).slice(0, PIN_LENGTH);
    setPin(next);
    if (next.length === PIN_LENGTH) confirm.mutate(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <Sheet open onClose={onClose} title="Enter your PIN">
      <div className="mt-4 flex justify-center gap-3" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`} role="status">
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} className={clsx("size-4 rounded-full border-2", i < pin.length ? "border-navy bg-navy" : "border-ink-subtle")} />
        ))}
      </div>
      <p className="mt-3 min-h-5 text-center text-[13px] font-semibold" role="alert">
        {confirm.isPending ? <span className="text-ink-muted">Confirming…</span> : confirm.isError ? <span className="text-danger">{confirm.error.message}</span> : null}
      </p>
      {confirm.error instanceof ApiError && confirm.error.code === "pin_not_set" ? (
        <Link href="/profile/set-pin?next=/funding/withdraw" className="mx-auto mt-1 block w-fit text-[13.5px] font-bold text-success">
          Create your PIN
        </Link>
      ) : (
        <Link href="/profile/reset-pin?next=/funding/withdraw" className="mx-auto mt-1 block w-fit text-[13.5px] font-bold text-success">
          Forgot PIN?
        </Link>
      )}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} onClick={() => press(d)} className="h-14 rounded-[14px] border border-line text-[22px] font-bold text-navy">
            {d}
          </button>
        ))}
        <span />
        <button onClick={() => press("0")} className="h-14 rounded-[14px] border border-line text-[22px] font-bold text-navy">
          0
        </button>
        <button onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Delete" className="h-14 rounded-[14px] border border-line text-[20px] font-bold text-navy">
          ⌫
        </button>
      </div>
    </Sheet>
  );
}

const STATE_STEP: Record<string, number> = { requested: 1, submitted: 2, completed: 3 };
const time = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : null);

/** Figma "progress", "Withdrawal successful" and "failed". Polls the withdrawal every 3 seconds. */
function Progress({ initial, beneficiary, balance, onRetry }: { initial: Withdrawal; beneficiary: Beneficiary | null; balance: number | null; onRetry: () => void }) {
  const q = useQuery({
    queryKey: ["withdrawal", initial.id],
    queryFn: () => apiGet<Withdrawal>(`/api/funding/withdrawals/${initial.id}`),
    initialData: initial,
    refetchInterval: (query) => (["completed", "failed", "cancelled"].includes(query.state.data?.state ?? "") ? false : 3000),
  });
  const w = q.data;
  const bank = beneficiary ? bankName(beneficiary.display) : "your bank";
  const last4 = beneficiary?.display.match(/(\d{4})/)?.[1];
  const amount = moneyIn(w.receiveAmount, w.currency);

  if (w.state === "completed" || w.state === "failed" || w.state === "cancelled") {
    const ok = w.state === "completed";
    return (
      <main className="flex flex-1 flex-col px-5 pt-8 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className={clsx("mx-auto grid size-[180px] place-items-center rounded-full", ok ? "bg-mint-50" : "bg-danger-50")} aria-hidden="true">
          <div className={clsx("grid size-[88px] place-items-center rounded-full text-[34px] font-extrabold", ok ? "bg-mint text-navy" : "bg-danger text-white")}>{ok ? <CheckIcon className="size-10" /> : "!"}</div>
        </div>
        <h1 className="mt-5 text-center text-[28px] font-extrabold text-navy">{ok ? "Withdrawal successful" : w.state === "cancelled" ? "Withdrawal cancelled" : "Withdrawal failed"}</h1>
        <p className="mt-1 text-center text-[14.5px] font-medium text-ink-muted">
          {ok ? `${amount} is on its way to your ${bank} account.` : "Your money is still in your AskVest balance."}
        </p>
        <dl className="mt-5 space-y-2.5 rounded-[18px] border border-line bg-white p-4 text-[13.5px]">
          <Row k="To" v={`${bank}${last4 ? ` •••• ${last4}` : ""}`} />
          <Row k="Amount" v={amount} />
          <Row k="Fee" v={moneyIn(w.fee, w.currency)} />
          {ok && balance !== null && <Row k="Remaining balance" v={moneyIn(Math.max(0, balance - w.total), w.currency)} />}
          <Row k="Date" v={time(w.completedAt ?? w.failedAt ?? w.requestedAt) ?? ""} />
          <Row k="Transaction ID" v={w.id} />
          {!ok && w.detailCode && <Row k="Reason" v={w.detailCode === "bank_rejected" ? "Bank rejected the transfer" : w.detailCode.replace(/_/g, " ")} />}
          <Row k="Status" v={ok ? "Sent to bank" : w.state === "cancelled" ? "Cancelled" : "Failed"} />
        </dl>
        <div className="mt-auto space-y-3 pt-6">
          {!ok && (
            <button onClick={onRetry} className="h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
              Try again
            </button>
          )}
          {!ok && (
            <Link href="/profile/help" className="grid h-[56px] place-items-center rounded-[16px] border border-line text-[16px] font-bold text-navy">
              Contact support
            </Link>
          )}
          <Link href="/home" className={clsx("grid h-[56px] place-items-center rounded-[16px] text-[16px] font-bold", ok ? "bg-navy text-white" : "text-success")}>
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  const at = STATE_STEP[w.state] ?? 1;
  const steps = [
    { title: "Request received", note: time(w.requestedAt) ?? "Just now" },
    { title: "Processing", note: "Sending to your bank" },
    { title: "Arrives in your account", note: "Pending" },
  ];
  return (
    <main className="flex flex-1 flex-col px-5 pt-8 pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="mx-auto grid size-[150px] place-items-center rounded-full bg-mint-50" aria-hidden="true">
        <div className="grid size-[84px] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#d9fff8,#7ff0dc_60%,#5de9d1)] text-[30px] text-navy">🏦</div>
      </div>
      <h1 className="mt-5 text-center text-[26px] font-extrabold text-navy">Withdrawal in progress</h1>
      <p className="mt-1 text-center text-[14px] font-medium text-ink-muted">We&apos;re sending your money to your bank. You can leave this screen. We&apos;ll notify you when it lands.</p>
      <div className="mt-5 flex items-center justify-between rounded-[16px] border border-line bg-white p-4">
        <div>
          <p className="text-[15px] font-bold text-navy">Withdrawal</p>
          <p className="text-[12.5px] font-medium text-ink-muted">{last4 ? `•••• ${last4}` : bank}</p>
        </div>
        <div className="text-right">
          <p className="text-[17px] font-extrabold text-navy">{amount}</p>
          <p className="text-[12px] font-medium text-ink-muted">Amount</p>
        </div>
      </div>
      <ol className="mt-4 rounded-[16px] border border-line bg-white p-4" aria-label="Progress">
        {steps.map((s, i) => {
          const done = i < at;
          const current = i === at;
          return (
            <li key={s.title} className="flex items-center gap-3 py-2">
              <span className={clsx("grid size-7 place-items-center rounded-full border-2", done ? "border-teal bg-teal text-white" : current ? "border-teal" : "border-line")} aria-hidden="true">
                {done ? <CheckIcon className="size-4" /> : current ? <span className="size-2.5 animate-pulse rounded-full bg-teal" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-bold text-navy">{s.title}</span>
                <span className="block text-[12px] font-medium text-ink-muted">{s.note}</span>
              </span>
              <span className={clsx("rounded-full px-2.5 py-0.5 text-[11.5px] font-bold", done ? "bg-mint-50 text-success" : current ? "bg-surface text-navy" : "bg-amber-50 text-amber-700")}>
                {done ? "Completed" : current ? "In progress" : "Pending"}
              </span>
            </li>
          );
        })}
      </ol>
      <Link href="/home" className="mt-auto grid h-[56px] place-items-center rounded-[16px] border border-line text-[16px] font-bold text-navy">
        Back to home
      </Link>
    </main>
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
