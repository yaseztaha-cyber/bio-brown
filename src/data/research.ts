/**
 * BIO BROWN — scientific results centre dataset (single source of truth for the
 * Experimental Results, Seven-Day Timeline, Pigment Laboratory and Methodology pages).
 *
 * This module is deliberately separate from `src/data/experiment.ts` (the recorded
 * 120-hour sensor dataset) and from the live hardware stream (`hardware-live`).
 * Every value here carries its own provenance:
 *
 *  - "reported-endpoint"   endpoint values reported in the BIO BROWN results document
 *                          (mass loss and ΔE for the unwrapped control exist ONLY as
 *                          endpoints — no intermediate series was reported, so none is invented here)
 *  - "recorded"            measured during the original 120-hour experiment
 *  - "projected"           trend-based Day 6–7 extension (NOT measured, NOT validated)
 *  - "literature"          representative values from published studies (NOT BIOBROWN measurements)
 *  - "calibration"         BIOBROWN-specific buffer measurements — pending until supplied (null)
 *
 * Nothing in this file may be written into the live sensor store.
 */

import { DATA, type PigmentId } from "./experiment.ts";

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const v of Object.values(obj as Record<string, unknown>)) deepFreeze(v);
  }
  return obj;
}

/* ------------------------------------------------------------------ */
/* Trial conditions                                                    */
/* ------------------------------------------------------------------ */

export type TrialCondition = "prototype" | "sealed" | "unwrapped";

export const TRIAL_LABEL: Record<TrialCondition, string> = {
  prototype: "Six-perforation prototype",
  sealed: "Sealed initial design",
  unwrapped: "Unwrapped control",
};

export const TRIAL_DETAIL: Record<TrialCondition, string> = {
  prototype: "BIO BROWN box with six ventilation openings",
  sealed: "Initial box design with zero ventilation openings",
  unwrapped: "Cauliflower stored without packaging (reported endpoints only)",
};

/** Reported ambient temperature during the 120-hour experiment. */
export const AMBIENT_TEMP_C = "Approximately 22–24 °C" as const;
/** Recorded duration of the original experiment. */
export const RECORDED_DURATION_H = 120 as const;

/* Colour used for each condition across the research pages (mirrors the dashboard). */
export const TRIAL_COLOR: Record<TrialCondition, string> = {
  prototype: "#128E44",
  sealed: "#FF5E24",
  unwrapped: "#7355A3",
};

/* ------------------------------------------------------------------ */
/* Reported endpoint comparisons (BIO BROWN results document)          */
/* ------------------------------------------------------------------ */

export interface ReportedEndpoints {
  /** Mass loss after 120 hours (%). Prototype vs unwrapped control. */
  massLossPct120h: { prototype: number; unwrapped: number };
  /** Reported surface colour difference ΔE at 120 hours. Prototype vs unwrapped control. */
  deltaE120h: { prototype: number; unwrapped: number };
  /** Initial → final relative humidity (%). Prototype vs SEALED design (different comparison). */
  humidityPct: { prototype: { initial: number; final: number }; sealed: { initial: number; final: number } };
  /** MQ-135 raw ADC, initial → final. Prototype vs SEALED design. Raw counts, not a concentration. */
  mq135RawAdc: { prototype: { initial: number; final: number }; sealed: { initial: number; final: number } };
}

export const REPORTED_ENDPOINTS: ReportedEndpoints = deepFreeze({
  massLossPct120h: { prototype: 2.4, unwrapped: 11.8 },
  deltaE120h: { prototype: 4.9, unwrapped: 18.4 },
  humidityPct: {
    prototype: { initial: 76, final: 86 },
    sealed: { initial: 78, final: 96 },
  },
  mq135RawAdc: {
    prototype: { initial: 182, final: 254 },
    sealed: { initial: 184, final: 375 },
  },
});

/** Absolute difference in mass loss, in percentage points. */
export function massLossDifferencePoints(): number {
  return REPORTED_ENDPOINTS.massLossPct120h.unwrapped - REPORTED_ENDPOINTS.massLossPct120h.prototype;
}

/** Relative reduction in reported mass loss: ((unwrapped − prototype) / unwrapped) × 100. */
export function relativeMassLossReductionPct(): number {
  const { prototype, unwrapped } = REPORTED_ENDPOINTS.massLossPct120h;
  return ((unwrapped - prototype) / unwrapped) * 100;
}

