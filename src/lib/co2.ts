/**
 * MQ-135 → illustrative CO2 estimate.
 *
 * Published calibration (López Angulo, 2024):
 *   log10(Rs/R0) = −0.3679·log10(CO2) + 0.8819
 *   CO2 = 10^[(log10(Rs/R0) − 0.8819) / −0.3679]
 * Voltage divider (Winsen, 2021):  Rs = (Vc / Vout − 1) · RL
 *
 * The Arduino Uno ADC is 10-bit: Vout/Vc = ADC / 1023 (assumes the ADC reference equals Vc).
 * Hence Rs = (1023/ADC − 1)·RL. The live sketch exists (arduino/biobrown_live) but no verified
 * circuit schematic / module datasheet is available here, so RL is NOT assumed. It cancels when
 * Rs is expressed relative to the condition's own initial reading Rs(0 h) — the calibration anchor:
 *   Rs0/R0 is fixed by the reference concentration C_ref (default 430 ppm) via the published curve.
 *   Rs/R0 = (Rs/Rs0) · (Rs0/R0),  Rs/Rs0 = (1023/ADC − 1) / (1023/ADC0 − 1)
 *
 * Not modelled: temperature / relative-humidity compensation of the MQ-135 (no validated
 * environmental correction exists for this experiment). Values > ~1000 ppm extrapolate beyond
 * the curve's two reference points.
 */

export const ADC_MAX = 1023;
export const CURVE_SLOPE = -0.3679;
export const CURVE_INTERCEPT = 0.8819;
export const DEFAULT_REFERENCE_PPM = 430;

export interface Co2Params {
  /** Assumed CO2 concentration at the initial (0 h) reading, ppm. */
  referencePpm: number;
}

export const DEFAULT_CO2_PARAMS: Co2Params = { referencePpm: DEFAULT_REFERENCE_PPM };

/** Dimensionless sensor resistance term (RL cancels in ratios): 1023/ADC − 1  ( = Rs / RL ). */
export function rsOverRl(adc: number): number {
  return ADC_MAX / adc - 1;
}

/** Rs/R0 implied by the published curve for a given CO2 ppm. */
export function ratioFromPpm(ppm: number): number {
  return Math.pow(10, CURVE_SLOPE * Math.log10(ppm) + CURVE_INTERCEPT);
}

/** CO2 (ppm) from Rs/R0 using the rearranged published equation. */
export function ppmFromRatio(rsR0: number): number {
  return Math.pow(10, (Math.log10(rsR0) - CURVE_INTERCEPT) / CURVE_SLOPE);
}

export interface Co2Estimate {
  adc: number;
  rsOverRs0: number;
  rsOverR0: number;
  ppm: number;
}

/** Estimate CO2 for one ADC reading, anchored to the same box's initial ADC reading. */
export function estimateCo2(adc: number, adc0: number, params: Co2Params = DEFAULT_CO2_PARAMS): Co2Estimate {
  const rsOverRs0 = rsOverRl(adc) / rsOverRl(adc0);
  const rsOverR0 = rsOverRs0 * ratioFromPpm(params.referencePpm);
  return { adc, rsOverRs0, rsOverR0, ppm: ppmFromRatio(rsOverR0) };
}

/** Estimate the whole series; values rounded to the nearest 10 ppm for display. */
export function estimateSeries(adcSeries: readonly number[], params: Co2Params = DEFAULT_CO2_PARAMS): Co2Estimate[] {
  return adcSeries.map((a) => estimateCo2(a, adcSeries[0], params));
}

export function roundPpm(ppm: number): number {
  return Math.round(ppm / 10) * 10;
}
