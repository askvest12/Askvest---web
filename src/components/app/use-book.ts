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