/* Cross-check: humidity and MQ-135 endpoints must agree with the recorded dataset. */
export function endpointsMatchRecordedDataset(): boolean {
  return (
    REPORTED_ENDPOINTS.humidityPct.prototype.initial === DATA.prototype.rh[0] &&
    REPORTED_ENDPOINTS.humidityPct.prototype.final === DATA.prototype.rh[5] &&
    REPORTED_ENDPOINTS.humidityPct.sealed.initial === DATA.control.rh[0] &&
    REPORTED_ENDPOINTS.humidityPct.sealed.final === DATA.control.rh[5] &&
    REPORTED_ENDPOINTS.mq135RawAdc.prototype.initial === DATA.prototype.adc[0] &&
    REPORTED_ENDPOINTS.mq135RawAdc.prototype.final === DATA.prototype.adc[5] &&
    REPORTED_ENDPOINTS.mq135RawAdc.sealed.initial === DATA.control.adc[0] &&
    REPORTED_ENDPOINTS.mq135RawAdc.sealed.final === DATA.control.adc[5] &&
    REPORTED_ENDPOINTS.massLossPct120h.prototype === DATA.prototype.massLoss[5]
  );
}

/* ------------------------------------------------------------------ */
/* Observation timelines (reported qualitative observations)           */
/* ------------------------------------------------------------------ */

export interface ObservationStep {
  hour: number;
  text: string;
}

/** Sealed initial design — reported deterioration sequence. */
export const SEALED_OBSERVATIONS: readonly ObservationStep[] = deepFreeze([
  { hour: 24, text: "Condensation on the lid." },
  { hour: 48, text: "Condensation on the cauliflower." },
  { hour: 72, text: "Wet yellow-brown patches and musty odour." },
  { hour: 96, text: "Rot and early mould." },
  { hour: 120, text: "Severe soft rot and dark browning." },
]);

/** Six-perforation prototype — reported observations. */
export const PROTOTYPE_OBSERVATIONS: readonly ObservationStep[] = deepFreeze([
  { hour: 0, text: "Firm and bright white curd; tight florets." },
  { hour: 48, text: "Still firm and bright white; surface remained dry. No visible condensation." },
  { hour: 72, text: "Slight cream tint on the outer tips; firm texture retained." },
  { hour: 96, text: "Light cream coloration along exposed edges; mild softening. No mould reported." },
  { hour: 120, text: "Pale cream-yellow appearance; mild softening; curd remained intact. No visible condensation or mould reported." },
]);

/* ------------------------------------------------------------------ */
/* Recorded red cabbage indicator series (0–120 h)                     */
/* ------------------------------------------------------------------ */

/**
 * Estimated pH from the recorded red cabbage indicator series.
 *
 * Data-identity note: an earlier project presentation labelled this historical
 * indicator series as Butterfly Pea, while the corrected results document
 * identifies it as red cabbage anthocyanin. The strip identity requires
 * verification against the original records/photographs.
 *
 * The numeric values below are identical to the dashboard's recorded series
 * (prototype and sealed control in `src/data/experiment.ts`). The results
 * document presents the second column against an unwrapped control; because
 * the values coincide exactly with the sealed-control series, the condition
 * label for column two must be verified — this page shows both labels and
 * does not silently choose one.
 */
export const RECORDED_CABBAGE_SERIES = deepFreeze({
  hours: [0, 24, 48, 72, 96, 120] as readonly number[],
  /** Six-perforation prototype estimated pH (colour-based estimate). */
  prototypePh: [6.0, 6.1, 6.4, 6.8, 7.1, 7.4] as readonly number[],
  /** Control estimated pH as reported (see identity note above). */
  controlPh: [6.0, 6.4, 7.1, 7.8, 8.3, 8.8] as readonly number[],
  prototypeShift: "Violet-blue toward blue–steel blue",
  controlShift: "Violet-blue toward teal-green",
  identityNote:
    "An earlier project presentation identified this historical indicator series as Butterfly Pea, while the corrected BIO BROWN results document identifies the six observations as red cabbage anthocyanin. The original strip identity requires verification against the source photographs and records; this series is shown as reported, with the conflict disclosed rather than concealed.",
  labelNote:
    "The reported control values are numerically identical to the sealed-control red cabbage series in the sensor dashboard dataset. Whether the results-document column describes the sealed design or an unwrapped control requires verification against the original trial records, so both candidate labels are shown.",
});

