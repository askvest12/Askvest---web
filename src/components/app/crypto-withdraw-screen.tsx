"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InfoIcon } from "@/components/ui/feedback";
import { CheckIcon } from "@/components/ui/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import { canonicalAddress, familyName, shortAddress } from "@/lib/crypto-address";
import type { CryptoWithdrawal, CryptoWithdrawSetup, WithdrawableToken, WithdrawAddress } from "@/lib/home-types";
import { SearchIcon } from "./nav-icons";
import { AssetLogo, ScreenHeader, Sheet } from "./ui";
import { PinSheet } from "./pin-sheet";
import { moneyIn } from "./format";

const FORGOT = "/profile/reset-pin?next=/funding/withdraw/crypto";
const qty = (n: number, decimals = 6) => new Intl.NumberFormat("en-US", { maximumFractionDigits: Math.min(decimals, 8) }).format(n);

/**
 * Withdraw Crypto (Figma: Withdraw crypto, withdraw, error, review, PIN, submitted).
 * Sends a tokenized holding to an external wallet on the token's own chain.
 *   1. New address: PIN step-up, then POST /real/withdrawal-addresses (screened, may cool off)
 *   2. POST /real/withdrawals/previews -> fee and amount received
 *   3. Review, PIN, POST /real/withdrawals; then poll until submitted / completed
 */
export function CryptoWithdrawScreen() {
  const router = useRouter();
  const setup = useQuery({
    queryKey: ["crypto-withdraw-setup"],
    queryFn: () => apiGet<CryptoWithdrawSetup>("/api/funding/crypto-withdraw"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = setup.error instanceof ApiError && setup.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/funding/withdraw/crypto");
  }, [signedOut, router]);

  const [token, setToken] = useState<WithdrawableToken | null>(null);
  const [placed, setPlaced] = useState<{ w: CryptoWithdrawal; token: WithdrawableToken } | null>(null);
  if (placed) return <Submitted initial={placed.w} token={placed.token} />;

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      {token ? (
        <header className="relative flex h-12 items-center justify-center">
          <button onClick={() => setToken(null)} aria-label="Back" className="absolute left-0 grid size-11 place-items-center rounded-full border border-line text-navy">
            ←
          </button>
          <h1 className="text-[18px] font-extrabold text-navy">Withdraw Crypto</h1>
        </header>
      ) : (
        <ScreenHeader title="Withdraw Crypto" />
      )}
      {setup.isPending ? (
        <div aria-busy="true" aria-label="Loading" className="mt-5 h-60 animate-pulse rounded-[var(--radius-card)] bg-surface" />
      ) : setup.isError ? (
        <p role="alert" className="mt-5 text-[14px] font-semibold text-danger">
          {setup.error.message}
        </p>
      ) : !setup.data.available ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line p-5">
          <p className="text-[16px] font-bold text-navy">Verify your identity to withdraw</p>
          <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Withdrawals are for real money accounts. Finish setting up on Home first.</p>
          <Link href="/home" className="mt-4 inline-block text-[14px] font-bold text-success">
            Go to Home
          </Link>
        </div>
      ) : token ? (
        <Form token={token} addresses={setup.data.addresses.filter((a) => a.chainId === token.chainId)} onPlaced={(w) => setPlaced({ w, token })} />
      ) : (
        <TokenList tokens={setup.data.tokens} onPick={setToken} />
      )}
    </main>
  );
}

