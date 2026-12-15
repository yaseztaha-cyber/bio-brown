import { deltaE76, hexToRgb, rgbToLab, type Lab } from "./color.ts";
import {
  PIGMENT_REFERENCES,
  bandAtPh,
  representativeColorAtPh,
  type PigmentReference,
} from "../data/research.ts";
import type { PigmentId } from "../data/experiment.ts";

/**
 * Literature pigment model.
 *
 * Fits a measured colour (CIELAB) against the published reference progression for
 * one pigment at a time (sampled every 0.1 pH, colours interpolated in RGB space
 * from the literature band anchors in `src/data/research.ts`). The result is an
 * *uncalibrated literature estimate* — the published formulations differ from
 * BIOBROWN's, so this never replaces buffer calibration. When the measured colour
 * cannot plausibly be that pigment (near-grey, or far from every literature
 * colour), the model says so instead of inventing a pH.
 */

export interface PigmentEstimate {
  pigment: PigmentId;
  /** Best-fitting pH in 0.1 steps (only meaningful when quality is not "no reliable match"). */
  ph: number;
  bandLabel: string;
  /** ΔE*ab (CIE76) from the measured colour to the representative literature colour at `ph`. */
  deltaE: number;
  /** HSV saturation of the measured colour (0–100). */
  saturation: number;
  quality: "approximate literature match" | "weak literature match" | "no reliable match";
  /** Why the colour cannot be trusted as this pigment, or null when it can. */
  unreliableReason: string | null;
}

function bestFit(ref: PigmentReference, lab: Lab): { ph: number; deltaE: number } {
  const [lo, hi] = ref.phRange;
  let bestPh = lo;
  let bestDE = Infinity;
  for (let p = lo; p <= hi + 1e-9; p += 0.1) {
    const ph = Math.round(p * 10) / 10;
    const hex = representativeColorAtPh(ref, ph);
    const refLab = rgbToLab(hexToRgb(hex));
    const d = deltaE76(lab, refLab);
    if (d < bestDE) {
      bestDE = d;
      bestPh = ph;
    }
  }
  return { ph: bestPh, deltaE: bestDE };
}

export function estimatePigmentPh(
  pigment: PigmentId,
  lab: readonly [number, number, number],
  hsv: readonly [number, number, number],
): PigmentEstimate {
  const ref = PIGMENT_REFERENCES[pigment];
  const saturation = hsv[1];
  const { ph, deltaE } = bestFit(ref, [lab[0], lab[1], lab[2]]);
  const bandLabel = bandAtPh(ref, ph).label;

  // Near-grey / washed-out measurements (e.g. background, white card, glare) carry
  // almost no pigment information regardless of how they fit the scale.
  if (saturation < 12) {
    return {
      pigment,
      ph,
      bandLabel,
      deltaE,
      saturation,
      quality: "no reliable match",
      unreliableReason:
        "The measured colour is nearly grey (saturation only " +
        Math.round(saturation) +
        "%), so it carries almost no pigment information — it is most likely background, a white/grey surface, glare, or a washed-out region rather than the indicator itself. Draw a tighter box on the coloured part of the strip and scan again.",
    };
  }
  if (deltaE > 35) {
    return {
      pigment,
      ph,
      bandLabel,
      deltaE,
      saturation,
      quality: "no reliable match",
      unreliableReason:
        "The measured colour is far from every published " +
        ref.shortName.toLowerCase() +
        " reference colour (best ΔE " +
        deltaE.toFixed(0) +
        " at pH " +
        ph.toFixed(1) +
        "), so no pH is reported. Check that the box sits on the indicator colour under even lighting, with no shadows or background showing.",
    };
  }
  return {
    pigment,
    ph,
    bandLabel,
    deltaE,
    saturation,
    quality: deltaE <= 20 ? "approximate literature match" : "weak literature match",
    unreliableReason: null,
  };
}
