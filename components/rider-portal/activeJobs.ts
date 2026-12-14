"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * There's no "my active deliveries" endpoint, so the rider app remembers
 * the jobs it accepted on this device and reads each order's live status.
 */
const KEY = "tt:rider-active-jobs";
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let snap: string[] = read();

function read(): string[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return EMPTY;
  }
}
function write(ids: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
  snap = ids;
  listeners.forEach((l) => l());
}

export function useActiveJobs() {
  const ids = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snap,
    () => EMPTY,
  );
  const add = useCallback((id: string) => !read().includes(id) && write([id, ...read()].slice(0, 10)), []);
  const remove = useCallback((id: string) => write(read().filter((x) => x !== id)), []);
  return { ids, add, remove };
}
