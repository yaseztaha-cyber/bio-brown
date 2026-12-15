import { DATA, type Condition, type DataSource, type DayIndex } from "../data/experiment.ts";

/**
 * Deterministic, bounded, ZERO-MEAN display variation.
 * Built from integer harmonics of one cycle, so the average over a complete cycle is exactly 0:
 * the mean of the animated value equals the recorded reference. No random numbers, no drift.
 * Output is in [-1, 1].
 */
export function zeroMeanWave(tMs: number, cycleMs: number, phase: number): number {
  const x = (2 * Math.PI * tMs) / cycleMs;
  return (Math.sin(x + phase) + 0.5 * Math.sin(2 * x + phase * 1.7 + 1.1)) / 1.5;
}

export const CYCLE_MS = 24000;

export type AnimatedMetric = "temp" | "rh" | "adc";
const BASE_AMPLITUDE: Record<AnimatedMetric, number> = { temp: 0.15, rh: 1, adc: 2.5 };
const PHASE: Record<AnimatedMetric, number> = { temp: 0.4, rh: 2.3, adc: 4.1 };

/** Amplitude is capped to < half the gap to the nearest recorded neighbouring day, so a displayed
 *  value can never wander into the next day's recorded range. */
export function amplitudeFor(metric: AnimatedMetric, condition: Condition, day: DayIndex): number {
  const series = DATA[condition][metric];
  let gap = Infinity;
  if (day > 0) gap = Math.min(gap, Math.abs(series[day] - series[day - 1]));
  if (day < 5) gap = Math.min(gap, Math.abs(series[day] - series[day + 1]));
  return Math.min(BASE_AMPLITUDE[metric], 0.45 * gap);
}

export interface AnimatedReading {
  value: number;
  reference: number;
  source: Extract<DataSource, "replay-simulated">;
}

export function animatedReading(metric: AnimatedMetric, condition: Condition, day: DayIndex, tMs: number): AnimatedReading {
  const reference = DATA[condition][metric][day];
  const phaseShift = condition === "control" ? 1.3 : 0;
  const offset = zeroMeanWave(tMs, CYCLE_MS, PHASE[metric] + phaseShift) * amplitudeFor(metric, condition, day);
  return { value: reference + offset, reference, source: "replay-simulated" };
}
