import { deltaE76, rgbToHsv, rgbToLab, rgbToHex, type Lab, type RGB } from "./color.ts";
import type { Appearance } from "../data/experiment.ts";

/**
 * Local (in-browser) cauliflower photo analysis. Pure pixel processing — no model, no network.
 * Every threshold below is a documented heuristic and depends on lighting / white balance.
 */

export const METHOD_NOTES = {
  segmentation:
    "Background colour = median of the outer image border. Pixels differing from it by ΔE*ab > 14 (and not leaf-green) form a mask; the largest connected region is kept. If that region covers <8 % or >92 % of the frame, a central ellipse (60 % of width/height) is used instead and the result is flagged low-confidence.",
  discoloured:
    "A masked pixel counts as discoloured when it is yellowed (CIELAB b* ≥ 20 with L* ≥ 55) or browned (L* < 62, chroma ≥ 14, Lab hue 25°–100°). Discoloured % = discoloured pixels ÷ masked pixels, measured on a ≤256 px working image.",
  spots: "Spots = connected groups of browned pixels (≥4 px, ≤3 % of the mask). They are visual blobs only — no organism or cause is inferred.",
  gloss: "Wetness proxy = share of near-white, low-chroma specular highlights (L* > 95, chroma < 6) inside the mask. Highlights can also come from the flash or a glossy surface, so condensation cannot be confirmed from a photo.",
  categories:
    "Severe: browning ≥ 25 % (or ≥ 12 % with ≥ 60 % discoloured). Noticeable: browning ≥ 8 % or yellowing ≥ 60 %. Visible yellowing: discoloured ≥ 12 % or mean b* ≥ 20. Slight cream: discoloured ≥ 3 % or mean b* ≥ 14. Otherwise bright white. Poor image quality, or a failed segmentation on a non-good image, returns “Uncertain”.",
  deltaE: "ΔE*ab (CIE76) between the mean mask colour and the stored initial reference image's mean colour. Shown only when a valid initial reference exists.",
} as const;

export type Category = Appearance | "Uncertain";
export type Level = "good" | "fair" | "poor";

export interface QualityReport {
  level: Level;
  meanL: number;
  contrast: number;
  sharpness: number;
  clippedPct: number;
  darkPct: number;
  issues: string[];
}

export interface AnalysisResult {
  source: "image-analysis";
  engine: "local-pixel-analysis";
  width: number;
  height: number;
  quality: QualityReport;
  segmentation: { method: "background-contrast" | "central-region-fallback"; coveragePct: number; backgroundHex: string };
  meanRgb: RGB;
  meanHex: string;
  hsv: [number, number, number];
  lab: Lab;
  colourDescription: string;
  discolouredPct: number;
  yellowingPct: number;
  browningPct: number;
  spotCount: number;
  glossPct: number;
  wetness: "none apparent" | "possible" | "likely glossy";
  deltaE: number | null;
  category: Category;
  confidence: "low" | "moderate" | "high";
  observations: string[];
}

const WORK = 256;

function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