function TokenList({ tokens, onPick }: { tokens: WithdrawableToken[]; onPick: (t: WithdrawableToken) => void }) {
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const list = tokens.filter((t) => !needle || t.symbol.toLowerCase().includes(needle) || t.name.toLowerCase().includes(needle));
  const pick = tokens.find((t) => t.tokenId === chosen) ?? null;

  if (tokens.length === 0) {
    return (
      <div className="mt-6 rounded-[var(--radius-card)] border border-line p-5">
        <p className="text-[16px] font-bold text-navy">Nothing to withdraw yet</p>
        <p className="mt-1 text-[13.5px] font-medium text-ink-muted">Only tokenized holdings that allow transfers out can be sent to an external wallet. Cash goes out by bank transfer.</p>
        <Link href="/funding/withdraw" className="mt-4 inline-block text-[14px] font-bold text-success">
          Withdraw by bank transfer
        </Link>
      </div>
    );
  }
  return (
    <>
      <label className="mt-4 flex h-12 items-center gap-2 rounded-[14px] border border-line bg-white px-3.5 focus-within:border-mint-600">
        <SearchIcon className="size-5 text-ink-subtle" />
        <span className="sr-only">Search for tokens</span>
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 30))} placeholder="Search for tokens" className="w-full bg-transparent text-[14.5px] font-medium text-navy outline-none placeholder:text-ink-subtle" />
      </label>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-white" role="radiogroup" aria-label="Token">
        {list.map((t) => (
          <div key={t.tokenId}>
            <button role="radio" aria-checked={chosen === t.tokenId} onClick={() => setChosen(t.tokenId)} className={clsx("flex w-full items-center gap-3 px-4 py-3 text-left", chosen === t.tokenId && "bg-mint-50")}>
              <AssetLogo logo={t.logo} symbol={t.symbol} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-navy">{t.symbol}</span>
                <span className="block truncate text-[12px] font-medium text-ink-muted">{t.network}</span>
              </span>
              <span className="text-right">
                {t.price !== null && <span className="block text-[14px] font-bold text-navy">{moneyIn(t.available * t.price, "USD")}</span>}
                <span className="block text-[11.5px] font-medium text-ink-muted">
                  {qty(t.available, t.decimals)} {t.symbol}
                </span>
              </span>
            </button>
          </div>
        ))}
        {list.length === 0 && <div className="px-4 py-6 text-center text-[14px] font-medium text-ink-muted">No tokens match that search.</div>}
      </div>
      <button onClick={() => pick && onPick(pick)} disabled={!pick} className="mt-auto h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:bg-line disabled:text-ink-subtle">
        Continue
      </button>
    </>
  );
}

const CHIPS = [10, 25, 50, 75];
const noop = () => () => {};

