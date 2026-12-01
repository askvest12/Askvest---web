"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import QRCode from "qrcode";
import { useMutation, useQuery } from "@tanstack/react-query";
import { InfoIcon } from "@/components/ui/feedback";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import type { BankInstruction, CryptoWallet, DepositSetup } from "@/lib/home-types";
import { ChevronRightIcon, DollarIcon, WalletIcon } from "./nav-icons";
import { ScreenHeader } from "./ui";

type Step = { kind: "choose" } | { kind: "crypto" } | { kind: "wallet"; wallet: CryptoWallet } | { kind: "currency" } | { kind: "bank"; currency: string };

/**
 * Deposit (Figma: Deposit sheet, Deposit Crypto, Deposit address).
 * Crypto addresses come from GET /real/wallets, one per supported chain.
 * Bank transfer details come from POST /real/funding/accounts per currency.
 */
export function DepositScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "choose" });
  const setup = useQuery({
    queryKey: ["deposit-setup"],
    queryFn: () => apiGet<DepositSetup>("/api/funding/deposit"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = setup.error instanceof ApiError && setup.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/home");
  }, [signedOut, router]);

  const back = () => setStep(step.kind === "wallet" ? { kind: "crypto" } : step.kind === "bank" ? { kind: "currency" } : { kind: "choose" });
  const title = step.kind === "wallet" ? "Deposit crypto" : step.kind === "crypto" ? "Deposit Crypto" : step.kind === "currency" || step.kind === "bank" ? "Deposit Currency" : "Deposit";

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      {step.kind === "choose" ? (
        <ScreenHeader title={title} />
      ) : (
        <header className="relative flex h-12 items-center justify-center">
          <button onClick={back} aria-label="Back" className="absolute left-0 grid size-11 place-items-center rounded-full border border-line text-navy">
            ←
          </button>
          <h1 className="text-[18px] font-extrabold text-navy">{title}</h1>
        </header>
      )}

      {setup.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-5 h-40 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : setup.isError ? (
        <p role="alert" className="mt-5 text-[14px] font-semibold text-danger">
          {setup.error.message}
        </p>
      ) : !setup.data.available ? (
        <NotYet />
      ) : step.kind === "choose" ? (
        <ul className="mt-5 space-y-3">
          <Choice icon={<WalletIcon className="size-5" />} title="Deposit Crypto" note="Send from another wallet or exchange" onClick={() => setStep({ kind: "crypto" })} disabled={setup.data.wallets.length === 0} />
          <Choice icon={<DollarIcon className="size-5" />} title="Deposit Currency" note="Bank transfer to your AskVest account" onClick={() => setStep({ kind: "currency" })} disabled={setup.data.currencies.length === 0} />
        </ul>
      ) : step.kind === "crypto" ? (
        <>
          <p className="mt-4 text-[13.5px] font-medium text-ink-muted">Choose the network you&apos;re sending from.</p>
          <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
            {setup.data.wallets.map((w) => (
              <li key={w.chainId}>
                <button onClick={() => setStep({ kind: "wallet", wallet: w })} className="flex w-full items-center gap-3 py-3.5 text-left">
                  <span className="grid size-10 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
                    <WalletIcon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-navy">{w.network}</span>
                    <span className="block truncate text-[12px] font-medium text-ink-muted">{w.chainId}</span>
                  </span>
                  <ChevronRightIcon className="size-5 text-ink-subtle" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : step.kind === "wallet" ? (
        <WalletAddress wallet={step.wallet} onChange={() => setStep({ kind: "crypto" })} />
      ) : step.kind === "currency" ? (
        <>
          <p className="mt-4 text-[13.5px] font-medium text-ink-muted">Which currency are you sending?</p>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {setup.data.currencies.map((c) => (
              <li key={c}>
                <button onClick={() => setStep({ kind: "bank", currency: c })} className="flex h-14 w-full items-center justify-center rounded-[14px] border border-line bg-white text-[16px] font-extrabold text-navy">
                  {c}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <BankDetails currency={step.currency} existing={setup.data.accounts.find((a) => a.currency === step.currency) ?? null} />
      )}
    </main>
  );
}

function Choice({ icon, title, note, onClick, disabled }: { icon: React.ReactNode; title: string; note: string; onClick: () => void; disabled?: boolean }) {
  return (
    <li>
      <button onClick={onClick} disabled={disabled} className="flex w-full items-center gap-3 rounded-[16px] border border-line bg-white p-4 text-left disabled:opacity-50">
        <span className="grid size-11 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-bold text-navy">{title}</span>
          <span className="block text-[12.5px] font-medium text-ink-muted">{disabled ? "Not available yet" : note}</span>
        </span>
        <ChevronRightIcon className="size-5 text-ink-subtle" />
      </button>
    </li>
  );
}

function NotYet() {
  return (
    <div className="mt-6 rounded-[var(--radius-card)] border border-line p-5">
      <p className="text-[16px] font-bold text-navy">Verify your identity to add money</p>
      <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Deposits are for real money accounts. Finish setting up on Home first.</p>
      <Link href="/home" className="mt-4 inline-block text-[14px] font-bold text-success">
        Go to Home
      </Link>
    </div>
  );
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };
  return { copied, copy };
}

function WalletAddress({ wallet, onChange }: { wallet: CryptoWallet; onChange: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(wallet.address, { margin: 1, width: 440, color: { dark: "#03193d", light: "#ffffff" } })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(null));
    return () => {
      live = false;
    };
  }, [wallet.address]);

  return (
    <>
      <div className="mt-4 flex items-center gap-3 rounded-[16px] border border-line bg-white p-3.5">
        <span className="grid size-10 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
          <WalletIcon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-medium text-ink-muted">Network</span>
          <span className="block truncate text-[15px] font-bold text-navy">{wallet.network}</span>
        </span>
        <button onClick={onChange} className="text-[13.5px] font-bold text-success">
          Change
        </button>
      </div>

      <div className="mt-4 flex flex-col items-center rounded-[18px] border border-line bg-white p-5">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element -- generated locally as a data URL
          <img src={qr} alt={`QR code for your ${wallet.network} deposit address`} className="size-[200px]" />
        ) : (
          <div className="size-[200px] animate-pulse rounded-[12px] bg-surface" aria-hidden="true" />
        )}
        <p className="mt-3 text-[13px] font-medium text-ink-muted">Scan to deposit on {wallet.network}</p>
      </div>

      <div className="mt-4 rounded-[16px] border border-line bg-white p-4">
        <div className="flex items-center justify-between">
          <p className="text-[12.5px] font-medium text-ink-muted">Your deposit address</p>
          <button onClick={() => copy("address", wallet.address)} className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-bold text-navy">
            {copied === "address" ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="mt-1.5 font-mono text-[14px] leading-snug font-bold break-all text-navy">{wallet.address}</p>
        {wallet.memo && (
          <>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-ink-muted">Memo (required)</p>
              <button onClick={() => copy("memo", wallet.memo!)} className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-bold text-navy">
                {copied === "memo" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1.5 font-mono text-[14px] font-bold break-all text-navy">{wallet.memo}</p>
          </>
        )}
      </div>

      <div className="mt-4 rounded-[14px] bg-surface-mint p-3.5 text-[12.5px] font-medium text-navy">
        <p className="flex items-center gap-1.5 font-bold">
          <InfoIcon className="size-4" /> Deposit info
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5">
          <li>Only send supported assets on the {wallet.network} network. Anything sent on another network is lost.</li>
          {wallet.memo && <li>Always include the memo, or the deposit can&apos;t be matched to your account.</li>}
          <li>Funds appear in your AskVest account after network confirmation.</li>
        </ul>
      </div>
    </>
  );
}

function BankDetails({ currency, existing }: { currency: string; existing: BankInstruction | null }) {
  const [key] = useState(randomId);
  const { copied, copy } = useCopy();
  const create = useMutation({ mutationFn: () => apiPost<BankInstruction>("/api/funding/deposit", { currency }, key) });
  const { mutate } = create;
  useEffect(() => {
    if (!existing) mutate();
  }, [existing, mutate]);
  const info = existing ?? create.data;

  return (
    <>
      <p className="mt-4 text-[13.5px] font-medium text-ink-muted">Send {currency} by bank transfer to these details. Transfers from accounts in your name only.</p>
      {create.isError ? (
        <p role="alert" className="mt-3 text-[13.5px] font-semibold text-danger">
          {create.error.message}
        </p>
      ) : !info ? (
        <div aria-busy="true" aria-label="Loading" className="mt-3 h-40 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : (
        <dl className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
          {info.fields.map((f) => (
            <div key={f.label} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <dt className="text-[12px] font-medium text-ink-muted">{f.label}</dt>
                <dd className={clsx("text-[15px] font-bold break-all text-navy", /number|reference|iban/i.test(f.label) && "font-mono")}>{f.value}</dd>
              </div>
              <button onClick={() => copy(f.label, f.value)} className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-bold text-navy">
                {copied === f.label ? "Copied" : "Copy"}
              </button>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-3 flex gap-2 text-[12.5px] font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        We&apos;ll notify you when the money arrives.
      </p>
    </>
  );
}
