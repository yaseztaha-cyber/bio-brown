/**
 * BIO BROWN — official recorded experimental dataset (single source of truth).
 *
 * These are the exact project records. They are deep-frozen and must never be
 * mutated, replaced by random values, or overwritten with animated display values.
 */

export type Condition = "control" | "prototype";
export type PigmentId = "cabbage" | "curcumin";
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const DAYS: readonly DayIndex[] = [0, 1, 2, 3, 4, 5] as const;
export const HOURS: readonly number[] = [0, 24, 48, 72, 96, 120] as const;

export const CONDITION_LABEL: Record<Condition, string> = {
  control: "Sealed control",
  prototype: "Six-perforation prototype",
};
export const CONDITION_DETAIL: Record<Condition, string> = {
  control: "Box with zero ventilation openings",
  prototype: "BIO BROWN box with six ventilation openings",
};

export type Appearance = "Bright white" | "Slight cream coloration" | "Visible yellowing" | "Noticeable discoloration" | "Severe visible deterioration";

export interface IndicatorRecord {
  colour: string;
  ph: number;
}

export interface ConditionRecord {
  temp: readonly number[];
  rh: readonly number[];
  adc: readonly number[];
  massLoss: readonly number[];
  turmeric: readonly IndicatorRecord[];
  cabbage: readonly IndicatorRecord[];
  observations: readonly string[];
  /** Categorisation of the recorded appearance observation into the photo-analysis vocabulary. */
  appearanceCategory: readonly Appearance[];
}

const ind = (rows: [string, number][]): IndicatorRecord[] => rows.map(([colour, ph]) => ({ colour, ph }));

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const v of Object.values(obj as Record<string, unknown>)) deepFreeze(v);
  }
  return obj;
}

export const DATA: Readonly<Record<Condition, ConditionRecord>> = deepFreeze({
  prototype: {
    temp: [22.4, 22.8, 23.1, 22.7, 23.3, 23.0],
    rh: [76, 81, 83, 84, 85, 86],
    adc: [182, 189, 202, 218, 236, 254],
    massLoss: [0.0, 0.4, 0.9, 1.4, 1.9, 2.4],
    turmeric: ind([
      ["Bright yellow", 6.0],
      ["Bright yellow", 6.1],
      ["Deep yellow", 6.4],
      ["Deep yellow", 6.8],
      ["Yellow-orange", 7.1],
      ["Yellow-orange", 7.4],
    ]),
    cabbage: ind([
      ["Violet-blue", 6.0],
      ["Violet-blue", 6.1],
      ["Blue-violet", 6.4],
      ["Blue", 6.8],
      ["Blue", 7.1],
      ["Blue–steel blue", 7.4],
    ]),
    observations: [
      "Firm, bright-white curd; tight florets.",
      "Firm and bright white; surface remained dry.",
      "Still firm and white; no visible wilting or condensation.",
      "Slight cream tint on the outer tips; firm texture.",
      "Light cream coloration along exposed edges; no visible mould.",
      "Pale cream-yellow appearance; mild softening; curd remained intact.",
    ],
    appearanceCategory: [
      "Bright white",
      "Bright white",
      "Bright white",
      "Slight cream coloration",
      "Slight cream coloration",
      "Visible yellowing",
    ],
  },
  control: {
    temp: [22.5, 23.0, 23.4, 23.1, 23.6, 23.3],
    rh: [78, 89, 93, 95, 96, 96],
    adc: [184, 206, 239, 280, 328, 375],
    massLoss: [0.0, 0.3, 0.8, 1.6, 2.9, 4.3],
    turmeric: ind([
      ["Bright yellow", 6.0],
      ["Deep yellow", 6.4],
      ["Yellow-orange", 7.1],
      ["Orange", 7.8],
      ["Dark orange", 8.3],
      ["Orange-brown", 8.8],
    ]),
    cabbage: ind([
      ["Violet-blue", 6.0],
      ["Blue-violet", 6.4],
      ["Blue", 7.1],
      ["Steel blue", 7.8],
      ["Blue-teal", 8.3],
      ["Teal-green", 8.8],
    ]),
    observations: [
      "Firm, bright-white curd; tight florets.",
      "Light condensation mist on the lid; dull-white surface.",
      "Water droplets on the curd; outer florets softening.",
      "Yellow-brown wet patches and noticeable musty odour.",
      "Spreading brown rot and early surface mould spots.",
      "Severe soft rot and dark browning; spoiled.",
    ],
    appearanceCategory: [
      "Bright white",
      "Bright white",
      "Bright white",
      "Noticeable discoloration",
      "Severe visible deterioration",
      "Severe visible deterioration",
    ],
  },
});

/** Nominal display swatches for the recorded colour names (illustrative display colours, NOT photometric calibration). */
export const NOMINAL_SWATCH: Record<PigmentId, Record<string, string>> = deepFreeze({
  cabbage: {
    "Violet-blue": "#6D5BB5",
    "Blue-violet": "#5A63B8",
    Blue: "#4A6FB5",
    "Blue–steel blue": "#4F78A3",
    "Steel blue": "#5280A0",
    "Blue-teal": "#3E8C94",
    "Teal-green": "#3C9A82",
  },
  curcumin: {
    "Bright yellow": "#F6D923",
    "Deep yellow": "#EDB918",
    "Yellow-orange": "#EC9A12",
    Orange: "#E07A12",
    "Dark orange": "#C85E10",
    "Orange-brown": "#9E4A14",
  },
});

export const PIGMENT_LABEL: Record<PigmentId, string> = {
  cabbage: "Red cabbage anthocyanin",
  curcumin: "Curcumin (turmeric)",
};

export function indicatorFor(c: Condition, p: PigmentId, day: DayIndex): IndicatorRecord {
  return p === "cabbage" ? DATA[c].cabbage[day] : DATA[c].turmeric[day];
}

/** Provenance tags — kept separate so replay values can never be mistaken for hardware readings. */
export type DataSource = "recorded-reference" | "replay-simulated" | "hardware-live" | "image-analysis";

/** Estimated-CO2 table supplied with the project brief (illustrative, for cross-checking the formula). */
export const SUPPLIED_CO2_ESTIMATES: Readonly<Record<Condition, readonly number[]>> = deepFreeze({
  control: [430, 630, 1050, 1870, 3450, 6010],
  prototype: [430, 490, 610, 790, 1040, 1360],
});

export const KEYBOARD_HINT = "Ctrl + 0–5 · fallback Alt + Shift + 0–5";
