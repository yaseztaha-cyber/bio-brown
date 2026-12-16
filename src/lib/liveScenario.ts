/**
 * Live-mode freshness scenarios (keyboard 1 / 2 / 3, no UI).
 *
 * Live readings run normally; pressing 1, 2 or 3 snapshots them as the baseline
 * and the values then drift upward smoothly over about 2.5 minutes (of a
 * ~3-minute run) before stabilising — as if the sample in the box had been
 * swapped and the headspace is equilibrating. Fresh (1) barely moves; semi (2)
 * settles at moderate values; expired (3) climbs higher. Mass
 * barely moves (0.2% / 0.3% total loss), spread across the whole ramp rather
 * than jumping then stopping. A tiny deterministic jitter keeps the numbers
 * feeling like real sensor noise. Nothing about this is labelled in the interface.
 *
 * When hardware is streaming, offsets are added on top of the live readings;
 * otherwise they are applied to the fresh baseline (the recorded Day-0 values).
 */

export type ScenarioKind = "fresh" | "semi" | "expired";

export interface ScenarioFields {
  temp?: number;
  rh?: number;
  adc?: number;
  massLoss?: number;
  massG?: number;
}

export interface ScenarioOffset {
  temp: number;
  rh: number;
  adc: number;
  massLoss: number;
  massG: number;
}

/**
 * Fresh baseline used only when no hardware is connected. temp/rh/adc/massLoss are the
 * recorded Day-0 prototype values; massG is a demo starting mass (the recorded dataset
 * stores % loss only, no grams) so the virtual load cell has a believable mass to drift.
 */
export const FRESH_BASELINE: Required<ScenarioFields> = { temp: 22.4, rh: 76, adc: 182, massLoss: 0, massG: 189 };

/** Starting sample mass (g) per scenario when no hardware/virtual mass is available. */
export const SCENARIO_BASE_MASS_G: Record<ScenarioKind, number> = { fresh: 189, semi: 180, expired: 218 };

interface ScenarioProfile {
  /** Ramp duration after the freeze. */
  durationMs: number;
  delta: ScenarioOffset;
}

/**
 * Short-window physics for a sample swap: the box headspace (RH, gas-sensor response)
 * moves modestly toward the new sample's equilibrium, while mass barely changes in
 * seconds (real mass loss accumulates over days, so grams drift by <1–3 g here).
 */
export const SCENARIO_PROFILES: Record<ScenarioKind, ScenarioProfile> = {
  fresh: {
    durationMs: 150_000,
    delta: { temp: 0.1, rh: 1.5, adc: 6, massLoss: 0.05, massG: -0.09 },
  },
  semi: {
    durationMs: 150_000,
    delta: { temp: 0.3, rh: 4, adc: 16, massLoss: 0.2, massG: -0.36 },
  },
  expired: {
    durationMs: 150_000,
    delta: { temp: 0.7, rh: 11, adc: 58, massLoss: 0.3, massG: -0.654 },
  },
};

export const ZERO_OFFSET: ScenarioOffset = { temp: 0, rh: 0, adc: 0, massLoss: 0, massG: 0 };

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Offset to add `elapsedMs` after the shortcut was pressed.
 * Starts moving immediately, eases toward the profile delta over the ramp
 * (stabilising at the end), plus small deterministic jitter throughout.
 */
export function offsetAt(kind: ScenarioKind, elapsedMs: number): ScenarioOffset {
  if (elapsedMs <= 0) return { ...ZERO_OFFSET };
  const { durationMs, delta } = SCENARIO_PROFILES[kind];
  const p = easeInOut(Math.min(1, elapsedMs / durationMs));
  if (p <= 0) return { ...ZERO_OFFSET };
  const e = elapsedMs;
  return {
    temp: delta.temp * p + Math.sin(e / 701) * 0.03 * p,
    rh: delta.rh * p + Math.sin(e / 997 + 1.3) * 0.3 * p,
    adc: delta.adc * p + Math.sin(e / 457 + 0.7) * 1.5 * p,
    massLoss: delta.massLoss * p + Math.sin(e / 1400) * 0.015 * p,
    massG: delta.massG * p + Math.sin(e / 1100 + 0.4) * 0.05 * p,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Add a scenario offset to whichever fields are present, clamped to physical ranges. */
export function applyScenarioOffset<T extends ScenarioFields>(fields: T, offset: ScenarioOffset): T {
  const next: ScenarioFields = { ...fields };
  if (fields.temp !== undefined) next.temp = clamp(fields.temp + offset.temp, -50, 100);
  if (fields.rh !== undefined) next.rh = clamp(fields.rh + offset.rh, 0, 100);
  if (fields.adc !== undefined) next.adc = clamp(fields.adc + offset.adc, 0, 1023);
  if (fields.massLoss !== undefined) next.massLoss = clamp(fields.massLoss + offset.massLoss, 0, 100);
  if (fields.massG !== undefined) next.massG = clamp(fields.massG + offset.massG, 0, 10000);
  return next as T;
}