function labHue(a: number, b: number) {
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

function workImage(canvas: HTMLCanvasElement) {
  const scale = Math.min(1, WORK / Math.max(canvas.width, canvas.height));
  const w = Math.max(8, Math.round(canvas.width * scale));
  const h = Math.max(8, Math.round(canvas.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(canvas, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

function components(flag: Uint8Array, w: number, h: number) {
  const label = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  const queue = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!flag[i] || label[i] !== -1) continue;
    const id = sizes.length;
    let head = 0, tail = 0, size = 0;
    queue[tail++] = i;
    label[i] = id;
    while (head < tail) {
      const p = queue[head++];
      size++;
      const x = p % w, y = (p - x) / w;
      if (x > 0 && flag[p - 1] && label[p - 1] === -1) { label[p - 1] = id; queue[tail++] = p - 1; }
      if (x < w - 1 && flag[p + 1] && label[p + 1] === -1) { label[p + 1] = id; queue[tail++] = p + 1; }
      if (y > 0 && flag[p - w] && label[p - w] === -1) { label[p - w] = id; queue[tail++] = p - w; }
      if (y < h - 1 && flag[p + w] && label[p + w] === -1) { label[p + w] = id; queue[tail++] = p + w; }
    }
    sizes.push(size);
  }
  return { label, sizes };
}

export function describeColour(lab: Lab): string {
  const [L, a, b] = lab;
  const chroma = Math.hypot(a, b);
  if (L < 40) return "dark brown / very dark";
  if (chroma < 6 && L > 85) return "near-white";
  if (b >= 20 && L >= 55) return L > 75 ? "pale yellow" : "yellow";
  if (b >= 10 && L > 75) return "cream";
  if (L < 62 && b >= 8) return "brownish";
  if (L > 75) return "off-white";
  return "grey / shaded";
}

export function analyzeCanvas(canvas: HTMLCanvasElement, referenceLab: Lab | null = null): AnalysisResult {
  const { w, h, data } = workImage(canvas);
  const n = w * h;
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  const R = new Uint8Array(n), G = new Uint8Array(n), Bl = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    R[i] = data[i * 4]; G[i] = data[i * 4 + 1]; Bl[i] = data[i * 4 + 2];
    const lab = rgbToLab([R[i], G[i], Bl[i]]);
    L[i] = lab[0]; A[i] = lab[1]; B[i] = lab[2];
  }

  // ---- image quality ----
  let sumL = 0, clipped = 0, dark = 0;
  for (let i = 0; i < n; i++) { sumL += L[i]; if (L[i] > 98) clipped++; if (L[i] < 8) dark++; }
  const meanL = sumL / n;
  let varL = 0;
  for (let i = 0; i < n; i++) varL += (L[i] - meanL) ** 2;
  const contrast = Math.sqrt(varL / n);
  let lapSum = 0, lapSq = 0, lapN = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const lap = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w];
    lapSum += lap; lapSq += lap * lap; lapN++;
  }
  const sharpness = lapN ? lapSq / lapN - (lapSum / lapN) ** 2 : 0;
  const issues: string[] = [];
  let sev = 0;
  const bump = (to: Level) => { sev = Math.max(sev, to === "poor" ? 2 : 1); };
  if (meanL < 25) { issues.push("Image is very dark — colours cannot be judged reliably."); bump("poor"); }
  else if (meanL < 38) { issues.push("Image is rather dark; colour values will be biased low."); bump("fair"); }
  if (meanL > 88 && clipped / n > 0.2) { issues.push("Large over-exposed (clipped) areas — detail and colour are lost."); bump("poor"); }
  else if (clipped / n > 0.06) { issues.push("Some highlights are clipped (glare or flash)."); bump("fair"); }
  if (contrast < 6) { issues.push("Very low contrast — the subject barely separates from its surroundings."); bump("poor"); }
  if (sharpness < 6) { issues.push("Image looks blurred or out of focus."); bump("poor"); }
  else if (sharpness < 25) { issues.push("Slightly soft focus."); bump("fair"); }
  if (Math.min(canvas.width, canvas.height) < 160) { issues.push("Image resolution is very low (shorter side < 160 px)."); bump("poor"); }

  const level: Level = sev === 2 ? "poor" : sev === 1 ? "fair" : "good";

  // ---- segmentation ----
  const border = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const br: number[] = [], bg: number[] = [], bb: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < border || y < border || x >= w - border || y >= h - border) {
      const i = y * w + x; br.push(R[i]); bg.push(G[i]); bb.push(Bl[i]);
    }
  }
  const bgRgb: RGB = [median(br), median(bg), median(bb)];
  const bgLab = rgbToLab(bgRgb);
  const isLeaf = (i: number) => {
    const [hh, s, v] = rgbToHsv([R[i], G[i], Bl[i]]);
    return hh >= 70 && hh <= 170 && s > 25 && v > 15;
  };
  const fg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (deltaE76([L[i], A[i], B[i]], bgLab) > 14 && !isLeaf(i)) fg[i] = 1;
  }
  const { label, sizes } = components(fg, w, h);
  let best = -1, bestSize = 0;
  sizes.forEach((s, id) => { if (s > bestSize) { bestSize = s; best = id; } });
  let method: "background-contrast" | "central-region-fallback" = "background-contrast";
  const mask = new Uint8Array(n);
  if (best >= 0 && bestSize / n >= 0.08 && bestSize / n <= 0.92) {
    for (let i = 0; i < n; i++) if (label[i] === best) mask[i] = 1;
  } else {
    method = "central-region-fallback";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / (w * 0.3), dy = (y - h / 2) / (h * 0.3);
      const i = y * w + x;
      if (dx * dx + dy * dy <= 1 && !isLeaf(i)) mask[i] = 1;
    }
  }
  let m = 0;
  for (let i = 0; i < n; i++) m += mask[i];
  const emptyMask = m < 40;

  // ---- statistics in mask ----
  let sr = 0, sg = 0, sb = 0, sL = 0, sA = 0, sB = 0, yel = 0, brown = 0, gloss = 0;
  const brownFlag = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    sr += R[i]; sg += G[i]; sb += Bl[i]; sL += L[i]; sA += A[i]; sB += B[i];
    const chroma = Math.hypot(A[i], B[i]);
    const hue = labHue(A[i], B[i]);
    const isBrown = L[i] < 62 && chroma >= 14 && hue >= 25 && hue <= 100;
    const isYellow = !isBrown && B[i] >= 20 && L[i] >= 55;
    if (isBrown) { brown++; brownFlag[i] = 1; }
    if (isYellow) yel++;
    if (L[i] > 95 && chroma < 6) gloss++;
  }
  const mm = Math.max(1, m);
  const meanRgb: RGB = [sr / mm, sg / mm, sb / mm];
  const lab: Lab = [sL / mm, sA / mm, sB / mm];
  const hsv = rgbToHsv(meanRgb);
  const comp = components(brownFlag, w, h);
  let spotCount = 0;
  for (const s of comp.sizes) if (s >= 4 && s <= 0.03 * mm) spotCount++;
  const discolouredPct = ((yel + brown) / mm) * 100;
  const glossPct = (gloss / mm) * 100;
  const wetness = glossPct > 4 ? "likely glossy" : glossPct > 1 ? "possible" : "none apparent";

  // ---- category ----
  const yellowingPct = (yel / mm) * 100, browningPct = (brown / mm) * 100;
  let category: Category;
  if (browningPct >= 25 || (browningPct >= 12 && discolouredPct >= 60)) category = "Severe visible deterioration";
  else if (browningPct >= 8 || yellowingPct >= 60) category = "Noticeable discoloration";
  else if (discolouredPct >= 12 || lab[2] >= 20) category = "Visible yellowing";
  else if (discolouredPct >= 3 || lab[2] >= 14) category = "Slight cream coloration";
  else category = "Bright white";

  const fallback = method === "central-region-fallback";
  let confidence: AnalysisResult["confidence"] = level === "good" && !fallback ? "high" : level === "poor" || (fallback && level === "fair") ? "low" : "moderate";
  if (fallback && level === "good") confidence = "low";
  if (level === "poor" || emptyMask || (fallback && level !== "good")) {
    category = "Uncertain";
    confidence = "low";
  }

  const observations: string[] = [];
  if (category === "Uncertain") observations.push("The photo cannot be interpreted confidently, so no category is assigned. Retake it in even daylight, in focus, with the whole curd in frame.");
  else {
    observations.push(`Mean colour of the detected region is ${describeColour(lab)} (L* ${lab[0].toFixed(1)}, b* ${lab[2].toFixed(1)}).`);
    observations.push(`${discolouredPct.toFixed(1)} % of the detected surface is visibly yellowed or browned (${yellowingPct.toFixed(1)} % yellowing, ${browningPct.toFixed(1)} % browning).`);
    observations.push(spotCount > 0 ? `${spotCount} distinct dark spot region${spotCount === 1 ? "" : "s"} detected — visual blobs only; cause is not inferred.` : "No distinct dark spots detected.");
    observations.push(`Surface-highlight proxy for wetness: ${wetness} (${glossPct.toFixed(1)} % specular pixels).`);
  }
  if (fallback) observations.push("The cauliflower could not be separated from the background automatically; a central region was assumed.");
  if (deltaEOrNull(lab, referenceLab) === null) observations.push("No initial reference image stored, so ΔE is not reported.");

  return {
    source: "image-analysis",
    engine: "local-pixel-analysis",
    width: canvas.width,
    height: canvas.height,
    quality: { level, meanL, contrast, sharpness, clippedPct: (clipped / n) * 100, darkPct: (dark / n) * 100, issues },
    segmentation: { method, coveragePct: (m / n) * 100, backgroundHex: rgbToHex(bgRgb) },
    meanRgb,
    meanHex: rgbToHex(meanRgb),
    hsv,
    lab,
    colourDescription: describeColour(lab),
    discolouredPct,
    yellowingPct,
    browningPct,
    spotCount,
    glossPct,
    wetness,
    deltaE: deltaEOrNull(lab, referenceLab),
    category,
    confidence,
    observations,
  };
}

function deltaEOrNull(lab: Lab, ref: Lab | null) {
  return ref ? deltaE76(lab, ref) : null;
}

export const CATEGORY_ORDER: Category[] = ["Bright white", "Slight cream coloration", "Visible yellowing", "Noticeable discoloration", "Severe visible deterioration"];