function Form({ token, addresses, onPlaced }: { token: WithdrawableToken; addresses: WithdrawAddress[]; onPlaced: (w: CryptoWithdrawal) => void }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [touched, setTouched] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Camera scan only where the browser can decode QR codes; false while prerendering.
  const canScan = useSyncExternalStore(noop, () => "BarcodeDetector" in window && !!navigator.mediaDevices, () => false);
  const [preview, setPreview] = useState<CryptoWithdrawal | null>(null);
  const [pinFor, setPinFor] = useState<"address" | "withdraw" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const previewKey = useRef<string | null>(null);
  const addressKey = useRef<string | null>(null);
  const confirmKey = useRef<string | null>(null);

  const value = Number(amount) || 0;
  const canonical = address.trim() ? canonicalAddress(token.chainId, address) : null;
  const addressError = touched && address.trim() && !canonical ? `This isn't a valid ${familyName(token.chainId)} address.` : null;
  const saved = canonical ? addresses.find((a) => a.address === canonical) : undefined;
  const tooHigh = value > token.available;
  const ready = value > 0 && !tooHigh && !!canonical;

  const setFraction = (pct: number) => {
    const raw = (token.available * pct) / 100;
    const factor = 10 ** Math.min(token.decimals, 8);
    setAmount(String(Math.floor(raw * factor) / factor));
  };

  const previewMut = useMutation({
    mutationFn: (addressId: string) => {
      previewKey.current = randomId(); // each Continue prices a fresh preview
      return apiPost<CryptoWithdrawal>("/api/funding/crypto-withdraw/preview", { tokenId: token.tokenId, addressId, quantity: amount }, previewKey.current);
    },
    onSuccess: setPreview,
  });

  const addAddress = useMutation({
    mutationFn: (pin: string) => {
      addressKey.current ??= randomId();
      return apiPost<WithdrawAddress>("/api/funding/crypto-withdraw/address", { chainId: token.chainId, address: canonical, pin }, addressKey.current);
    },
    onSuccess: (a) => {
      addressKey.current = null;
      setPinFor(null);
      qc.invalidateQueries({ queryKey: ["crypto-withdraw-setup"] });
      if (a.state === "active") previewMut.mutate(a.id);
      else setNotice(coolingNote(a.activeFrom));
    },
  });

  const confirm = useMutation({
    mutationFn: (pin: string) => {
      confirmKey.current ??= randomId(); // same key on retries of this withdrawal
      return apiPost<CryptoWithdrawal>("/api/funding/crypto-withdraw/confirm", { previewId: preview!.id, pin }, confirmKey.current);
    },
    onSuccess: (w) => {
      setPinFor(null);
      onPlaced(w);
    },
  });

  const onContinue = () => {
    setTouched(true);
    setNotice(null);
    if (!ready) return;
    if (saved?.state === "active") previewMut.mutate(saved.id);
    else if (saved) setNotice(coolingNote(saved.activeFrom));
    else setPinFor("address");
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setAddress(text.trim().slice(0, 128));
      setTouched(true);
    } catch {
      /* clipboard blocked: the field still accepts a normal paste */
    }
  };

  return (
    <>
      <div className="mt-4 flex items-center gap-3 rounded-[16px] border border-line bg-white p-3.5">
        <AssetLogo logo={token.logo} symbol={token.symbol} className="size-10" />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-medium text-ink-muted">Network</span>
          <span className="block truncate text-[15px] font-bold text-navy">{token.network}</span>
        </span>
      </div>

      <label htmlFor="cw-amount" className="mt-4 block text-[13px] font-semibold text-ink">
        Amount
      </label>
      <div className={clsx("mt-2 rounded-[16px] border bg-white p-4 focus-within:border-mint-600", tooHigh ? "border-danger" : "border-line")}>
        <div className="flex items-center gap-2">
          <input
            id="cw-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              const v = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
              const [w, f = null] = v.split(".");
              setAmount(f === null ? w.slice(0, 12) : `${w.slice(0, 12)}.${f.slice(0, Math.min(token.decimals, 8))}`);
            }}
            placeholder="0.00"
            className="min-w-0 flex-1 bg-transparent text-[28px] font-extrabold text-navy outline-none placeholder:text-ink-subtle"
          />
          <span className="rounded-full bg-surface px-3 py-1 text-[13px] font-bold text-navy">{token.symbol}</span>
        </div>
        <p className={clsx("mt-1 text-[12px] font-medium", tooHigh ? "text-danger" : "text-ink-muted")}>
          {tooHigh ? "That's more than you have available." : `${token.price !== null && value > 0 ? `≈ ${moneyIn(value * token.price, "USD")} · ` : ""}Available ${qty(token.available, token.decimals)} ${token.symbol}`}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {CHIPS.map((p) => (
          <button key={p} onClick={() => setFraction(p)} className="h-10 rounded-full border border-line text-[13px] font-bold text-navy">
            {p}%
          </button>
        ))}
        <button onClick={() => setFraction(100)} className="h-10 rounded-full border border-line text-[13px] font-bold text-navy">
          Max
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <label htmlFor="cw-address" className="text-[13px] font-semibold text-ink">
          Recipient address
        </label>
        <span className="flex gap-2">
          <button onClick={paste} className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-bold text-navy">
            Paste
          </button>
          {canScan && (
            <button onClick={() => setScanning(true)} className="rounded-full bg-surface px-3 py-1 text-[12.5px] font-bold text-navy">
              Scan
            </button>
          )}
        </span>
      </div>
      <textarea
        id="cw-address"
        value={address}
        onChange={(e) => setAddress(e.target.value.replace(/\s/g, "").slice(0, 128))}
        onBlur={() => setTouched(true)}
        rows={2}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={`${token.network} address`}
        aria-invalid={!!addressError}
        aria-describedby="cw-address-msg"
        className={clsx("mt-2 w-full resize-none rounded-[16px] border p-3.5 font-mono text-[13.5px] font-semibold break-all text-navy outline-none", addressError ? "border-danger bg-danger-50/40" : "border-line bg-white focus:border-mint-600")}
      />
      <p id="cw-address-msg" className={clsx("mt-1 min-h-4 text-[12px] font-medium", addressError ? "text-danger" : "text-ink-muted")} role={addressError ? "alert" : undefined}>
        {addressError ?? (saved ? (saved.state === "active" ? "Saved address" : "Saved address, not ready yet") : canonical ? "New address: you'll confirm it with your PIN." : "")}
      </p>
      {addresses.length > 0 && !address && (
        <ul className="mt-1 flex flex-wrap gap-2" aria-label="Saved addresses">
          {addresses.map((a) => (
            <li key={a.id}>
              <button onClick={() => setAddress(a.address)} className="rounded-full border border-line px-3 py-1 font-mono text-[12px] font-semibold text-navy">
                {a.label ?? shortAddress(a.address)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 flex gap-2 rounded-[14px] bg-surface-mint p-3.5 text-[12.5px] font-medium text-navy">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        Make sure the address is on {token.network} to avoid loss of funds. The network fee is shown before you confirm.
      </p>

      {(notice || previewMut.isError) && (
        <p role="alert" className={clsx("mt-3 text-center text-[13px] font-semibold", notice ? "text-navy" : "text-danger")}>
          {notice ?? previewMut.error?.message}
        </p>
      )}
      <button onClick={onContinue} disabled={!ready || previewMut.isPending} className="mt-auto h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white disabled:bg-line disabled:text-ink-subtle">
        {previewMut.isPending ? "Checking…" : "Continue"}
      </button>

      <Sheet open={!!preview && !pinFor} onClose={() => setPreview(null)} title="Review withdrawal">
        {preview && (
          <>
            <div className="mt-3 flex flex-col items-center">
              <AssetLogo logo={token.logo} symbol={token.symbol} className="size-12" />
              <p className="mt-2 text-[30px] font-extrabold text-navy">
                {qty(preview.gross, token.decimals)} {token.symbol}
              </p>
              {token.price !== null && <p className="text-[13px] font-medium text-ink-muted">≈ {moneyIn(preview.gross * token.price, "USD")}</p>}
            </div>
            <dl className="mt-4 space-y-2.5 rounded-[16px] bg-surface p-4 text-[13.5px]">
              <Row k="From" v="AskVest wallet" />
              <Row k="To" v={shortAddress(preview.address)} mono />
              <Row k="Network" v={token.network} />
              <Row k="Network fee" v={`${qty(preview.fee, token.decimals)} ${token.symbol}`} />
              <div className="flex justify-between border-t border-line pt-2.5">
                <dt className="font-medium text-ink-muted">They receive</dt>
                <dd className="font-extrabold text-navy">
                  {qty(preview.net, token.decimals)} {token.symbol}
                </dd>
              </div>
            </dl>
            <p className="mt-3 flex gap-2 rounded-[14px] bg-amber-50 p-3 text-[12.5px] font-medium text-amber-800">
              <InfoIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                <strong className="block font-bold">Crypto withdrawals can&apos;t be reversed.</strong>
                Check the address and network.
              </span>
            </p>
            <button onClick={() => setPinFor("withdraw")} className="mt-4 h-[56px] w-full rounded-[16px] bg-navy text-[16px] font-bold text-white">
              Confirm withdrawal
            </button>
            <button onClick={() => setPreview(null)} className="mt-2 h-11 w-full text-[14px] font-bold text-success">
              Edit details
            </button>
          </>
        )}
      </Sheet>

      {pinFor === "address" && (
        <PinSheet
          title="Confirm new address"
          note={`Enter your PIN to save ${shortAddress(canonical ?? "")} for ${token.network} withdrawals.`}
          pending={addAddress.isPending || previewMut.isPending}
          error={addAddress.error?.message ?? null}
          errorCode={addAddress.error instanceof ApiError ? addAddress.error.code : null}
          onSubmit={(pin) => addAddress.mutate(pin)}
          onClose={() => setPinFor(null)}
          forgotHref={FORGOT}
        />
      )}
      {pinFor === "withdraw" && preview && (
        <PinSheet pending={confirm.isPending} error={confirm.error?.message ?? null} errorCode={confirm.error instanceof ApiError ? confirm.error.code : null} onSubmit={(pin) => confirm.mutate(pin)} onClose={() => setPinFor(null)} forgotHref={FORGOT} />
      )}
      {scanning && (
        <QrScanner
          onClose={() => setScanning(false)}
          onResult={(text) => {
            setScanning(false);
            setAddress(addressFromQr(text).slice(0, 128));
            setTouched(true);
          }}
        />
      )}
    </>
  );
}

function coolingNote(activeFrom: string | null) {
  const at = activeFrom ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(activeFrom)) : null;
  return `Address saved. For your safety, new addresses can be used ${at ? `from ${at}` : "after a short wait"}.`;
}

/** Wallet QR codes are often URIs ("ethereum:0x..@1?value=", "web+stellar:pay?destination=G..."). Keep just the address. */
function addressFromQr(text: string) {
  const t = text.trim();
  const dest = t.match(/[?&]destination=([A-Z2-7]{56})/);
  if (dest) return dest[1];
  return t.replace(/^[a-z+]+:/i, "").split(/[?@/]/)[0];
}

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Camera QR scan with the browser's BarcodeDetector (Chrome on Android). Shown only where it exists. */
function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let live = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!live || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        const detector = new Ctor({ formats: ["qr_code"] });
        timer = setInterval(async () => {
          if (!video.current) return;
          const codes = await detector.detect(video.current).catch(() => []);
          if (codes[0]?.rawValue && live) onResult(codes[0].rawValue);
        }, 400);
      } catch {
        if (live) setError("Camera not available. Paste the address instead.");
      }
    })();
    return () => {
      live = false;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);
  return (
    <Sheet open onClose={onClose} title="Scan address">
      {error ? (
        <p role="alert" className="mt-4 text-[14px] font-semibold text-danger">
          {error}
        </p>
      ) : (
        <video ref={video} muted playsInline className="mt-4 aspect-square w-full rounded-[16px] bg-navy object-cover" aria-label="Camera preview" />
      )}
    </Sheet>
  );
}

