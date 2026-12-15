"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenText, FlaskConical, ScanEye, TriangleAlert } from "lucide-react";
import Sprite from "@/components/Sprite";
import type { PigmentId } from "@/data/experiment";
import {
  CALIBRATION_PENDING_LABEL,
  CABBAGE_REFERENCE,
  CURCUMIN_CONTEXT_SOURCE,
  CURCUMIN_REFERENCE,
  PIGMENT_REFERENCES,
  bandAtPh,
  calibrationCheckpoints,
  referenceStripGradient,
  representativeColorAtPh,
} from "@/data/research";

const TABS: { id: PigmentId; ref: typeof CABBAGE_REFERENCE | typeof CURCUMIN_REFERENCE }[] = [
  { id: "cabbage", ref: CABBAGE_REFERENCE },
  { id: "curcumin", ref: CURCUMIN_REFERENCE },
];

export default function PigmentLab() {
  const [pigment, setPigment] = useState<PigmentId>("cabbage");
  const ref = PIGMENT_REFERENCES[pigment];
  const [lo, hi] = ref.phRange;
  const [ph, setPh] = useState<number>(7);

  const clampedPh = Math.max(lo, Math.min(hi, ph));
  const band = bandAtPh(ref, clampedPh);
  const swatch = useMemo(() => representativeColorAtPh(ref, clampedPh), [ref, clampedPh]);
  const checkpoints = calibrationCheckpoints(pigment);

  const choose = (id: PigmentId) => {
    setPigment(id);
    const [nlo, nhi] = PIGMENT_REFERENCES[id].phRange;
    setPh(Math.max(nlo, Math.min(nhi, ph)));
  };

  const intTicks = useMemo(() => {
    const out: number[] = [];
    for (let v = Math.ceil(lo); v <= hi; v++) out.push(v);
    return out;
  }, [lo, hi]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <span className="pixel-badge">PIGMENT LABORATORY</span>
      <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Two pigments. Two separate scales.</h1>
      <p className="mt-4 max-w-3xl text-[18px] text-graphite">
        Interactive literature references for <strong className="text-ink">red cabbage anthocyanin</strong> and <strong className="text-ink">curcumin</strong>. These scales show how the natural materials can
        respond to pH in published studies. They are <strong className="text-ink">not calibrated BIOBROWN scales</strong> — BIOBROWN-specific calibration at pH 4, 7 and 10 is still pending, and no fictional measurements are shown.
      </p>

      {/* three-way separation */}
      <div className="mt-8 grid gap-4 md:grid-cols-3" aria-label="Three kinds of colour information — kept separate">
        <div className="pixel-card p-4" style={{ borderTop: "10px solid #7355A3" }}>
          <h2 className="text-[15px] font-extrabold uppercase tracking-wide">1 · Literature reference</h2>
          <p className="mt-1 text-[14px] text-graphite">Colours and ranges reported in published studies. What the pigments can do — in other formulations, under other conditions.</p>
        </div>
        <div className="pixel-card p-4" style={{ borderTop: "10px solid #128E44" }}>
          <h2 className="text-[15px] font-extrabold uppercase tracking-wide">2 · BIOBROWN reported observations</h2>
          <p className="mt-1 text-[14px] text-graphite">Colour changes documented during the 120-hour experiment (see <Link href="/results" className="font-bold text-ink underline underline-offset-2">Experimental Results</Link>). Colour-based estimates, not meter readings.</p>
        </div>
        <div className="pixel-card p-4" style={{ borderTop: "10px solid #FF5E24" }}>
          <h2 className="text-[15px] font-extrabold uppercase tracking-wide">3 · BIOBROWN calibration</h2>
          <p className="mt-1 text-[14px] text-graphite">Future measurements of BIOBROWN&apos;s own indicators against known pH buffers. Until supplied: pending — never invented.</p>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-2 text-[14px] font-bold text-graphite">
        <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden /> A colour indicator alone does not prove food freshness or safety.
      </p>

      {/* pigment tabs */}
      <div role="tablist" aria-label="Pigment reference" className="mt-8 grid gap-3 sm:grid-cols-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={pigment === t.id}
            onClick={() => choose(t.id)}
            className={`flex items-center gap-4 border-[3px] border-ink p-4 text-left transition-transform hover:-translate-y-0.5 ${pigment === t.id ? "bg-white shadow-[6px_6px_0_#101828]" : "bg-cream/70"}`}
            style={{ borderTop: `12px solid ${t.id === "cabbage" ? "#7355A3" : "#E2B43B"}` }}
          >
            <Sprite name={t.id === "cabbage" ? "cabbage" : "turmeric"} size={5} />
            <span>
              <span className="font-pixel block text-[2.2rem]">{t.ref.name}</span>
              <span className="text-[14px] text-graphite">Literature pH {t.ref.phRange[0]}–{t.ref.phRange[1]} · separate calibration interface</span>
            </span>
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={`${ref.name} literature reference`} className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* ---------- interactive reference ---------- */}
        <section className="pixel-card p-4 sm:p-6" aria-labelledby="ph-selector-h">
          <h2 id="ph-selector-h" className="flex items-center gap-2 text-[17px] font-extrabold">
            <FlaskConical size={21} aria-hidden /> Interactive pH reference — {ref.name}
          </h2>
          <span className="pixel-badge mt-3 inline-block">LITERATURE REFERENCE</span>

          {/* continuous strip */}
          <div className="mt-4" aria-hidden>
            <div className="relative h-12 border-[3px] border-ink" style={{ background: referenceStripGradient(ref) }}>
              <span
                className="absolute top-[-8px] h-[60px] w-[6px] -translate-x-1/2 bg-ink ring-2 ring-white"
                style={{ left: `${((clampedPh - lo) / (hi - lo)) * 100}%`, transition: "left 0.25s ease" }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[12px] font-bold text-graphite">
              <span>pH {lo}</span>
              <span>pH {hi}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ref.bands.map((b) => (
                <span
                  key={b.label}
                  className={`flex items-center gap-1.5 border-2 border-ink px-2 py-1 text-[12px] font-bold ${band.label === b.label ? "bg-ink text-white" : "bg-white"}`}
                >
                  <span className="inline-block h-3 w-3 border border-ink" style={{ background: b.hex }} aria-hidden />
                  pH {b.phMin === b.phMax ? b.phMin : `${b.phMin}–${b.phMax}`} · {b.label}
                </span>
              ))}
            </div>
          </div>

          {/* big swatch */}
          <div className="mt-5 flex flex-wrap items-center gap-5 border-[3px] border-ink bg-cream/60 p-4">
            <div
              className="h-28 w-28 shrink-0 border-[3px] border-ink shadow-[5px_5px_0_#101828]"
              style={{ background: swatch, transition: "background 0.3s ease" }}
              role="img"
              aria-label={`Representative ${ref.shortName} colour at pH ${clampedPh.toFixed(1)}: ${band.label}`}
            />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-extrabold uppercase tracking-wide text-graphite">Selected pH · {ref.name}</div>
              <div className="pixel-text text-[3.4rem] leading-none">pH {clampedPh.toFixed(1)}</div>
              <div className="mt-1 text-[19px] font-extrabold leading-tight">{band.label}</div>
              <p className="mt-1 text-[14px] text-graphite">{band.environment}</p>
            </div>
          </div>
          <p className="mt-2 text-[13px] text-graphite">
            The swatch is a representative visual interpolation between published colour ranges — smoothly blended for display. It is not an exact experimental colour measurement, and real samples vary (see below).
          </p>

          {/* slider */}
          <label className="mt-5 block text-[14px] font-extrabold uppercase tracking-wide text-graphite" htmlFor="ph-range">
            Select pH ({lo}–{hi})
          </label>
          <input
            id="ph-range"
            type="range"
            min={lo}
            max={hi}
            step={0.1}
            value={clampedPh}
            onChange={(e) => setPh(Number(e.target.value))}
            className="mt-2 h-4 w-full cursor-pointer accent-[#FF5E24]"
            aria-valuetext={`pH ${clampedPh.toFixed(1)}, ${band.label}`}
          />
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Jump to pH value">
            {intTicks.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPh(v)}
                aria-pressed={Math.round(clampedPh) === v}
                className={`pixel-text min-h-11 min-w-11 border-2 border-ink px-2 text-[1.3rem] leading-none transition-transform hover:-translate-y-0.5 ${Math.round(clampedPh) === v ? "bg-signal" : "bg-white"}`}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3 border-t-2 border-dashed border-ink/20 pt-4 text-[14px] leading-snug text-graphite">
            <p>
              <strong className="text-ink">Source:</strong>{" "}
              <a href={ref.citationUrl} target="_blank" rel="noreferrer noopener" className="font-bold text-ink underline underline-offset-2">
                {ref.citation}
              </a>
            </p>
            <p><strong className="text-ink">Formulation note:</strong> {ref.formulationNote}</p>
            <p><strong className="text-ink">Why colours vary:</strong> {ref.variationNote}</p>
            <p className="flex items-center gap-2 font-bold text-ink">
              <span className="inline-block h-3 w-3 border-2 border-ink bg-signal" aria-hidden />
              Calibration status: {CALIBRATION_PENDING_LABEL}
            </p>
            {pigment === "curcumin" && (
              <p>
                <strong className="text-ink">Additional context:</strong>{" "}
                <a href={CURCUMIN_CONTEXT_SOURCE.url} target="_blank" rel="noreferrer noopener" className="font-bold text-ink underline underline-offset-2">
                  {CURCUMIN_CONTEXT_SOURCE.citation}
                </a>
              </p>
            )}
          </div>
        </section>

        {/* ---------- calibration checkpoints ---------- */}
        <section className="pixel-card-cream p-4 sm:p-6" aria-labelledby="cal-h">
          <h2 id="cal-h" className="text-[17px] font-extrabold">
            BIOBROWN calibration checkpoints — {ref.name}
          </h2>
          <p className="mt-1 text-[14px] text-graphite">
            Three-point buffer test (pH 4 · 7 · 10) planned for BIOBROWN&apos;s own indicator. Reference colours are literature values; the BIOBROWN measurement column stays empty until a real buffer test is supplied.
          </p>
          <div className="mt-4 space-y-3">
            {checkpoints.map((cp) => (
              <div key={cp.bufferPh} className="border-[3px] border-ink bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="pixel-text text-[2rem] leading-none">Buffer pH {cp.bufferPh}</span>
                  <span className="border-2 border-ink bg-turmeric px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide">Pending</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-[14px]">
                  <div className="border-2 border-ink bg-cream/60 p-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-graphite">Literature reference</div>
                    <span className="mt-1 inline-block h-8 w-10 border-2 border-ink align-middle" style={{ background: cp.referenceHex }} aria-hidden />
                    <div className="mt-1 font-bold">{cp.referenceLabel}</div>
                  </div>
                  <div className="border-2 border-dashed border-ink/50 p-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-graphite">Actual BIOBROWN measurement</div>
                    <div className="mt-1 font-bold text-graphite">— not measured yet</div>
                    <div className="mt-0.5 text-[12px] font-semibold">{CALIBRATION_PENDING_LABEL}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[14px] text-graphite">
            When buffer photographs exist, measure them with the existing{" "}
            <Link href="/pigment-scanner" className="font-bold text-ink underline underline-offset-2">Pigment Scanner</Link> (this browser can store your own calibration references there) and record the measured colour here — a literature swatch must never be copied into the measurement column.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/pigment-scanner" className="btn btn-sm"><ScanEye size={17} /> Open Pigment Scanner <ArrowRight size={16} /></Link>
            <Link href="/results" className="btn btn-sm"><BookOpenText size={17} /> BIOBROWN reported series</Link>
          </div>
        </section>
      </div>

      <p className="mt-8 border-2 border-dashed border-ink/40 bg-white/60 p-4 text-[14px] text-graphite">
        <strong className="text-ink">Never merged.</strong> Literature colours (this page), BIOBROWN&apos;s reported 120-hour observations (<Link href="/results" className="font-bold text-ink underline underline-offset-2">Experimental Results</Link>), and future BIOBROWN buffer calibrations are three different kinds of evidence. Published fish-packaging outcomes are never presented as BIOBROWN cauliflower results, and the pH slider above is a reference tool — not a sensor.
      </p>
    </div>
  );
}
