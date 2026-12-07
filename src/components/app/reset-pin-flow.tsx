"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clsx } from "clsx";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/ui/otp-input";
import { TextField } from "@/components/ui/text-field";
import { AlertIcon, InfoIcon } from "@/components/ui/feedback";
import { CheckIcon, LockIcon, MailIcon } from "@/components/ui/icons";
import { apiGet, apiPost, ApiError } from "@/lib/api/client";
import { randomId } from "@/lib/random-id";
import { safeNext } from "@/lib/safe-next";
import { useCountdown } from "@/lib/use-countdown";
import { ShieldIcon } from "./nav-icons";
import { PIN_LENGTH, PinKeys } from "./pin-sheet";

type Step = "method" | "code" | "pin" | "confirm" | "password" | "done";

/**
 * Reset PIN (Figma: reset pin, Email Verification, NEW PIN, NEW PIN set).
 *   POST /account/pin/reset-request -> 6-digit code by email
 *   POST /account/pin/reset { code, password, pin }
 * The backend sends the code by email only and also asks for the account
 * password, so this flow has a password step that Figma doesn't show yet.
 * The code is checked on the final submit; a wrong code returns to that step.
 */
export function ResetPinFlow({ mode = "reset" }: { mode?: "reset" | "set" }) {
  const setting = mode === "set";
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"), "/profile");
  const [step, setStep] = useState<Step>(setting ? "pin" : "method");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(false);
  const requestKey = useRef<string | null>(null);
  const resetKey = useRef<string | null>(null);
  const countdown = useCountdown(60);

  const where = useQuery({
    queryKey: ["pin-reset-email"],
    queryFn: () => apiGet<{ email: string }>("/api/account/pin/reset-request"),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 1,
  });
  const signedOut = where.error instanceof ApiError && where.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace("/login?next=/profile");
  }, [signedOut, router]);

  const send = useMutation({
    mutationFn: () => {
      requestKey.current = randomId(); // each send asks for a new code
      return apiPost<{ sent: true }>("/api/account/pin/reset-request", {}, requestKey.current);
    },
    onSuccess: () => {
      setCode("");
      setCodeError(null);
      countdown.restart();
      setStep("code");
    },
  });

  const reset = useMutation({
    mutationFn: (password: string) => {
      resetKey.current ??= randomId();
      // First PIN: POST /account/pin { password, pin }. Reset also sends the emailed code.
      return setting
        ? apiPost<{ reset: true }>("/api/account/pin", { password, pin }, resetKey.current)
        : apiPost<{ reset: true }>("/api/account/pin/reset", { code, password, pin }, resetKey.current);
    },
    onSuccess: () => setStep("done"),
    onError: (err) => {
      resetKey.current = null;
      if (err instanceof ApiError && err.code === "invalid_code") {
        setCodeError("That code isn't right. Check and try again.");
        setCode("");
        setStep("code");
      }
    },
  });

  const back = () => {
    if (step === "code") setStep("method");
    else if (step === "pin" && !setting) setStep("code");
    else if (step === "confirm") {
      setConfirmPin("");
      setStep("pin");
    } else if (step === "password") setStep("confirm");
    else router.push(next);
  };

  const onPinDigit = (d: string) => {
    if (step === "pin") {
      const v = (pin + d).slice(0, PIN_LENGTH);
      setPin(v);
      if (v.length === PIN_LENGTH) {
        setConfirmPin("");
        setMismatch(false);
        setStep("confirm");
      }
    } else {
      const v = (confirmPin + d).slice(0, PIN_LENGTH);
      setConfirmPin(v);
      setMismatch(false);
      if (v.length === PIN_LENGTH) {
        if (v === pin) setStep("password");
        else {
          setMismatch(true);
          setConfirmPin("");
        }
      }
    }
  };
  const onPinDelete = () => (step === "pin" ? setPin((p) => p.slice(0, -1)) : setConfirmPin((p) => p.slice(0, -1)));
  useEffect(() => {
    if (step !== "pin" && step !== "confirm") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault(); // the digit is the PIN's; don't let it land in a field shown next
        onPinDigit(e.key);
      }
      else if (e.key === "Backspace") onPinDelete();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (step === "done") {
    return (
      <main className="flex flex-1 flex-col px-5 pt-10 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid size-[160px] place-items-center rounded-full bg-mint-50" aria-hidden="true">
          <div className="grid size-[84px] place-items-center rounded-full bg-mint text-navy">
            <CheckIcon className="size-10" />
          </div>
        </div>
        <h1 className="mt-6 text-center text-[28px] font-extrabold text-navy">{setting ? "PIN set" : "PIN reset"}</h1>
        <p className="mt-1 text-center text-[14.5px] font-medium text-ink-muted">{setting ? "Your PIN is ready" : "Your new PIN is ready"}. Use it to confirm transactions on AskVest.</p>
        {!setting && (
        <p className="mt-5 flex items-center gap-2.5 rounded-[14px] bg-surface p-3.5 text-[13px] font-medium text-navy">
          <MailIcon className="size-5 shrink-0" />
          <span>
            <strong className="block font-bold">We&apos;ve emailed you</strong>
            Didn&apos;t reset it? Contact support right away.
          </span>
        </p>
        )}
        <div className="mt-auto pt-6">
          <Button onClick={() => router.push(next)}>Done</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="relative flex h-12 items-center justify-center">
        <button onClick={back} aria-label="Back" className="absolute left-0 grid size-11 place-items-center rounded-full border border-line text-navy">
          ←
        </button>
        {step === "method" && <h1 className="text-[18px] font-extrabold text-navy">Reset PIN</h1>}
      </header>

      {step === "method" && (
        <>
          <h2 className="mt-4 text-[24px] font-extrabold text-navy">Choose a verification method</h2>
          <p className="mt-1 text-[14px] font-medium text-ink-muted">We&apos;ll send a 6-digit code.</p>
          <div role="radiogroup" aria-label="Verification method" className="mt-5 space-y-3">
            <button role="radio" aria-checked="true" className="flex w-full items-center gap-3 rounded-[16px] border border-mint-600 bg-mint-50 p-3.5 text-left">
              <span className="grid size-10 place-items-center rounded-full bg-white text-navy" aria-hidden="true">
                <MailIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-navy">Email</span>
                <span className="block truncate text-[12.5px] font-medium text-ink-muted">{where.data?.email ?? "…"}</span>
              </span>
              <span className="grid size-6 place-items-center rounded-full bg-navy text-white" aria-hidden="true">
                <CheckIcon className="size-3.5" />
              </span>
            </button>
          </div>
          <p className="mt-4 flex items-center gap-3 rounded-[14px] bg-surface-mint p-3.5 text-[13px] font-medium text-navy">
            <ShieldIcon className="size-5 shrink-0" />
            <span>
              <strong className="block font-bold">For your security</strong>
              We verify you before you set a new PIN.
            </span>
          </p>
          {send.isError && (
            <p role="alert" className="mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-danger">
              <AlertIcon className="size-4" /> {send.error.message}
            </p>
          )}
          {send.error instanceof ApiError && send.error.code === "pin_not_set" && (
            <Link href={`/profile/set-pin?next=${encodeURIComponent(next)}`} className="mt-2 block text-[13.5px] font-bold text-success">
              Create your PIN instead
            </Link>
          )}
          <div className="mt-auto pt-8">
            <Button onClick={() => send.mutate()} loading={send.isPending} loadingText="Sending…" disabled={!where.data}>
              Send code
            </Button>
          </div>
        </>
      )}

      {step === "code" && (
        <>
          <span className="mt-4 grid size-12 place-items-center rounded-[14px] bg-surface text-navy" aria-hidden="true">
            <MailIcon className="size-6" />
          </span>
          <h2 className="mt-4 text-[26px] font-extrabold text-navy">Enter verification code</h2>
          <p className="mt-1 text-[14px] font-medium text-ink-muted">
            We&apos;ve sent a 6-digit code to <strong className="font-bold text-navy">{where.data?.email ?? "your email"}</strong>. Enter it below to continue.
          </p>
          <div className="mt-6">
            <OtpInput
              value={code}
              onChange={(v) => {
                setCode(v);
                setCodeError(null);
              }}
              autoFocus
              label="PIN reset code"
              status={codeError ? "error" : "idle"}
            />
          </div>
          <div aria-live="polite">
            {codeError && (
              <p role="alert" className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-danger">
                <AlertIcon className="size-4" /> {codeError}
              </p>
            )}
          </div>
          <p className="mt-5 text-center text-[13px] font-medium text-ink-muted">
            Didn&apos;t get the code?{" "}
            {countdown.done ? (
              <button onClick={() => send.mutate()} disabled={send.isPending} className="font-bold text-success">
                Resend code
              </button>
            ) : (
              <span className="font-bold text-navy">Resend in {countdown.label}</span>
            )}
          </p>
          <button onClick={() => setStep("method")} className="mx-auto mt-2 block text-[13.5px] font-bold text-navy underline underline-offset-2">
            Use a different method
          </button>
          <div className="mt-auto pt-8">
            <Button
              onClick={() => {
                setPin("");
                setConfirmPin("");
                setMismatch(false);
                setStep("pin");
              }}
              disabled={code.length !== 6} className="disabled:bg-line disabled:text-ink-subtle disabled:opacity-100">
              Continue
            </Button>
          </div>
        </>
      )}

      {(step === "pin" || step === "confirm") && (
        <>
          <span className="mt-4 grid size-12 place-items-center rounded-[14px] bg-surface text-navy" aria-hidden="true">
            <LockIcon className="size-6" />
          </span>
          <h2 className="mt-4 text-[26px] font-extrabold text-navy">{step === "pin" ? (setting ? "Create your PIN" : "Create a new PIN") : setting ? "Confirm your PIN" : "Confirm your new PIN"}</h2>
          <p className="mt-1 text-[14px] font-medium text-ink-muted">{step === "pin" ? "Choose 6 digits you'll remember. Avoid easy ones like 123456." : "Enter the same PIN again."}</p>
          <div className="mt-8 flex justify-center gap-3" role="status" aria-label={`${(step === "pin" ? pin : confirmPin).length} of ${PIN_LENGTH} digits entered`}>
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <span key={i} className={clsx("size-4 rounded-full border-2", i < (step === "pin" ? pin : confirmPin).length ? "border-navy bg-navy" : mismatch ? "border-danger" : "border-ink-subtle")} />
            ))}
          </div>
          <p className="mt-3 min-h-5 text-center text-[13px] font-semibold text-danger" role="alert">
            {mismatch ? "Those PINs don't match. Try again." : ""}
          </p>
          <div className="mt-auto">
            <PinKeys onDigit={onPinDigit} onDelete={onPinDelete} />
          </div>
        </>
      )}

      {step === "password" && (
        <PasswordStep setting={setting} pending={reset.isPending} error={reset.isError && !(reset.error instanceof ApiError && reset.error.code === "invalid_code") ? reset.error.message : null} onSubmit={(p) => reset.mutate(p)} />
      )}
    </main>
  );
}

