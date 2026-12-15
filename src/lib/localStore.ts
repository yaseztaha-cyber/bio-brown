"use client";

import { useSyncExternalStore } from "react";

/** Minimal persisted store (localStorage) for small user preferences — never for experimental data. */
export function createLocalStore<T>(key: string, empty: T) {
  let value: T = empty;
  let loaded = false;
  const subs = new Set<() => void>();
  const read = () => {
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) value = JSON.parse(raw) as T;
    } catch {
      /* ignore */
    }
  };
  const get = () => {
    if (!loaded && typeof window !== "undefined") read();
    return value;
  };
  return {
    get,
    set(next: T) {
      get();
      value = next;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      subs.forEach((s) => s());
    },
    use(): T {
      return useSyncExternalStore(
        (cb) => {
          subs.add(cb);
          return () => {
            subs.delete(cb);
          };
        },
        get,
        () => empty,
      );
    },
  };
}
