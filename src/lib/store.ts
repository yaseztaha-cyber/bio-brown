"use client";

import { useSyncExternalStore } from "react";
import type { Condition, DayIndex } from "../data/experiment.ts";
import { DEFAULT_REFERENCE_PPM } from "./co2.ts";

/**
 * Single global app state shared by every page: selected storage day, comparison view,
 * and the (configurable) CO2 reference concentration. Only these UI preferences are persisted.
 */
export type View = "compare" | Condition;
export interface AppState {
  day: DayIndex;
  view: View;
  referencePpm: number;
}

const KEY = "biobrown:prefs:v1";
const DEFAULT_STATE: AppState = { day: 0, view: "compare", referencePpm: DEFAULT_REFERENCE_PPM };

let state: AppState = DEFAULT_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<AppState>;
    state = {
      day: ([0, 1, 2, 3, 4, 5] as number[]).includes(p.day as number) ? (p.day as DayIndex) : 0,
      view: p.view === "control" || p.view === "prototype" ? p.view : "compare",
      referencePpm:
        typeof p.referencePpm === "number" && p.referencePpm >= 300 && p.referencePpm <= 2000 ? p.referencePpm : DEFAULT_REFERENCE_PPM,
    };
  } catch {
    /* ignore corrupt prefs */
  }
}

function getSnapshot(): AppState {
  if (!loaded && typeof window !== "undefined") load();
  return state;
}
function getServerSnapshot(): AppState {
  return DEFAULT_STATE;
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
function set(patch: Partial<AppState>) {
  getSnapshot();
  state = { ...state, ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

export function setDay(day: number) {
  const d = Math.max(0, Math.min(5, Math.round(day))) as DayIndex;
  if (d !== getSnapshot().day) set({ day: d });
}
export const nextDay = () => setDay(getSnapshot().day + 1);
export const prevDay = () => setDay(getSnapshot().day - 1);
export const setView = (view: View) => set({ view });
export const setReferencePpm = (ppm: number) => set({ referencePpm: ppm });

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