function PasswordStep({ setting, pending, error, onSubmit }: { setting: boolean; pending: boolean; error: string | null; onSubmit: (password: string) => void }) {
  const [password, setPassword] = useState("");
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (password) onSubmit(password);
      }}
    >
      <span className="mt-4 grid size-12 place-items-center rounded-[14px] bg-surface text-navy" aria-hidden="true">
        <LockIcon className="size-6" />
      </span>
      <h2 className="mt-4 text-[26px] font-extrabold text-navy">Confirm it&apos;s you</h2>
      <p className="mt-1 text-[14px] font-medium text-ink-muted">Enter your account password to {setting ? "set your PIN." : "finish resetting your PIN."}</p>
      <TextField
        className="mt-6"
        label="Password"
        revealable
        autoComplete="current-password"
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        icon={<LockIcon className="size-5" />}
        error={error ?? undefined}
      />
      <p className="mt-4 flex gap-2 text-[12.5px] font-medium text-ink-muted">
        <InfoIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          Forgot your password too?{" "}
          <Link href="/forgot-password" className="font-bold text-navy underline underline-offset-2">
            Reset it first
          </Link>
          .
        </span>
      </p>
      <div className="mt-auto pt-8">
        <Button type="submit" loading={pending} loadingText={setting ? "Saving…" : "Resetting…"} disabled={!password}>
          {setting ? "Set PIN" : "Reset PIN"}
        </Button>
      </div>
    </form>
  );
}
