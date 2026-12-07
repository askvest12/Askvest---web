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
import type { BankInstruction, CryptoAsset, CryptoDepositAddress, CryptoNetwork, DepositSetup } from "@/lib/home-types";
import { ChevronRightIcon, DollarIcon, SearchIcon, WalletIcon } from "./nav-icons";
import { AssetLogo, ScreenHeader } from "./ui";
import { moneyIn } from "./format";

type Step =
  | { kind: "choose" }
  | { kind: "crypto" }
  | { kind: "network"; asset: CryptoAsset }
  | { kind: "wallet"; asset: CryptoAsset; network: CryptoNetwork }
  | { kind: "currency" }
  | { kind: "bank"; currency: string };

/**
 * Deposit (Figma: Deposit sheet, Deposit Crypto, Deposit address).
 * Crypto: pick a token (GET /deposits/crypto/assets), then a network, then the
 * address for that pair (GET /real/deposits/crypto/address). Crypto arrives as
 * USD cash at the backend's rate.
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

  const back = () =>
    setStep(
      step.kind === "wallet"
        ? step.asset.networks.filter((n) => n.enabled).length > 1
          ? { kind: "network", asset: step.asset }
          : { kind: "crypto" }
        : step.kind === "network"
          ? { kind: "crypto" }
          : step.kind === "bank"
            ? { kind: "currency" }
            : { kind: "choose" },
    );
  const pickAsset = (asset: CryptoAsset) => {
    const live = asset.networks.filter((n) => n.enabled);
    setStep(live.length === 1 ? { kind: "wallet", asset, network: live[0] } : { kind: "network", asset });
  };
  const title = step.kind === "wallet" ? `Deposit ${step.asset.symbol}` : step.kind === "crypto" || step.kind === "network" ? "Deposit Crypto" : step.kind === "currency" || step.kind === "bank" ? "Deposit Currency" : "Deposit";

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
          <Choice
            icon={<WalletIcon className="size-5" />}
            title="Deposit Crypto"
            note="Arrives as USD in your cash balance"
            onClick={() => setStep({ kind: "crypto" })}
            disabled={setup.data.assets.length === 0}
            disabledNote={setup.data.crypto === "verification_required" ? "Verify your identity first" : undefined}
          />
          <Choice icon={<DollarIcon className="size-5" />} title="Deposit Currency" note="Bank transfer to your AskVest account" onClick={() => setStep({ kind: "currency" })} disabled={setup.data.currencies.length === 0} />
        </ul>
      ) : step.kind === "crypto" ? (
        <TokenList assets={setup.data.assets} onPick={pickAsset} />
      ) : step.kind === "network" ? (
        <>
          <p className="mt-4 text-[13.5px] font-medium text-ink-muted">Choose the network you&apos;re sending {step.asset.symbol} on. It must match the wallet or exchange you send from.</p>
          <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
            {step.asset.networks
              .filter((n) => n.enabled)
              .map((n) => (
                <li key={n.chainId}>
                  <button onClick={() => setStep({ kind: "wallet", asset: step.asset, network: n })} className="flex w-full items-center gap-3 py-3.5 text-left">
                    <span className="grid size-10 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
                      <WalletIcon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-navy">{n.name}</span>
                      <span className="block truncate text-[12px] font-medium text-ink-muted">
                        Min {n.minDeposit} {step.asset.symbol} · {n.eta}
                      </span>
                    </span>
                    <ChevronRightIcon className="size-5 text-ink-subtle" />
                  </button>
                </li>
              ))}
          </ul>
        </>
      ) : step.kind === "wallet" ? (
        <WalletAddress asset={step.asset} network={step.network} onChange={back} />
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

function Choice({ icon, title, note, onClick, disabled, disabledNote }: { icon: React.ReactNode; title: string; note: string; onClick: () => void; disabled?: boolean; disabledNote?: string }) {
  return (
    <li>
      <button onClick={onClick} disabled={disabled} className="flex w-full items-center gap-3 rounded-[16px] border border-line bg-white p-4 text-left disabled:opacity-50">
        <span className="grid size-11 place-items-center rounded-full bg-surface text-navy" aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-bold text-navy">{title}</span>
          <span className="block text-[12.5px] font-medium text-ink-muted">{disabled ? (disabledNote ?? "Not available yet") : note}</span>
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

/** Figma "Deposit crypto": searchable token list. Rows show the backend's USD price. */
function TokenList({ assets, onPick }: { assets: CryptoAsset[]; onPick: (a: CryptoAsset) => void }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const list = assets.filter((a) => !needle || a.symbol.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle));
  return (
    <>
      <label className="mt-4 flex h-12 items-center gap-2 rounded-[14px] border border-line bg-white px-3.5 focus-within:border-mint-600">
        <SearchIcon className="size-5 text-ink-subtle" />
        <span className="sr-only">Search for tokens</span>
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 30))} placeholder="Search for tokens" className="w-full bg-transparent text-[14.5px] font-medium text-navy outline-none placeholder:text-ink-subtle" />
      </label>
      {list.length === 0 ? (
        <p className="mt-6 text-center text-[14px] font-medium text-ink-muted">{needle ? "No tokens match that search." : "No tokens can be deposited right now."}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
          {list.map((a) => (
            <li key={a.symbol}>
              <button onClick={() => onPick(a)} className="flex w-full items-center gap-3 py-3 text-left">
                <AssetLogo logo={a.icon} symbol={a.symbol} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-navy">{a.symbol}</span>
                  <span className="block truncate text-[12px] font-medium text-ink-muted">{a.name}</span>
                </span>
                {a.priceUsd !== null && <span className="text-[13.5px] font-bold text-navy">{moneyIn(a.priceUsd, "USD")}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function WalletAddress({ asset, network, onChange }: { asset: CryptoAsset; network: CryptoNetwork; onChange: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const q = useQuery({
    queryKey: ["deposit-address", asset.symbol, network.chainId],
    queryFn: () => apiGet<CryptoDepositAddress>(`/api/funding/deposit/crypto?${new URLSearchParams({ asset: asset.symbol, network: network.chainId })}`),
    staleTime: Infinity,
  });
  const wallet = q.data;
  useEffect(() => {
    if (!wallet) return;
    let live = true;
    QRCode.toDataURL(wallet.qrValue, { margin: 1, width: 440, color: { dark: "#03193d", light: "#ffffff" } })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(null));
    return () => {
      live = false;
    };
  }, [wallet]);

  return (
    <>
      <div className="mt-4 flex items-center gap-3 rounded-[16px] border border-line bg-white p-3.5">
        <AssetLogo logo={asset.icon} symbol={asset.symbol} className="size-10" />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-medium text-ink-muted">Network</span>
          <span className="block truncate text-[15px] font-bold text-navy">{network.name}</span>
        </span>
        <button onClick={onChange} className="text-[13.5px] font-bold text-success">
          Change
        </button>
      </div>

      {q.isError ? (
        <p role="alert" className="mt-5 text-[14px] font-semibold text-danger">
          {q.error.message}
        </p>
      ) : !wallet ? (
        <div aria-busy="true" aria-label="Loading" className="mt-4 h-72 animate-pulse rounded-[18px] bg-surface" />
      ) : (
        <>
          <div className="mt-4 flex flex-col items-center rounded-[18px] border border-line bg-white p-5">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated locally as a data URL
              <img src={qr} alt={`QR code for your ${asset.symbol} deposit address on ${network.name}`} className="size-[200px]" />
            ) : (
              <div className="size-[200px] animate-pulse rounded-[12px] bg-surface" aria-hidden="true" />
            )}
            <p className="mt-3 text-[13px] font-medium text-ink-muted">
              Scan to send {asset.symbol} on {network.name}
            </p>
          </div>

          <div className="mt-4 rounded-[16px] border border-line bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-ink-muted">Your {asset.symbol} deposit address</p>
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
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="font-medium text-ink-muted">Minimum deposit</dt>
                <dd className="font-bold text-navy">
                  {wallet.minDeposit} {wallet.asset}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-medium text-ink-muted">Arrives in</dt>
                <dd className="font-bold text-navy">{wallet.eta}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 rounded-[14px] bg-surface-mint p-3.5 text-[12.5px] font-medium text-navy">
            <p className="flex items-center gap-1.5 font-bold">
              <InfoIcon className="size-4" /> Deposit info
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>
                Only send {wallet.asset} on {wallet.networkName}. Anything else sent here may be lost.
              </li>
              {wallet.memo && <li>Always include the memo, or the deposit can&apos;t be matched to your account.</li>}
              <li>Below the minimum, the deposit is held for review instead of credited.</li>
              <li>It&apos;s converted to USD in your cash balance after {wallet.confirmations} network confirmation{wallet.confirmations === 1 ? "" : "s"}.</li>
              {wallet.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </>
      )}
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
