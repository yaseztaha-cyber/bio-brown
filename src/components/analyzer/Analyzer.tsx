"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Clock,
  Droplets,
  FlaskConical,
  Info,
  Leaf,
  Printer,
  Radio,
  ScanSearch,
  Scale,
  Thermometer,
  Trash2,
  Wind,
} from "lucide-react";
import ImageWorkbench from "@/components/ImageWorkbench";
import Sprite from "@/components/Sprite";
import { CONDITION_LABEL, DATA, HOURS, type Appearance, type Condition } from "@/data/experiment";
import { SHELF_LIFE_METHOD, SHELF_LIFE_REFERENCES } from "@/data/shelfLifeReferences";
import { estimateCo2, roundPpm } from "@/lib/co2";
import { type Lab } from "@/lib/color";
import { analyzeCanvas, type AnalysisResult } from "@/lib/imageAnalysis";
import { reconnectLive, useLiveState } from "@/lib/live";
import { createLocalStore } from "@/lib/localStore";
import {
  estimateShelfLife,
  formatDays,
  STATUS_LABEL,
  type ShelfStatus,
} from "@/lib/shelfLife";
import { useAppState } from "@/lib/store";

type Source = "recorded" | "live" | "manual";
type RefImg = { lab: Lab; hex: string; at: string } | null;
const refStore = createLocalStore<RefImg>("biobrown:cauli-ref:v1", null);

interface SensorView {
  valid: boolean;
  label: string;
  provenance: "recorded-reference" | "hardware-live" | "manual";
  temp?: number;
  rh?: number;
  mass?: number | null;
  adc?: number;
  co2?: number;
  elapsed?: number | null;
  recordedAppearance: Appearance | null;
  note: string;
}

const TONE = {
  good: { bg: "#D1FADF", fg: "#05603A", border: "#128E44" },
  warn: { bg: "#FEF0C7", fg: "#7A2E0E", border: "#E2B43B" },
  bad: { bg: "#FEE4E2", fg: "#912018", border: "#FF5E24" },
  muted: { bg: "#F2F4F7", fg: "#475467", border: "#98A2B3" },
} as const;
type Tone = keyof typeof TONE;

const STATUS_TONE: Record<ShelfStatus, Tone> = {
  fresh: "good",
  "use-soon": "warn",
  "at-limit": "warn",
  "past-limit": "bad",
  unsafe: "bad",
};

const STATUS_NOTE: Record<ShelfStatus, string> = {
  fresh: "The model predicts usable quality remains at these conditions.",
  "use-soon": "Plan to use it soon — quality is close to the estimated limit.",
  "at-limit": "The estimate has reached its limit. Inspect before use; do not rely on the number alone.",
  "past-limit": "Elapsed time or storage conditions put the produce beyond the estimated quality life.",
  unsafe: "A food-safety red flag is set. Discard it — the model cannot certify safety.",
};

const PROVENANCE: Record<SensorView["provenance"], string> = {
  "recorded-reference": "recorded-reference",
  "hardware-live": "hardware-live",
  manual: "manual input",
};