/* ------------------------------------------------------------------ */
/* Seven-day extended timeline: recorded (0–120 h) + projected (144/168 h) */
/* ------------------------------------------------------------------ */

export type SeriesKind = "recorded" | "projected";

export interface TimelinePoint {
  hour: number;
  value: number;
  kind: SeriesKind;
}

export interface ExtendedMetric {
  id: "massLoss" | "deltaE" | "rh" | "cabbagePh";
  title: string;
  unit: string;
  decimals: number;
  /** Recorded points (Day 0–5). For ΔE only the 120 h endpoint was reported. */
  recorded: readonly TimelinePoint[];
  /** Trend-based projections for Day 6 (144 h) and Day 7 (168 h). Not measured. */
  projected: readonly TimelinePoint[];
  note: string;
}

const rec = (hours: readonly number[], values: readonly number[]): TimelinePoint[] =>
  hours.map((hour, i) => ({ hour, value: values[i], kind: "recorded" as const }));

const proj = (rows: [number, number][]): TimelinePoint[] =>
  rows.map(([hour, value]) => ({ hour, value, kind: "projected" as const }));

const H6 = DATA.prototype; // recorded prototype series (0–120 h)

export const EXTENDED_METRICS: readonly ExtendedMetric[] = deepFreeze([
  {
    id: "massLoss",
    title: "Mass loss — six-perforation prototype",
    unit: "%",
    decimals: 1,
    recorded: rec([0, 24, 48, 72, 96, 120], H6.massLoss),
    projected: proj([
      [144, 2.9],
      [168, 3.4],
    ]),
    note: "Recorded mass-loss series for the prototype; Day 6–7 are trend-based projections.",
  },
  {
    id: "deltaE",
    title: "Surface colour difference ΔE — prototype",
    unit: "ΔE",
    decimals: 1,
    // Only the 120-hour endpoint (4.9) was reported; no intermediate ΔE checkpoints are invented.
    recorded: [{ hour: 120, value: 4.9, kind: "recorded" as const }],
    projected: proj([
      [144, 6.1],
      [168, 7.3],
    ]),
    note: "Only the 120-hour recorded endpoint was reported. No intermediate ΔE values are shown because none were reported; Day 6–7 are trend-based projections.",
  },
  {
    id: "rh",
    title: "Relative humidity — six-perforation prototype",
    unit: "% RH",
    decimals: 0,
    recorded: rec([0, 24, 48, 72, 96, 120], H6.rh),
    projected: proj([
      [144, 87],
      [168, 88],
    ]),
    note: "Recorded DHT11 relative-humidity series for the prototype; Day 6–7 are trend-based projections.",
  },
  {
    id: "cabbagePh",
    title: "Estimated red cabbage indicator pH — prototype",
    unit: "pH (est.)",
    decimals: 1,
    recorded: rec(
      [0, 24, 48, 72, 96, 120],
      H6.cabbage.map((r) => r.ph),
    ),
    projected: proj([
      [144, 7.7],
      [168, 8.0],
    ]),
    note: "Colour-based estimated pH (not a pH-meter measurement). Day 6–7 are trend-based projections.",
  },
]);

export const PROJECTION_DISCLAIMER =
  "Day 6 and Day 7 values are trend-based projections extending the original 120-hour record. They have not been experimentally measured or validated.";

/* ------------------------------------------------------------------ */
/* Literature pigment reference scales (NOT BIOBROWN measurements)     */
/* ------------------------------------------------------------------ */

export interface PigmentBand {
  /** Inclusive lower pH of the band. */
  phMin: number;
  /** Inclusive upper pH of the band. */
  phMax: number;
  /** Representative literature colour name. */
  label: string;
  /** Representative display colour (visual interpolation aid, not a measurement). */
  hex: string;
  /** Chemical-environment description. */
  environment: string;
}

export interface PigmentReference {
  id: PigmentId;
  name: string;
  shortName: string;
  /** Selectable pH range for the interactive reference. */
  phRange: readonly [number, number];
  bands: readonly PigmentBand[];
  /** Anchor points (pH, hex) used for smooth visual interpolation between bands. */
  anchors: readonly (readonly [number, string])[];
  citation: string;
  citationUrl: string;
  formulationNote: string;
  variationNote: string;
}

