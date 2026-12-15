"use client";

import { useSyncExternalStore } from "react";

/**
 * One shared animation clock (≈8 fps) for all live-looking readings.
 * Only runs while something is subscribed, and stays frozen for prefers-reduced-motion users.
 */
let t = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const subs = new Set<() => void>();

function reduced() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribe(cb: () => void) {
  subs.add(cb);
  if (!timer && !reduced()) {
    t = Date.now();
    timer = setInterval(() => {
      t = Date.now();
      subs.forEach((s) => s());
    }, 125);
  }
  return () => {
    subs.delete(cb);
    if (!subs.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useTicker(): number {
  return useSyncExternalStore(subscribe, () => t, () => 0);
}