function parseNum(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function parseElapsed(value: string): number | null {
  const n = parseNum(value);
  return n !== undefined && n >= 0 ? n : null;
}

function toPreview(canvas: HTMLCanvasElement, max = 768, quality = 0.82) {
  const k = Math.min(1, max / Math.max(canvas.width, canvas.height));
  const out = document.createElement("canvas");
  out.width = Math.round(canvas.width * k);
  out.height = Math.round(canvas.height * k);
  out.getContext("2d")!.drawImage(canvas, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", quality);
}

function tempReading(t?: number): { label: string; tone: Tone; note: string } {
  if (t === undefined) return { label: "No reading", tone: "muted", note: "No temperature value is available." };
  if (t <= -0.8) return { label: "Freezing risk", tone: "bad", note: "At or below −0.8 °C, freezing injury can begin." };
  if (t <= 1.5) return { label: "Optimum cold chain", tone: "good", note: "Near the published 0 °C optimum." };
  if (t <= 8) return { label: "Cool, above optimum", tone: "warn", note: "Cooler than room temperature, but quality still declines faster than at 0 °C." };
  if (t <= 15) return { label: "Too warm", tone: "bad", note: "Respiration is several times the 0 °C rate." };
  return { label: "Warm — rapid loss", tone: "bad", note: "Room-temperature storage shortens cauliflower life to a few days." };
}

function rhReading(rh?: number): { label: string; tone: Tone; note: string } {
  if (rh === undefined) return { label: "No reading", tone: "muted", note: "No humidity value is available." };
  if (rh >= 95) return { label: "Optimum 95–98 %", tone: "good", note: "Near the recommended relative humidity." };
  if (rh >= 90) return { label: "Slightly below optimum", tone: "warn", note: "Some extra transpiration is likely." };
  if (rh >= 80) return { label: "Low — wilting risk", tone: "warn", note: "Water loss accelerates below the optimum." };
  return { label: "Very low — rapid water loss", tone: "bad", note: "Strong wilting and shrivel risk." };
}

function massReading(mass?: number | null): { label: string; tone: Tone; note: string } {
  if (mass === undefined || mass === null) return { label: "Not measured", tone: "muted", note: "Mass loss needs a load cell or manual entry." };
  if (mass >= 5) return { label: "At 5 % reference limit", tone: "bad", note: "Visible shrivel is likely at or beyond this heuristic limit." };
  if (mass >= 2) return { label: "Moderate", tone: "warn", note: "Measurable water loss; appearance may start to change." };
  return { label: "Low", tone: "good", note: "Little cumulative mass loss recorded." };
}

function co2Reading(ppm?: number): string {
  if (ppm === undefined) return "No ADC reading, so no CO₂ estimate.";
  if (ppm < 1000) return "Near ambient / low accumulation.";
  if (ppm < 5000) return "Elevated relative to fresh air — an illustrative gas-load indicator only.";
  return "High gas load relative to fresh air. MQ-135 is not selective and this is not a measured CO₂ concentration.";
}

function categoryTone(category: AnalysisResult["category"]): Tone {
  if (category === "Bright white") return "good";
  if (category === "Slight cream coloration" || category === "Visible yellowing") return "warn";
  if (category === "Noticeable discoloration" || category === "Severe visible deterioration") return "bad";
  return "muted";
}

function ToneBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const c = TONE[tone];
  return (
    <span className="inline-flex items-center gap-1.5 border-2 border-ink px-2 py-0.5 text-[12px] font-extrabold" style={{ background: c.bg, color: c.fg }}>
      {children}
    </span>
  );
}

function SensorStat({
  icon,
  title,
  value,
  unit,
  tone,
  status,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  unit?: string;
  tone: Tone;
  status: string;
  detail: string;
}) {
  const c = TONE[tone];
  return (
    <div className="border-2 border-ink bg-white p-3" style={{ borderTop: `8px solid ${c.border}` }}>
      <div className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-wide text-graphite">
        <span className="text-ink" aria-hidden>{icon}</span>
        {title}
      </div>
      <div className="pixel-text mt-2 text-[2.5rem] leading-none">
        {value}
        {unit && <span className="text-[1.1rem]"> {unit}</span>}
      </div>
      <div className="mt-2"><ToneBadge tone={tone}>{status}</ToneBadge></div>
      <p className="mt-2 text-[13px] leading-snug text-graphite">{detail}</p>
    </div>
  );
}

function FactorRow({ label, value, detail }: { label: string; value: number; detail: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  const color = value >= 0.85 ? "#128E44" : value >= 0.6 ? "#E2B43B" : value >= 0.35 ? "#FF5E24" : "#D92D20";
  return (
    <div className="border-2 border-ink bg-white p-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-[14px] font-extrabold">{label}</div>
        <div className="pixel-text text-[1.6rem] leading-none">{pct}%</div>
      </div>
      <div className="mt-2 h-3 w-full border-2 border-ink bg-cream" role="img" aria-label={`${label} multiplier ${pct} percent`}>
        <div className="h-full" style={{ width: `${Math.max(3, pct)}%`, background: color }} />
      </div>
      <p className="mt-1 text-[12px] leading-snug text-graphite">{detail}</p>
    </div>
  );
}

export default function Analyzer() {
  const { day, referencePpm } = useAppState();
  const live = useLiveState();
  const ref = refStore.use();

  const [source, setSource] = useState<Source>("recorded");
  const [condition, setCondition] = useState<Condition>("prototype");
  const [manual, setManual] = useState({ temp: "22.0", rh: "85", mass: "0", elapsed: "" });
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [photo, setPhoto] = useState<{ r: AnalysisResult; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [flags, setFlags] = useState({ mould: false, offOdour: false, slime: false });
  const [copied, setCopied] = useState(false);

  const onCanvas = useCallback((c: HTMLCanvasElement | null) => {
    setCanvas(c);
    setPhoto(null);
    setBusy(c !== null);
  }, []);

  useEffect(() => {
    if (!canvas) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const result = analyzeCanvas(canvas, ref?.lab ?? null);
      setPhoto({ r: result, preview: toPreview(canvas) });
      setBusy(false);
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [canvas, ref]);

  // Reopen a previously approved Arduino when this page loads, so live mode can
  // work without a detour through /live. Quiet: failure leaves the current state.
  useEffect(() => {
    void reconnectLive({ silent: true });
  }, []);

  const sensor = useMemo<SensorView>(() => {
    if (source === "recorded") {
      const d = DATA[condition];
      const adc = d.adc[day];
      return {
        valid: true,
        label: `${CONDITION_LABEL[condition]} · Day ${day} (${HOURS[day]} h)`,
        provenance: "recorded-reference",
        temp: d.temp[day],
        rh: d.rh[day],
        mass: d.massLoss[day],
        adc,
        co2: roundPpm(estimateCo2(adc, d.adc[0], { referencePpm }).ppm),
        elapsed: HOURS[day] / 24,
        recordedAppearance: d.appearanceCategory[day],
        note: d.observations[day],
      };
    }
    if (source === "live") {
      const reading = live.reading;
      const adc = reading?.adc;
      const anchor = live.adcAnchor ?? undefined;
      return {
        valid: reading?.temp !== undefined && reading?.rh !== undefined,
        label: reading ? "Live Arduino session" : "No live packet received",
        provenance: "hardware-live",
        temp: reading?.temp,
        rh: reading?.rh,
        mass: reading?.massLoss ?? null,
        adc,
        co2: adc !== undefined && anchor !== undefined ? roundPpm(estimateCo2(adc, anchor, { referencePpm }).ppm) : undefined,
        elapsed: parseElapsed(manual.elapsed),
        recordedAppearance: null,
        note: reading
          ? `Last packet received at ${new Date(reading.receivedAt).toLocaleTimeString("en-GB")}. Live values are never smoothed.`
          : "Connect the Arduino on the Live mode page, then return here. You can also enter the values manually.",
      };
    }
    const temp = parseNum(manual.temp);
    const rh = parseNum(manual.rh);
    const mass = parseNum(manual.mass);
    return {
      valid: temp !== undefined && rh !== undefined,
      label: "Manual scenario",
      provenance: "manual",
      temp,
      rh,
      mass: mass ?? null,
      adc: undefined,
      co2: undefined,
      elapsed: parseElapsed(manual.elapsed),
      recordedAppearance: null,
      note: "Enter readings from your own sensor, or use this to test a storage scenario.",
    };
  }, [source, condition, day, live.reading, live.adcAnchor, manual, referencePpm]);

  const photoCategory: Appearance | null =
    photo && photo.r.category !== "Uncertain" && photo.r.confidence !== "low" ? photo.r.category : null;
  const appearance: Appearance | null = photoCategory ?? sensor.recordedAppearance;
  const appearanceSource = photoCategory
    ? "Local photo analysis"
    : sensor.recordedAppearance
      ? `Recorded appearance · Day ${day}${photo ? " (photo not applied)" : ""}`
      : photo
        ? "Not assessed — photo confidence too low"
        : "Not assessed";

  const estimate = sensor.valid
    ? estimateShelfLife({
        tempC: sensor.temp ?? Number.NaN,
        rhPct: sensor.rh ?? Number.NaN,
        massLossPct: sensor.mass ?? null,
        appearance,
        elapsedDays: sensor.elapsed ?? null,
        redFlags: flags,
      })
    : null;

  const statusTone: Tone = estimate ? STATUS_TONE[estimate.status] : "muted";

  const summary = useMemo(() => {
    const lines = [
      "BIO BROWN — combined cauliflower assessment",
      `Generated: ${new Date().toLocaleString()}`,
      `Source: ${sensor.label} (${PROVENANCE[sensor.provenance]})`,
      `Sensor: ${sensor.temp !== undefined ? `${sensor.temp.toFixed(1)} °C` : "no temperature"} · ${sensor.rh !== undefined ? `${sensor.rh.toFixed(0)} % RH` : "no humidity"}${sensor.mass !== null && sensor.mass !== undefined ? ` · ${sensor.mass.toFixed(1)} % mass loss` : ""}${sensor.co2 !== undefined ? ` · ~${sensor.co2} ppm CO₂ (illustrative)` : ""}`,
      `Visual input: ${appearance ?? "not assessed"} (${appearanceSource})${photo ? ` · ${photo.r.discolouredPct.toFixed(1)} % discoloured, ${photo.r.browningPct.toFixed(1)} % browned, ${photo.r.spotCount} spot region(s), quality ${photo.r.quality.level}` : ""}`,
    ];
    if (estimate) {
      lines.push(
        `Status: ${STATUS_LABEL[estimate.status]}`,
        `Estimated usable life left: ${formatDays(estimate.remainingDays)} days (range ${formatDays(estimate.rangeDays[0])}–${formatDays(estimate.rangeDays[1])})`,
        `Environmental potential from harvest: ${formatDays(estimate.environmentalDays)} days${estimate.elapsedDays !== null ? `; elapsed ${estimate.elapsedDays.toFixed(1)} days` : ""}.`,
        `Confidence: ${estimate.confidence}`,
        `Factors: ${estimate.factors.map((f) => `${f.label} ${Math.round(f.value * 100)}%`).join("; ")}`,
      );
      if (estimate.advisories.length > 0) lines.push("Advisories:", ...estimate.advisories.map((a) => `- ${a}`));
    } else {
      lines.push("No estimate: a valid temperature and relative-humidity reading are required.");
    }
    lines.push(
      "Method: " + SHELF_LIFE_METHOD,
      "This is a quality estimate from published postharvest data and documented heuristics. It is not a microbiological safety test. Discard if mould, off-odour or slime is present.",
    );
    return lines.join("\n");
  }, [estimate, sensor, appearance, appearanceSource, photo]);

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard can be blocked; the print view still works */
    }
  };

  const headline = estimate
    ? estimate.status === "unsafe"
      ? "Do not eat"
      : `${formatDays(estimate.remainingDays)} day${estimate.remainingDays === 1 ? "" : "s"} left`
    : "Add temperature + humidity";
  const rangeLabel = estimate
    ? estimate.rangeDays[1] < 1
      ? "limit reached"
      : `${formatDays(estimate.rangeDays[0])}–${formatDays(estimate.rangeDays[1])} days`
    : "—";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pixel-badge">SHELF-LIFE + ANALYZER</span>
          <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Will it still be good?</h1>
          <p className="mt-3 max-w-3xl text-[17px] text-graphite">
            Combine sensor readings with a photograph of the curd. The page shows what the sensors say, what the photo shows, and a transparent
            shelf-life estimate built from published cauliflower postharvest data. It is a quality estimate — never a food-safety guarantee.
          </p>
        </div>
        <Sprite name="cauliflower" size={6} className="float hidden sm:block" />
      </div>

      {/* ---------------- inputs ---------------- */}
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="pixel-card p-4 sm:p-5" aria-labelledby="sensor-input-heading">
          <h2 id="sensor-input-heading" className="font-pixel text-[2.2rem]">1 · Sensor input</h2>
          <div role="group" aria-label="Sensor data source" className="mt-3 flex flex-wrap gap-2">
            {([["recorded", "Recorded reference"], ["live", "Live hardware"], ["manual", "Manual scenario"]] as const).map(([key, label]) => (
              <button key={key} className={`btn btn-sm ${source === key ? "btn-dark" : ""}`} aria-pressed={source === key} onClick={() => setSource(key)}>
                {label}
              </button>
            ))}
          </div>

          {source === "recorded" && (
            <div className="mt-4">
              <div className="flex flex-wrap gap-2">
                {(["prototype", "control"] as Condition[]).map((c) => (
                  <button key={c} className={`btn btn-sm ${condition === c ? "btn-primary" : ""}`} aria-pressed={condition === c} onClick={() => setCondition(c)}>
                    {CONDITION_LABEL[c]}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[15px]">
                <strong>{sensor.label}.</strong> {sensor.note}
              </p>
              <p className="mt-1 text-[13px] text-graphite">
                The recorded dataset is read-only and never modified by this page. Use the bottom day dock (or Ctrl/Alt+Shift+0–5) to change the day.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[14px] sm:grid-cols-4">
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">Temp</span>{sensor.temp?.toFixed(1)} °C</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">RH</span>{sensor.rh?.toFixed(0)} %</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">Mass loss</span>{sensor.mass?.toFixed(1)} %</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">MQ-135</span>{sensor.adc ?? "—"} ADC</div>
              </div>
            </div>
          )}

          {source === "live" && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2 text-[14px]">
                <ToneBadge tone={live.status === "live" ? "good" : live.status === "error" || live.status === "unsupported" ? "bad" : "muted"}>
                  <Radio size={13} /> {live.status.toUpperCase()}
                </ToneBadge>
                {live.portLabel && <span className="text-graphite">Port: <strong className="text-ink">{live.portLabel}</strong></span>}
                <span className="text-graphite">{live.received} sample{live.received === 1 ? "" : "s"}</span>
              </div>
              <p className="mt-3 text-[15px]">{sensor.note}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {live.status === "error" && live.supported && (
                  <button className="btn btn-sm" onClick={() => void reconnectLive()}>
                    <Radio size={15} /> Retry connection
                  </button>
                )}
                {!live.reading && (
                  <Link href="/live" className="btn btn-sm"><Radio size={15} /> Open Live mode</Link>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-[14px] sm:grid-cols-4">
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">Temp</span>{sensor.temp?.toFixed(2) ?? "—"} °C</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">RH</span>{sensor.rh?.toFixed(1) ?? "—"} %</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">Mass loss</span>{sensor.mass !== null && sensor.mass !== undefined ? `${sensor.mass.toFixed(1)} %` : "—"}</div>
                <div className="border-2 border-ink bg-cream p-2"><span className="block text-[12px] font-bold text-graphite">MQ-135</span>{sensor.adc ?? "—"} ADC</div>
              </div>
              <label className="mt-3 block text-[13px] font-bold">
                Days since harvest (optional)
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={manual.elapsed}
                  onChange={(e) => setManual((m) => ({ ...m, elapsed: e.target.value }))}
                  className="ml-2 w-28 border-2 border-ink bg-white px-2 py-1 text-[14px]"
                  placeholder="e.g. 2"
                />
              </label>
              <p className="mt-1 text-[12px] text-graphite">Live packets do not carry a harvest timestamp, so the remaining-life subtraction needs this optional value.</p>
            </div>
          )}

          {source === "manual" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-[13px] font-bold">
                Temperature (°C)
                <input type="number" step={0.1} value={manual.temp} onChange={(e) => setManual((m) => ({ ...m, temp: e.target.value }))} className="mt-1 w-full border-2 border-ink bg-white px-2 py-1.5 text-[15px]" />
              </label>
              <label className="text-[13px] font-bold">
                Relative humidity (%)
                <input type="number" min={0} max={100} step={1} value={manual.rh} onChange={(e) => setManual((m) => ({ ...m, rh: e.target.value }))} className="mt-1 w-full border-2 border-ink bg-white px-2 py-1.5 text-[15px]" />
              </label>
              <label className="text-[13px] font-bold">
                Cumulative mass loss (%)
                <input type="number" min={0} step={0.1} value={manual.mass} onChange={(e) => setManual((m) => ({ ...m, mass: e.target.value }))} className="mt-1 w-full border-2 border-ink bg-white px-2 py-1.5 text-[15px]" />
              </label>
              <label className="text-[13px] font-bold">
                Days since harvest (optional)
                <input type="number" min={0} step={0.5} value={manual.elapsed} onChange={(e) => setManual((m) => ({ ...m, elapsed: e.target.value }))} className="mt-1 w-full border-2 border-ink bg-white px-2 py-1.5 text-[15px]" placeholder="e.g. 2" />
              </label>
              <p className="text-[13px] text-graphite sm:col-span-2">{sensor.note}</p>
            </div>
          )}

          <div className="mt-4 border-t-2 border-dashed border-ink/25 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-bold">Provenance:</span>
              <code className="border border-ink/30 bg-cream px-1">{PROVENANCE[sensor.provenance]}</code>
              {sensor.co2 !== undefined && <span className="text-graphite">· MQ-135 CO₂ estimate ~{sensor.co2.toLocaleString("en-US")} ppm</span>}
            </div>
            <p className="mt-1 text-[12px] text-graphite">{co2Reading(sensor.co2)}</p>
          </div>
        </section>

        <section className="pixel-card-cream p-4 sm:p-5" aria-labelledby="photo-input-heading">
          <h2 id="photo-input-heading" className="font-pixel text-[2.2rem]">2 · Photo capture (optional)</h2>
          <p className="mt-1 text-[14px] text-graphite">
            Upload or take a photograph under even daylight with the curd filling the frame. It is analysed locally in your browser — no image is uploaded.
            A clear photo adds a visual appearance discount to the estimate.
          </p>
          <div className="mt-3">
            <ImageWorkbench onCanvas={onCanvas} scanning={busy} cropLabel="Analysis crop" emptyTitle="Drop a cauliflower photo" />
          </div>
          {busy && (
            <p className="mt-2 flex items-center gap-2 text-[14px] font-semibold"><ScanSearch size={16} /> Analysing pixels locally…</p>
          )}
          {photo && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ToneBadge tone={categoryTone(photo.r.category)}>
                <Camera size={13} /> {photo.r.category}
              </ToneBadge>
              <span className="text-[13px] text-graphite">confidence {photo.r.confidence} · quality {photo.r.quality.level}</span>
            </div>
          )}
          <div className="mt-4 border-t-2 border-dashed border-ink/25 pt-3 text-[13px]">
            <div className="font-bold">Initial reference image (for ΔE)</div>
            {ref ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-block h-6 w-6 border-2 border-ink" style={{ background: ref.hex }} />
                <span>Stored {new Date(ref.at).toLocaleDateString()} · {ref.hex}</span>
                <button className="btn btn-sm" onClick={() => refStore.set(null)}><Trash2 size={14} /> Clear</button>
              </div>
            ) : (
              <p className="mt-1 text-graphite">None stored. Analyse a fresh (0 h) photo under the same light, then store it here. Without it, ΔE is not reported.</p>
            )}
            <button
              className="btn btn-sm mt-2"
              onClick={() => photo && refStore.set({ lab: photo.r.lab, hex: photo.r.meanHex, at: new Date().toISOString() })}
              disabled={!photo || photo.r.category === "Uncertain"}
            >
              <Bookmark size={14} /> Use current photo as initial reference
            </button>
          </div>
          {!photo && sensor.recordedAppearance && (
            <p className="mt-3 border-l-4 border-turmeric pl-2 text-[13px] text-graphite">
              No photo yet. The recorded appearance for Day {day} (“{sensor.recordedAppearance}”) is used as the visual input instead.
            </p>
          )}
        </section>
      </div>

      {/* ---------------- combined assessment ---------------- */}
      <section className="mt-10" aria-labelledby="assessment-heading" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="assessment-heading" className="font-pixel text-[2.8rem]">Combined assessment</h2>
          <div className="flex flex-wrap gap-2 print-hide">
            <button className="btn btn-sm" onClick={copySummary} disabled={!estimate}>
              {copied ? <ClipboardCheck size={16} /> : <ClipboardCopy size={16} />} {copied ? "Copied" : "Copy summary"}
            </button>
            <button className="btn btn-sm" onClick={() => window.print()} disabled={!estimate}><Printer size={16} /> Print</button>
          </div>
        </div>

        {!estimate ? (
          <div className="pixel-card mt-3 flex items-start gap-3 p-5">
            <Info size={24} className="mt-0.5 shrink-0 text-graphite" aria-hidden />
            <div>
              <div className="font-pixel text-[2rem]">A valid temperature and humidity are required.</div>
              <p className="mt-1 text-[15px] text-graphite">Pick a recorded day, connect the Arduino, or enter manual readings. A photo is optional.</p>
            </div>
          </div>
        ) : (
          <div className="pixel-card mt-3 overflow-hidden">
            <div className="p-5 sm:p-6" style={{ background: TONE[statusTone].bg }}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToneBadge tone={statusTone}>{estimate.status === "unsafe" ? <AlertTriangle size={13} /> : <Leaf size={13} />} {STATUS_LABEL[estimate.status]}</ToneBadge>
                    <ToneBadge tone="muted"><Clock size={13} /> confidence {estimate.confidence}</ToneBadge>
                  </div>
                  <div className="pixel-text mt-3 text-[clamp(3.4rem,10vw,6.5rem)] leading-none">{headline}</div>
                  <p className="mt-1 max-w-2xl text-[16px] font-semibold" style={{ color: TONE[statusTone].fg }}>{STATUS_NOTE[estimate.status]}</p>
                </div>
                <div className="min-w-[190px] border-2 border-ink bg-white p-3">
                  <div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Plausible range</div>
                  <div className="pixel-text text-[2rem] leading-tight">{rangeLabel}</div>
                  <div className="mt-2 text-[13px] text-graphite">
                    {sensor.label}
                    <br />
                    <code className="border border-ink/30 bg-cream px-1">{PROVENANCE[sensor.provenance]}</code>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="border-2 border-ink bg-white p-3">
                  <div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Environmental potential</div>
                  <div className="pixel-text text-[2rem] leading-tight">{formatDays(estimate.environmentalDays)} days</div>
                  <p className="text-[12px] text-graphite">From harvest at these conditions, before mass-loss / appearance discounts.</p>
                </div>
                <div className="border-2 border-ink bg-white p-3">
                  <div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Elapsed storage</div>
                  <div className="pixel-text text-[2rem] leading-tight">{estimate.elapsedDays === null ? "—" : `${estimate.elapsedDays.toFixed(1)} days`}</div>
                  <p className="text-[12px] text-graphite">{estimate.elapsedDays === null ? "Not supplied — the figure assumes freshly harvested produce." : "Subtracted before the mass-loss and appearance discounts."}</p>
                </div>
                <div className="border-2 border-ink bg-white p-3">
                  <div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Visual input</div>
                  <div className="mt-1 text-[15px] font-extrabold">{appearance ?? "Not assessed"}</div>
                  <p className="text-[12px] text-graphite">{appearanceSource}</p>
                </div>
              </div>
            </div>

            <div className="border-t-[3px] border-ink p-5 sm:p-6">
              <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
                <div>
                  <h3 className="font-pixel text-[2rem]">Factor breakdown</h3>
                  <div className="mt-3 grid gap-2">
                    {estimate.factors.map((f) => <FactorRow key={f.key} label={f.label} value={f.value} detail={f.detail} />)}
                  </div>
                  <p className="mt-2 text-[12px] text-graphite">
                    Multipliers relative to base life. The estimate multiplies all factors, so a 70% factor removes about 30% of the remaining life.
                  </p>
                </div>
                <div>
                  <h3 className="font-pixel text-[2rem]">Advisories</h3>
                  {estimate.advisories.length === 0 ? (
                    <p className="mt-2 flex items-start gap-2 border-2 border-ink bg-white p-3 text-[14px]"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-leaf" /> No specific advisory was triggered by the supplied readings.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {estimate.advisories.map((a, i) => (
                        <li key={i} className="flex items-start gap-2 border-2 border-ink bg-white p-3 text-[14px]">
                          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-signal" aria-hidden />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-5 border-2 border-ink bg-white p-4">
                    <h4 className="flex items-center gap-2 text-[14px] font-extrabold uppercase tracking-wide text-graphite"><Scale size={16} /> Food-safety red flags</h4>
                    <p className="mt-1 text-[13px] text-graphite">These override the estimate. Check any that you can actually see or smell.</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      {([
                        ["mould", "Visible mould"],
                        ["offOdour", "Off-odour"],
                        ["slime", "Slime / soft rot"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 border-2 border-ink bg-cream px-2 py-1.5 text-[13px] font-bold">
                          <input
                            type="checkbox"
                            checked={flags[key]}
                            onChange={(e) => setFlags((f) => ({ ...f, [key]: e.target.checked }))}
                            className="h-4 w-4 accent-[#FF5E24]"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                    <p className="mt-2 border-l-4 border-signal pl-2 text-[12px] text-graphite">
                      Any red flag → discard. The estimator models quality, not pathogens; it cannot make spoiled food safe.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ---------------- sensor analysis ---------------- */}
      <section className="mt-10" aria-labelledby="sensor-results-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sensor-results-heading" className="font-pixel text-[2.6rem]">What the sensors say</h2>
          <ToneBadge tone={sensor.valid ? "good" : "muted"}>{PROVENANCE[sensor.provenance]}</ToneBadge>
        </div>
        <p className="mt-1 text-[14px] text-graphite">{sensor.label} — {sensor.note}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SensorStat
            icon={<Thermometer size={18} />}
            title="Temperature"
            value={sensor.temp !== undefined ? sensor.temp.toFixed(1) : "—"}
            unit={sensor.temp !== undefined ? "°C" : undefined}
            tone={tempReading(sensor.temp).tone}
            status={tempReading(sensor.temp).label}
            detail={tempReading(sensor.temp).note}
          />
          <SensorStat
            icon={<Droplets size={18} />}
            title="Relative humidity"
            value={sensor.rh !== undefined ? sensor.rh.toFixed(0) : "—"}
            unit={sensor.rh !== undefined ? "%" : undefined}
            tone={rhReading(sensor.rh).tone}
            status={rhReading(sensor.rh).label}
            detail={rhReading(sensor.rh).note}
          />
          <SensorStat
            icon={<Scale size={18} />}
            title="Cumulative mass loss"
            value={sensor.mass !== null && sensor.mass !== undefined ? sensor.mass.toFixed(1) : "—"}
            unit={sensor.mass !== null && sensor.mass !== undefined ? "%" : undefined}
            tone={massReading(sensor.mass).tone}
            status={massReading(sensor.mass).label}
            detail={massReading(sensor.mass).note}
          />
          <SensorStat
            icon={<FlaskConical size={18} />}
            title="Estimated CO₂ · MQ-135"
            value={sensor.co2 !== undefined ? sensor.co2.toLocaleString("en-US") : "—"}
            unit={sensor.co2 !== undefined ? "ppm" : undefined}
            tone={sensor.co2 === undefined ? "muted" : sensor.co2 < 1000 ? "good" : sensor.co2 < 5000 ? "warn" : "bad"}
            status={sensor.co2 === undefined ? "No estimate" : sensor.co2 < 1000 ? "Low" : sensor.co2 < 5000 ? "Elevated" : "High"}
            detail={co2Reading(sensor.co2)}
          />
        </div>
        <div className="mt-4 flex items-start gap-3 border-2 border-dashed border-ink/40 bg-white/70 p-3 text-[13px] text-graphite">
          <Wind size={18} className="mt-0.5 shrink-0" aria-hidden />
          <p>
            The CO₂ value is an illustrative estimate from the published MQ-135 curve, anchored to the first reading. It is not used as a separate
            shelf-life multiplier because the sensor is not selective for CO₂ or ethylene. Temperature, humidity, mass loss and appearance drive the estimate.
          </p>
        </div>
      </section>

      {/* ---------------- photo analysis ---------------- */}
      <section className="mt-10" aria-labelledby="photo-results-heading">
        <h2 id="photo-results-heading" className="font-pixel text-[2.6rem]">What the photo says</h2>
        {!photo ? (
          <div className="mt-3 flex flex-col items-center gap-3 border-2 border-dashed border-ink/40 bg-white/70 p-8 text-center">
            <Camera size={34} strokeWidth={1.8} aria-hidden />
            <p className="max-w-2xl text-[15px] text-graphite">
              No photo analysed yet. Add one above to measure colour, discoloured area, browning, spots and a wetness proxy. The local pixel analysis
              runs entirely in the browser; the deeper photo lab remains available at <Link href="/ai-lab" className="font-bold underline">AI Lab</Link>.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
            <div className="pixel-card p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.preview} alt="Analysed cauliflower specimen" className="w-full border-[3px] border-ink" />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ToneBadge tone={categoryTone(photo.r.category)}>{photo.r.category}</ToneBadge>
                <span className="text-[13px] text-graphite">confidence {photo.r.confidence}</span>
              </div>
            </div>
            <div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Mean colour</div><div className="mt-1 flex items-center gap-2"><span className="h-6 w-6 border-2 border-ink" style={{ background: photo.r.meanHex }} /><span className="font-bold">{photo.r.meanHex}</span></div><p className="text-[12px] text-graphite">{photo.r.colourDescription}</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Discoloured surface</div><div className="pixel-text text-[2rem] leading-tight">{photo.r.discolouredPct.toFixed(1)} %</div><p className="text-[12px] text-graphite">{photo.r.yellowingPct.toFixed(1)} % yellowing · {photo.r.browningPct.toFixed(1)} % browning</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Visible spots</div><div className="pixel-text text-[2rem] leading-tight">{photo.r.spotCount}</div><p className="text-[12px] text-graphite">Dark blob regions; no organism is inferred.</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Wetness proxy</div><div className="text-[15px] font-extrabold">{photo.r.wetness}</div><p className="text-[12px] text-graphite">{photo.r.glossPct.toFixed(1)} % specular pixels · glare can mimic condensation.</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">ΔE*ab vs reference</div><div className="pixel-text text-[2rem] leading-tight">{photo.r.deltaE === null ? "—" : photo.r.deltaE.toFixed(1)}</div><p className="text-[12px] text-graphite">{photo.r.deltaE === null ? "No initial reference stored." : "CIE76 colour difference."}</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">CIELAB</div><div className="pixel-text text-[1.6rem] leading-tight">{photo.r.lab[0].toFixed(1)} · {photo.r.lab[1].toFixed(1)} · {photo.r.lab[2].toFixed(1)}</div><p className="text-[12px] text-graphite">L* · a* · b*</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Image quality</div><div className="text-[15px] font-extrabold uppercase">{photo.r.quality.level}</div><p className="text-[12px] text-graphite">{photo.r.quality.issues.length ? photo.r.quality.issues[0] : "Exposure, contrast and focus acceptable."}</p></div>
                <div className="border-2 border-ink bg-white p-3"><div className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Segmentation</div><div className="text-[15px] font-extrabold">{photo.r.segmentation.method === "background-contrast" ? "Background contrast" : "Central fallback"}</div><p className="text-[12px] text-graphite">{photo.r.segmentation.coveragePct.toFixed(0)} % of frame · bg {photo.r.segmentation.backgroundHex}</p></div>
              </div>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px]">
                {photo.r.observations.map((o, i) => <li key={i}>{o}</li>)}
              </ul>
              <p className="mt-2 text-[12px] text-graphite">
                Local pixel analysis, not a diagnostic. Lighting and white balance change the numbers; a photograph cannot prove food safety or measure firmness.
                {photoCategory
                  ? ` The “${photoCategory}” category is used as the appearance discount.`
                  : ` The photo category is shown for information only and is not used as the appearance discount${photo.r.category === "Uncertain" ? " because it is uncertain" : " because the analysis confidence is low"}.`}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ---------------- method & references ---------------- */}
      <section className="mt-10" aria-labelledby="method-heading">
        <h2 id="method-heading" className="font-pixel text-[2.6rem]">Method &amp; references</h2>
        <div className="mt-3 border-[3px] border-ink bg-white p-4 sm:p-5">
          <p className="text-[15px]"><strong>How the estimate is built.</strong> {SHELF_LIFE_METHOD}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {SHELF_LIFE_REFERENCES.map((r) => (
              <article key={r.id} className="border-2 border-ink bg-cream p-3">
                <h3 className="text-[15px] font-extrabold">{r.short}</h3>
                <p className="mt-1 text-[13px] text-graphite">{r.citation}</p>
                <a className="mt-1 inline-block text-[13px] font-bold underline underline-offset-2" href={r.url} target="_blank" rel="noreferrer noopener">
                  Read the source
                </a>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-graphite">
                  {r.facts.map((f) => <li key={f}>{f}</li>)}
                </ul>
              </article>
            ))}
          </div>
          <div className="mt-4 border-2 border-dashed border-ink/50 bg-white p-3 text-[13px]">
            <h3 className="flex items-center gap-2 font-extrabold"><Info size={16} /> Limits</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-graphite">
              <li>The estimate is a quality guide derived from published average postharvest behaviour, not a measurement of your specific head.</li>
              <li>It does not model pathogens, ethylene exposure, bruising history or cultivar differences, and it cannot certify food safety.</li>
              <li>Humidity, condensation, mass-loss and appearance adjustments are documented heuristics; the temperature scaling is the strongest evidence-based factor.</li>
              <li>Discard cauliflower with visible mould, an off-odour or slime regardless of the estimated days.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
