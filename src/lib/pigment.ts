import { deltaE76, rgbToHex, rgbToHsv, rgbToLab, type Lab, type RGB } from "./color.ts";
import { NOMINAL_SWATCH, type PigmentId } from "../data/experiment.ts";
import { hexToRgb } from "./color.ts";

export interface PigmentSample {
  rgb: RGB;
  hex: string;
  lab: Lab;
  hsv: [number, number, number];
  pixels: number;
  /** Spread of the region (median ΔE to the median colour) — high = non-uniform region. */
  spread: number;
}

export interface RefEntry {
  label: string;
  ph: number | null;
  lab: Lab;
  hex: string;
  origin: "user-calibration" | "nominal-palette";
}

export function samplePixels(data: Uint8ClampedArray | Uint8Array): PigmentSample | null {
  const r: number[] = [], g: number[] = [], b: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    r.push(data[i]); g.push(data[i + 1]); b.push(data[i + 2]);
  }
  if (r.length < 25) return null;
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const rgb: RGB = [med(r), med(g), med(b)];
  const lab = rgbToLab(rgb);
  const step = Math.max(1, Math.floor(r.length / 2000));
  const d: number[] = [];
  for (let i = 0; i < r.length; i += step) d.push(deltaE76(rgbToLab([r[i], g[i], b[i]]), lab));
  return { rgb, hex: rgbToHex(rgb), lab, hsv: rgbToHsv(rgb), pixels: r.length, spread: med(d) };
}

export function sampleCanvas(canvas: HTMLCanvasElement): PigmentSample | null {
  const scale = Math.min(1, 200 / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale)), h = Math.max(1, Math.round(canvas.height * scale));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(canvas, 0, 0, w, h);
  return samplePixels(ctx.getImageData(0, 0, w, h).data);
}

/** Provisional references from the nominal palette (display colours, not a photometric calibration). */
export function nominalReferences(pigment: PigmentId): RefEntry[] {
  return Object.entries(NOMINAL_SWATCH[pigment]).map(([label, hex]) => ({
    label, ph: null, hex, lab: rgbToLab(hexToRgb(hex)), origin: "nominal-palette" as const,
  }));
}

export interface Match {
  entry: RefEntry;
  deltaE: number;
  quality: "close" | "approximate" | "no reliable match";
}

export function nearest(lab: Lab, refs: RefEntry[]): Match | null {
  if (!refs.length) return null;
  let best = refs[0], bd = Infinity;
  for (const r of refs) {
    const d = deltaE76(lab, r.lab);
    if (d < bd) { bd = d; best = r; }
  }
  return { entry: best, deltaE: bd, quality: bd <= 15 ? "close" : bd <= 30 ? "approximate" : "no reliable match" };
}
