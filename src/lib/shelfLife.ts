import type { Appearance } from "../data/experiment.ts";

/**
 * Cauliflower shelf-life estimator.
 *
 * This is a transparent heuristic built on published postharvest data, not a
 * microbiological safety model and not a measurement of this prototype.
 *
 * Anchor values (UC Davis Postharvest Center, cauliflower fact sheet, 2023):
 *   • optimum storage 0 °C, 95–98 % RH
 *   • generally not recommended beyond 3 weeks; quality declines from 3–4 weeks
 *   • respiration 8–9 ml CO2/kg/h at 0 °C, 16–18 at 10 °C, 37–42 at 20 °C
 *   • freezing injury begins at −0.8 °C
 *   • free water / condensation favours bacterial soft rot
 *
 * Temperature scaling uses a Q10 derived from that respiration table:
 *   Q10 = rate(T+10) / rate(T) ≈ 2.0–2.3 (we use 2.2).
 * Humidity, condensation, mass-loss and appearance adjustments are documented
 * heuristics; each factor is returned so the UI can show its contribution.
 */

export const SHELF_LIFE_PARAMS = {
  optimumTempC: 0,
  optimumRhPct: 96,
  freezingTempC: -0.8,
  /** Midpoint of the published 3–4 week window. */
  baseLifeDays: 24,
  /** "Not recommended for more than 3 weeks". */
  baseLifeMinDays: 21,
  /** Quality continues to decline beyond 3–4 weeks. */
  baseLifeMaxDays: 28,
  /** From the UC Davis respiration table (0→10 °C ≈ 2.0, 10→20 °C ≈ 2.3). */
  q10: 2.2,
  q10Min: 2.0,
  q10Max: 2.3,
  /** Conventional fresh-produce marketability/reference limit for cumulative weight loss. */
  massLossLimitPct: 5,
  minTempFactor: 0.02,
} as const;

export type ShelfStatus = "fresh" | "use-soon" | "at-limit" | "past-limit" | "unsafe";
export type Confidence = "low" | "moderate" | "high";

export interface RedFlags {
  mould?: boolean;
  offOdour?: boolean;
  slime?: boolean;
}

export interface ShelfLifeInput {
  tempC: number;
  rhPct: number;
  /** Cumulative mass loss since harvest, %. */
  massLossPct?: number | null;
  /** Visual category from photo analysis or the recorded appearance notes. */
  appearance?: Appearance | "Uncertain" | null;
  /** Days already spent in storage; omit when unknown. */
  elapsedDays?: number | null;
  /** Manual food-safety checks. Any true forces an "unsafe" result. */
  redFlags?: RedFlags;
}

export interface ShelfLifeFactor {
  key: "temperature" | "humidity" | "condensation" | "mass-loss" | "appearance";
  label: string;
  /** Multiplier applied to the base life (1 = no change). */
  value: number;
  detail: string;
}

