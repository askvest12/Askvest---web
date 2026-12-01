"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Book } from "@/lib/home-types";

// Remembers the last chosen mode (Real money / Practice) for this browser, so
// Home, Portfolio and Activity open on the same one. Only a UI preference:
// the server still decides what the user is allowed to see. Storage can be
// unavailable (private mode), so every access is guarded.

const KEY = "av_book";
const listeners = new Set<() => void>();

function read(): Book | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "real" || v === "practice" ? v : null;
  } catch {
    return null;
  }
}

let memory: Book | null = null;

export function useBook(): [Book | null, (b: Book) => void] {
  const book = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => memory ?? read(),
    () => null,
  );
  const set = useCallback((b: Book) => {
    memory = b;
    try {
      window.localStorage.setItem(KEY, b);
    } catch {
      /* storage unavailable: keep it in memory for this session */
    }
    listeners.forEach((l) => l());
  }, []);
  return [book, set];
}

// Display currency for real-money values, remembered per browser like the mode.
const CUR_KEY = "av_currency";
const curListeners = new Set<() => void>();
let curMemory: string | null = null;
const CURRENCIES = ["USD", "EUR", "NGN", "GBP", "GHS"];

function readCurrency(): string {
  try {
    const v = window.localStorage.getItem(CUR_KEY);
    return v && CURRENCIES.includes(v) ? v : "USD";
  } catch {
    return "USD";
  }
}

export function useDisplayCurrency(): [string, (c: string) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      curListeners.add(cb);
      return () => curListeners.delete(cb);
    },
    () => curMemory ?? readCurrency(),
    () => "USD",
  );
  const set = useCallback((c: string) => {
    if (!CURRENCIES.includes(c)) return;
    curMemory = c;
    try {
      window.localStorage.setItem(CUR_KEY, c);
    } catch {
      /* storage unavailable */
    }
    curListeners.forEach((l) => l());
  }, []);
  return [value, set];
}