export const CABBAGE_REFERENCE: PigmentReference = deepFreeze({
  id: "cabbage",
  name: "Red cabbage anthocyanin",
  shortName: "Red cabbage",
  phRange: [1, 12],
  bands: [
    { phMin: 1, phMax: 2, label: "Red", hex: "#C1272D", environment: "Strongly acidic — flavylium forms dominate; bright red hues." },
    { phMin: 3, phMax: 3, label: "Pink", hex: "#E86A92", environment: "Acidic — colour lightens toward pink as quinoidal forms begin to appear." },
    { phMin: 4, phMax: 6, label: "Violet", hex: "#7355A3", environment: "Mildly acidic to near-neutral — violet tones; intensity can fall near neutral pH." },
    { phMin: 7, phMax: 8, label: "Blue", hex: "#2F6FDB", environment: "Near-neutral to mildly alkaline — blue quinoidal/anionic forms." },
    { phMin: 9, phMax: 11, label: "Green", hex: "#2E9E5B", environment: "Alkaline — green tones from further deprotonation and degradation products." },
    { phMin: 12, phMax: 12, label: "Yellow", hex: "#E2B43B", environment: "Strongly alkaline — yellow chalcone/degradation colours." },
  ],
  anchors: [
    [1.5, "#C1272D"],
    [3, "#E86A92"],
    [5, "#7355A3"],
    [7.5, "#2F6FDB"],
    [10, "#2E9E5B"],
    [12, "#E2B43B"],
  ],
  citation:
    "Abedi-Firoozjah et al. (2022). Application of Red Cabbage Anthocyanins as pH-Sensitive Pigments in Smart Food Packaging and Sensors. Polymers, 14(8), 1629.",
  citationUrl: "https://doi.org/10.3390/polym14081629",
  formulationNote:
    "Anthocyanins change molecular form with pH (flavylium, quinoidal, carbinol and chalcone structures), so colour behaviour is formulation-dependent and colour intensity can be reduced near neutral pH. This scale is a literature reference, not a calibrated BIOBROWN scale.",
  variationNote:
    "Actual colours vary with extraction method, pigment concentration, solvent, film composition, storage conditions, lighting and formulation. No two samples should be expected to display identical swatches.",
});

export const CURCUMIN_REFERENCE: PigmentReference = deepFreeze({
  id: "curcumin",
  name: "Curcumin",
  shortName: "Curcumin",
  phRange: [3, 10],
  bands: [
    { phMin: 3, phMax: 3, label: "Yellow", hex: "#F6D923", environment: "Acidic — curcumin is predominantly in its yellow neutral form." },
    { phMin: 4, phMax: 6, label: "Light yellow", hex: "#F2E394", environment: "Mildly acidic to neutral — pale yellow, low colour intensity." },
    { phMin: 7, phMax: 8, label: "Orange", hex: "#E07A12", environment: "Near-neutral to mildly alkaline — deprotonation shifts colour toward orange." },
    { phMin: 9, phMax: 10, label: "Reddish-brown", hex: "#9E4A14", environment: "Alkaline — deeper reddish-brown tones." },
  ],
  anchors: [
    [3, "#F6D923"],
    [5, "#F2E394"],
    [7.5, "#E07A12"],
    [9.5, "#9E4A14"],
  ],
  citation:
    "Demirtas et al. (2025). Zein–Curcumin Composite Edible Films for Intelligent Packaging: A Natural pH-Sensing Indicator to Monitor Sea Bream Freshness. Foods, 14(22), 3846.",
  citationUrl: "https://doi.org/10.3390/foods14223846",
  formulationNote:
    "The published study evaluates zein-based curcumin films for fish freshness. That formulation differs from BIOBROWN's indicator format, so the exact colour intensity or response of the published films is not guaranteed in BIOBROWN. This study is scientific reference material, not BIOBROWN experimental evidence.",
  variationNote:
    "Actual colours vary with curcumin loading, film matrix, solvent, thickness, storage, lighting and formulation. Treat every swatch as a representative interpolation, not an exact colour measurement.",
});

export const PIGMENT_REFERENCES: Record<PigmentId, PigmentReference> = deepFreeze({
  cabbage: CABBAGE_REFERENCE,
  curcumin: CURCUMIN_REFERENCE,
});