export interface ShelfLifeEstimate {
  status: ShelfStatus;
  confidence: Confidence;
  /** Environmental potential from harvest at these conditions, before elapsed time. */
  environmentalDays: number;
  /** Best estimate of usable days left (0 when elapsed time already exceeds it). */
  remainingDays: number;
  /** Plausible range from the published 3-week / 4-week bounds and Q10 2.0–2.3. */
  rangeDays: [number, number];
  elapsedDays: number | null;
  conditionFactor: number;
  factors: ShelfLifeFactor[];
  advisories: string[];
  redFlags: RedFlags;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function finite(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Shelf-life multiplier for storage temperature (1 at 0 °C, 0 at/below −0.8 °C). */
export function temperatureFactor(tempC: number, q10: number = SHELF_LIFE_PARAMS.q10): number {
  if (!finite(tempC)) return 0;
  if (tempC <= SHELF_LIFE_PARAMS.freezingTempC) return 0;
  if (tempC < 0) {
    return clamp(1 + tempC / Math.abs(SHELF_LIFE_PARAMS.freezingTempC), 0, 1);
  }
  return clamp(1 / Math.pow(q10, tempC / 10), SHELF_LIFE_PARAMS.minTempFactor, 1);
}

/**
 * Humidity multiplier. Below the 95–98 % optimum, transpiration accelerates.
 * A 2-percentage-point penalty per % RH deficit is a deliberate, conservative
 * heuristic bounded at 0.65 — it is not a measured transpiration equation.
 */
export function humidityFactor(rhPct: number): number {
  if (!finite(rhPct)) return 1;
  const rh = clamp(rhPct, 0, 100);
  return clamp(1 - 0.02 * Math.max(0, SHELF_LIFE_PARAMS.optimumRhPct - rh), 0.65, 1);
}

/**
 * Free-water / condensation penalty. Warm, near-saturated air is the condition
 * in which condensation and bacterial soft rot are favoured. Heuristic, capped
 * at a 20 % reduction.
 */
export function condensationFactor(tempC: number, rhPct: number): number {
  if (!finite(tempC) || !finite(rhPct)) return 1;
  const warm = clamp((tempC - 4) / 16, 0, 1);
  const wet = clamp((rhPct - 90) / 8, 0, 1);
  return clamp(1 - 0.2 * wet * warm, 0.8, 1);
}

/** Mass-loss multiplier. 5 % cumulative loss is treated as the reference limit. */
export function massLossFactor(massLossPct: number | null | undefined): number {
  if (!finite(massLossPct)) return 1;
  const x = clamp(massLossPct / SHELF_LIFE_PARAMS.massLossLimitPct, 0, 2);
  return clamp(1 - 0.75 * Math.pow(x, 1.2), 0.15, 1);
}

const APPEARANCE_FACTOR: Record<Appearance, number> = {
  "Bright white": 1,
  "Slight cream coloration": 0.85,
  "Visible yellowing": 0.65,
  "Noticeable discoloration": 0.4,
  "Severe visible deterioration": 0.15,
};

export function appearanceFactor(appearance: Appearance | "Uncertain" | null | undefined): number {
  if (!appearance || appearance === "Uncertain") return 1;
  return APPEARANCE_FACTOR[appearance];
}

export function hasRedFlag(flags: RedFlags | undefined): boolean {
  return Boolean(flags?.mould || flags?.offOdour || flags?.slime);
}

function statusFor(remainingDays: number, elapsedDays: number | null, unsafe: boolean): ShelfStatus {
  if (unsafe) return "unsafe";
  if (remainingDays <= 0) return elapsedDays !== null && elapsedDays > 0 ? "past-limit" : "at-limit";
  if (remainingDays < 1) return "at-limit";
  if (remainingDays <= 3) return "use-soon";
  return "fresh";
}

function confidenceFor(input: ShelfLifeInput): Confidence {
  let score = 0;
  if (finite(input.tempC) && input.tempC >= -5 && input.tempC <= 50) score++;
  if (finite(input.rhPct) && input.rhPct >= 0 && input.rhPct <= 100) score++;
  if (finite(input.massLossPct)) score++;
  if (input.appearance && input.appearance !== "Uncertain") score++;
  return score >= 4 ? "high" : score >= 2 ? "moderate" : "low";
}

/**
 * Estimate shelf life. Returns null when temperature or relative humidity is
 * missing/non-finite — the estimator never guesses an environmental input.
 */
export function estimateShelfLife(input: ShelfLifeInput): ShelfLifeEstimate | null {
  if (!finite(input.tempC) || !finite(input.rhPct)) return null;
  const rh = clamp(input.rhPct, 0, 100);
  const temp = input.tempC;

  const tF = temperatureFactor(temp);
  const hF = humidityFactor(rh);
  const cF = condensationFactor(temp, rh);
  const mF = massLossFactor(input.massLossPct);
  const aF = appearanceFactor(input.appearance);

  const elapsed = finite(input.elapsedDays) ? clamp(input.elapsedDays, 0, 365) : null;
  const elapsedUsed = elapsed ?? 0;
  const environmentalDays = SHELF_LIFE_PARAMS.baseLifeDays * tF * hF * cF;
  const conditionFactor = mF * aF;
  const remainingDays = Math.max(0, environmentalDays - elapsedUsed) * conditionFactor;

  const envMin = SHELF_LIFE_PARAMS.baseLifeMinDays * temperatureFactor(temp, SHELF_LIFE_PARAMS.q10Max) * hF * cF;
  const envMax = SHELF_LIFE_PARAMS.baseLifeMaxDays * temperatureFactor(temp, SHELF_LIFE_PARAMS.q10Min) * hF * cF;
  const rangeDays: [number, number] = [
    Math.max(0, envMin - elapsedUsed) * conditionFactor,
    Math.max(0, envMax - elapsedUsed) * conditionFactor,
  ];

  const redFlags = input.redFlags ?? {};
  const unsafe = hasRedFlag(redFlags);
  const status = statusFor(remainingDays, elapsed, unsafe);

  const advisories: string[] = [];
  if (temp <= SHELF_LIFE_PARAMS.freezingTempC) {
    advisories.push(
      "At or below −0.8 °C cauliflower can freeze: the curd becomes water-soaked, greyish and prone to soft rot. Cold injury is not reversed by warming.",
    );
  } else if (temp < 0.5) {
    advisories.push("Storage is at the optimum 0 °C. Keep it above −0.8 °C to avoid freezing injury.");
  } else if (temp > 30) {
    advisories.push("The estimate is extrapolated far beyond the published 0–25 °C respiration table; treat it as indicative only.");
  } else if (temp > 10) {
    const ratio = 1 / temperatureFactor(temp);
    advisories.push(
      `Warm storage: respiration is roughly ${ratio.toFixed(1)}× the 0 °C rate, so quality is being lost much faster than in the cold chain.`,
    );
  }
  if (rh < 90) {
    advisories.push("Relative humidity is below the 95–98 % optimum — wilting and weight loss will accelerate.");
  }
  if (cF < 1) {
    advisories.push("Warm, near-saturated air raises the condensation / free-water risk that favours bacterial soft rot.");
  }
  if (finite(input.massLossPct) && input.massLossPct >= SHELF_LIFE_PARAMS.massLossLimitPct) {
    advisories.push(
      `Cumulative mass loss is ${input.massLossPct.toFixed(1)} % — at or beyond the 5 % heuristic marketability limit; visible shrivel is likely.`,
    );
  }
  if (input.appearance === "Noticeable discoloration" || input.appearance === "Severe visible deterioration") {
    advisories.push("The visual assessment shows advanced discoloration, independent of the sensor readings.");
  }
  if (elapsed !== null && environmentalDays > 0 && elapsed >= environmentalDays) {
    advisories.push("The elapsed storage time already exceeds the estimated environmental life at these conditions.");
  }
  if (unsafe) {
    advisories.push(
      "Visible mould, an off-odour or slime means the produce should be discarded. No shelf-life estimate can make such food safe.",
    );
  }

  return {
    status,
    confidence: unsafe ? "low" : confidenceFor(input),
    environmentalDays,
    remainingDays,
    rangeDays,
    elapsedDays: elapsed,
    conditionFactor,
    factors: [
      {
        key: "temperature",
        label: "Temperature",
        value: tF,
        detail: `${temp.toFixed(1)} °C · Q10 ${SHELF_LIFE_PARAMS.q10} relative to 0 °C`,
      },
      {
        key: "humidity",
        label: "Relative humidity",
        value: hF,
        detail: `${rh.toFixed(0)} % RH · optimum 95–98 %`,
      },
      {
        key: "condensation",
        label: "Condensation / free water",
        value: cF,
        detail: "Warm, near-saturated air penalty (heuristic)",
      },
      {
        key: "mass-loss",
        label: "Mass loss",
        value: mF,
        detail: finite(input.massLossPct) ? `${input.massLossPct.toFixed(1)} % cumulative · 5 % reference limit` : "Not measured",
      },
      {
        key: "appearance",
        label: "Visual appearance",
        value: aF,
        detail: input.appearance && input.appearance !== "Uncertain" ? input.appearance : "Not assessed",
      },
    ],
    advisories,
    redFlags,
  };
}

export function formatDays(days: number): string {
  if (!Number.isFinite(days)) return "—";
  if (days <= 0) return "0";
  if (days < 1) return days.toFixed(1);
  if (days < 10) return (Math.round(days * 2) / 2).toString();
  return Math.round(days).toString();
}

export const STATUS_LABEL: Record<ShelfStatus, string> = {
  fresh: "Within estimated life",
  "use-soon": "Use soon",
  "at-limit": "At the estimated limit",
  "past-limit": "Past the estimated limit",
  unsafe: "Do not eat — safety red flag",
};