const DONE = ["completed", "failed", "cancelled"];
const STATUS: Record<string, string> = { requested: "Requested", submitting: "Submitting", submitted: "Submitted", completed: "Completed", failed: "Failed", cancelled: "Cancelled", needs_reconciliation: "Under review" };

/** Figma "Withdrawal submitted". Polls until the transfer completes or fails. */
function Submitted({ initial, token }: { initial: CryptoWithdrawal; token: WithdrawableToken }) {
  const q = useQuery({
    queryKey: ["crypto-withdrawal", initial.id],
    queryFn: () => apiGet<CryptoWithdrawal>(`/api/funding/crypto-withdraw/${initial.id}`),
    initialData: initial,
    refetchInterval: (query) => (DONE.includes(query.state.data?.state ?? "") ? false : 4000),
  });
  const w = q.data;
  const failed = w.state === "failed" || w.state === "cancelled";
  const [copied, setCopied] = useState(false);
  const amount = `${qty(w.gross, token.decimals)} ${token.symbol}`;

  const share = async () => {
    const text = `AskVest withdrawal: ${amount} to ${w.address} on ${token.network}.${w.txHash ? ` Transaction: ${w.txHash}` : ""}`;
    try {
      if (navigator.share) await navigator.share({ title: "AskVest withdrawal", text });
      else await navigator.clipboard.writeText(text);
    } catch {
      /* user cancelled the share sheet */
    }
  };
  const copyHash = async () => {
    if (!w.txHash) return;
    try {
      await navigator.clipboard.writeText(w.txHash);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <main className="flex flex-1 flex-col px-5 pt-8 pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className={clsx("mx-auto grid size-[160px] place-items-center rounded-full", failed ? "bg-danger-50" : "bg-mint-50")} aria-hidden="true">
        <div className={clsx("grid size-[84px] place-items-center rounded-full text-[34px] font-extrabold", failed ? "bg-danger text-white" : "bg-mint text-navy")}>{failed ? "!" : <CheckIcon className="size-10" />}</div>
      </div>
      <h1 className="mt-5 text-center text-[26px] font-extrabold text-navy">{failed ? "Withdrawal failed" : w.state === "completed" ? "Withdrawal complete" : "Withdrawal submitted"}</h1>
      <p className="mt-1 text-center text-[14px] font-medium text-ink-muted">
        {failed ? "Nothing left your AskVest wallet." : w.state === "completed" ? `${amount} arrived on ${token.network}.` : `${amount} is on its way to the ${token.network} network.`}
      </p>
      <dl className="mt-5 space-y-2.5 rounded-[18px] border border-line bg-white p-4 text-[13.5px]">
        <Row k="Amount" v={amount} />
        <Row k="They receive" v={`${qty(w.net, token.decimals)} ${token.symbol}`} />
        <Row k="Network" v={token.network} />
        <Row k="To" v={shortAddress(w.address)} mono />
        {w.txHash && (
          <div className="flex items-center justify-between gap-4">
            <dt className="font-medium text-ink-muted">Transaction hash</dt>
            <dd>
              <button onClick={copyHash} className="font-mono font-bold text-navy" aria-label="Copy transaction hash">
                {copied ? "Copied" : `${w.txHash.slice(0, 6)}…${w.txHash.slice(-4)}`}
              </button>
            </dd>
          </div>
        )}
        {failed && w.detailCode && <Row k="Reason" v={w.detailCode.replace(/_/g, " ")} />}
        <Row k="Status" v={STATUS[w.state] ?? w.state} />
      </dl>
      <div className="mt-auto space-y-3 pt-6">
        {!failed && (
          <button onClick={share} className="h-[56px] w-full rounded-[16px] border border-line text-[16px] font-bold text-navy">
            Share receipt
          </button>
        )}
        <Link href="/home" className="grid h-[56px] place-items-center rounded-[16px] bg-navy text-[16px] font-bold text-white">
          Back to home
        </Link>
      </div>
    </main>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="font-medium text-ink-muted">{k}</dt>
      <dd className={clsx("truncate text-right font-bold text-navy", mono && "font-mono")}>{v}</dd>
    </div>
  );
}
