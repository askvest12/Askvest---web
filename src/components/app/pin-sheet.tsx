"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { Sheet } from "./ui";

export const PIN_LENGTH = 6; // backend rule: exactly 6 digits

/**
 * Figma PIN pad in a bottom sheet. Submits on the 6th digit; the caller runs
 * the request and passes back its state. Digits can be typed on a keyboard too.
 */
export function PinSheet({
  title = "Enter your PIN",
  note,
  pending,
  error,
  errorCode,
  onSubmit,
  onClose,
  forgotHref,
}: {
  title?: string;
  note?: string;
  pending: boolean;
  error: string | null;
  /** Backend error code; "pin_not_set" swaps "Forgot PIN?" for a link to create one. */
  errorCode?: string | null;
  onSubmit: (pin: string) => void;
  onClose: () => void;
  forgotHref?: string;
}) {
  const [pin, setPin] = useState("");
  // A failed attempt clears the dots so the next try starts fresh.
  const [lastError, setLastError] = useState(error);
  if (error !== lastError) {
    setLastError(error);
    if (error) setPin("");
  }

  const press = (d: string) => {
    if (pending) return;
    const next = (pin + d).slice(0, PIN_LENGTH);
    setPin(next);
    if (next.length === PIN_LENGTH) onSubmit(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault(); // the digit is the PIN's; don't let it land in a field shown next
        press(e.key);
      }
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <Sheet open onClose={onClose} title={title}>
      {note && <p className="mt-1 text-[13px] font-medium text-ink-muted">{note}</p>}
      <div className="mt-4 flex justify-center gap-3" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`} role="status">
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} className={clsx("size-4 rounded-full border-2", i < pin.length ? "border-navy bg-navy" : "border-ink-subtle")} />
        ))}
      </div>
      <p className="mt-3 min-h-5 text-center text-[13px] font-semibold" role="alert">
        {pending ? <span className="text-ink-muted">Confirming…</span> : error ? <span className="text-danger">{error}</span> : null}
      </p>
      {errorCode === "pin_not_set" && forgotHref ? (
        <Link href={forgotHref.replace("/profile/reset-pin", "/profile/set-pin")} className="mx-auto mt-1 block w-fit text-[13.5px] font-bold text-success">
          Create your PIN
        </Link>
      ) : forgotHref && (
        <Link href={forgotHref} className="mx-auto mt-1 block w-fit text-[13.5px] font-bold text-success">
          Forgot PIN?
        </Link>
      )}
      <PinKeys onDigit={press} onDelete={() => setPin((p) => p.slice(0, -1))} />
    </Sheet>
  );
}

export function PinKeys({ onDigit, onDelete }: { onDigit: (d: string) => void; onDelete: () => void }) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-3">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} type="button" onClick={() => onDigit(d)} className="h-14 rounded-[14px] border border-line text-[22px] font-bold text-navy">
          {d}
        </button>
      ))}
      <span />
      <button type="button" onClick={() => onDigit("0")} className="h-14 rounded-[14px] border border-line text-[22px] font-bold text-navy">
        0
      </button>
      <button type="button" onClick={onDelete} aria-label="Delete" className="h-14 rounded-[14px] border border-line text-[20px] font-bold text-navy">
        ⌫
      </button>
    </div>
  );
}