/** Additional curcumin context source (Han et al., 2023). */
export const CURCUMIN_CONTEXT_SOURCE = deepFreeze({
  citation:
    "Han et al. (2023). Development and Characterization of an Edible Zein/Shellac Composite Film Loaded with Curcumin. Foods, 12(8), 1577.",
  url: "https://doi.org/10.3390/foods12081577",
});

/** Find the literature band covering a pH (bands are step ranges, e.g. pH 4–6 → Violet). */
export function bandAtPh(ref: PigmentReference, ph: number): PigmentBand {
  const clamped = Math.max(ref.phRange[0], Math.min(ref.phRange[1], ph));
  const band =
    ref.bands.find((b) => clamped >= b.phMin && clamped <= b.phMax) ??
    [...ref.bands].sort((a, b) => Math.abs(a.phMin - clamped) - Math.abs(b.phMin - clamped))[0];
  return band;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

/**
 * Representative display colour at a pH, linearly interpolated between band
 * anchors in RGB space. This is a visual aid only — it is NOT an experimental
 * colour measurement and must be labelled as such wherever it is shown.
 */
export function representativeColorAtPh(ref: PigmentReference, ph: number): string {
  const clamped = Math.max(ref.phRange[0], Math.min(ref.phRange[1], ph));
  const anchors = ref.anchors;
  if (clamped <= anchors[0][0]) return anchors[0][1];
  if (clamped >= anchors[anchors.length - 1][0]) return anchors[anchors.length - 1][1];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [p0, h0] = anchors[i];
    const [p1, h1] = anchors[i + 1];
    if (clamped >= p0 && clamped <= p1) {
      const t = p1 === p0 ? 0 : (clamped - p0) / (p1 - p0);
      const c0 = hexToRgb(h0);
      const c1 = hexToRgb(h1);
      return rgbToHex(c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t);
    }
  }
  return anchors[0][1];
}

/** CSS gradient for the continuous reference strip, sampled from the anchors. */
export function referenceStripGradient(ref: PigmentReference): string {
  const [lo, hi] = ref.phRange;
  const stops = ref.anchors.map(([ph, hex]) => `${hex} ${(((ph - lo) / (hi - lo)) * 100).toFixed(1)}%`);
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

/* ------------------------------------------------------------------ */
/* BIOBROWN calibration checkpoints (pH 4 / 7 / 10 per pigment)        */
/* ------------------------------------------------------------------ */

export type CalibrationStatus = "pending" | "measured";

export interface CalibrationCheckpoint {
  pigment: PigmentId;
  bufferPh: number;
  /** Literature reference colour at this buffer pH (hex + band label). */
  referenceHex: string;
  referenceLabel: string;
  /**
   * Actual BIOBROWN measurement with a known buffer, when supplied.
   * `null` until a genuine measurement exists — never fill with fictional values.
   */
  actualHex: string | null;
  actualLabel: string | null;
  status: CalibrationStatus;
}

export const CALIBRATION_BUFFER_PHS = [4, 7, 10] as const;

export function calibrationCheckpoints(pigment: PigmentId): CalibrationCheckpoint[] {
  const ref = PIGMENT_REFERENCES[pigment];
  return CALIBRATION_BUFFER_PHS.map((bufferPh) => {
    const band = bandAtPh(ref, bufferPh);
    return {
      pigment,
      bufferPh,
      referenceHex: band.hex,
      referenceLabel: band.label,
      actualHex: null,
      actualLabel: null,
      status: "pending" as const,
    };
  });
}

export const CALIBRATION_PENDING_LABEL = "BIOBROWN-SPECIFIC CALIBRATION PENDING" as const;

/* ------------------------------------------------------------------ */
/* Source separation tags                                              */
/* ------------------------------------------------------------------ */

export type ResearchSource =
  | "recorded-reference"
  | "reported-endpoint"
  | "trend-projection"
  | "literature-reference"
  | "biobrown-calibration-pending"
  | "hardware-live";

export const SOURCE_LABEL: Record<ResearchSource, string> = {
  "recorded-reference": "Recorded project data (120-hour experiment)",
  "reported-endpoint": "Reported endpoint — BIO BROWN results document",
  "trend-projection": "Trend-based projection — not measured",
  "literature-reference": "Literature reference — published study",
  "biobrown-calibration-pending": "BIOBROWN calibration — pending measurement",
  "hardware-live": "Live hardware reading",
};
