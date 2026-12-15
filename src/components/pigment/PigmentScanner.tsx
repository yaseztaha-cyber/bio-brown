"use client";

import { useCallback, useState } from "react";
import { Plus, ScanLine, Trash2 } from "lucide-react";
import ImageWorkbench from "@/components/ImageWorkbench";
import Sprite from "@/components/Sprite";
import {
  CONDITION_LABEL, DATA, HOURS, NOMINAL_SWATCH, PIGMENT_LABEL, indicatorFor, type Condition, type DayIndex, type PigmentId,
} from "@/data/experiment";

import { createLocalStore } from "@/lib/localStore";
import { nearest, nominalReferences, sampleCanvas, type PigmentSample, type RefEntry } from "@/lib/pigment";
import { estimatePigmentPh } from "@/lib/pigmentModel";
import { PIGMENT_REFERENCES } from "@/data/research";
import { setDay, useAppState } from "@/lib/store";

type Calib = { cabbage: RefEntry[]; curcumin: RefEntry[]; useNominal: boolean };
const calStore = createLocalStore<Calib>("biobrown:pigment-calibration:v1", { cabbage: [], curcumin: [], useNominal: false });

const COLOR: Record<Condition, string> = { prototype: "#128E44", control: "#FF5E24" };
const PIG_COLOR: Record<PigmentId, string> = { cabbage: "#7355A3", curcumin: "#E2B43B" };

type Scan = { kind: "replay"; pigment: PigmentId } | { kind: "photo"; pigment: PigmentId; sample: PigmentSample | null };

function phRangeForColour(pigment: PigmentId, colour: string) {
  const vals: number[] = [];
  (["prototype", "control"] as Condition[]).forEach((c) => {
    const arr = pigment === "cabbage" ? DATA[c].cabbage : DATA[c].turmeric;
    arr.forEach((r) => r.colour === colour && vals.push(r.ph));
  });
  return vals.length ? [Math.min(...vals), Math.max(...vals)] : null;
}

export default function PigmentScanner() {
  const { day } = useAppState();
  const cal = calStore.use();
  const [pigment, setPigment] = useState<PigmentId>("cabbage");
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scan, setScan] = useState<Scan | null>(null);
  const [label, setLabel] = useState("");
  const [phIn, setPhIn] = useState("");
  const [calMsg, setCalMsg] = useState<string | null>(null);

  const onCanvas = useCallback((c: HTMLCanvasElement | null) => {
    setCanvas(c);
    setScan(null);
  }, []);

  const choose = (p: PigmentId) => {
    setPigment(p);
    setScan(null);
  };

  const run = async () => {
    setScanning(true);
    setScan(null);
    await new Promise((r) => setTimeout(r, 1100));
    if (canvas) setScan({ kind: "photo", pigment, sample: sampleCanvas(canvas) });
    else setScan({ kind: "replay", pigment });
    setScanning(false);
  };

  const refs: RefEntry[] = [...cal[pigment], ...(cal.useNominal ? nominalReferences(pigment) : [])];
  const photoScan = scan?.kind === "photo" && scan.pigment === pigment ? scan : null;
  const match = photoScan?.sample ? nearest(photoScan.sample.lab, refs) : null;

  const addCal = () => {
    const s = photoScan?.sample;
    const ph = Number(phIn);
    if (!s) return setCalMsg("Scan a photograph of a reference swatch first.");
    if (!label.trim() || phIn.trim() === "" || !Number.isFinite(ph) || ph < 0 || ph > 14) return setCalMsg("Enter a label and a pH between 0 and 14 (from a pH meter or reference chart).");
    calStore.set({ ...cal, [pigment]: [...cal[pigment], { label: label.trim().slice(0, 40), ph, lab: s.lab, hex: s.hex, origin: "user-calibration" }] });
    setLabel(""); setPhIn(""); setCalMsg("Reference added.");
  };

  const pigments: PigmentId[] = ["cabbage", "curcumin"];
  const d = day as DayIndex;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pixel-badge">PIGMENT SCANNER</span>
          <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Read the indicator.</h1>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">
            Two natural indicators, two separate scales. Scan with no photograph to read the recorded result for the selected storage day, or scan your own indicator photo to measure its colour. pH values are <strong className="text-ink">colour-based estimates</strong>, not pH-meter readings.
          </p>
        </div>
        <div className="hidden gap-3 sm:flex">
          <Sprite name="cabbage" size={6} className="float" />
          <Sprite name="turmeric" size={6} className="float" style={{ animationDelay: "0.6s" }} />
        </div>
      </div>

      <div role="radiogroup" aria-label="Indicator pigment" className="mt-8 grid gap-3 sm:grid-cols-2">
        {pigments.map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={pigment === p}
            onClick={() => choose(p)}
            className={`flex items-center gap-4 border-[3px] border-ink p-4 text-left transition-transform hover:-translate-y-0.5 ${pigment === p ? "bg-white shadow-[6px_6px_0_#101828]" : "bg-cream/70"}`}
            style={{ borderTop: `12px solid ${PIG_COLOR[p]}` }}
          >
            <Sprite name={p === "cabbage" ? "cabbage" : "turmeric"} size={5} />
            <span>
              <span className="font-pixel block text-[2.2rem]">{PIGMENT_LABEL[p]}</span>
              <span className="text-[14px] text-graphite">{p === "cabbage" ? "Anthocyanin · violet → blue → teal-green as the box turns alkaline" : "Curcumin · yellow → orange → brown as the box turns alkaline"}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="pixel-card p-4 sm:p-5">
          <h2 className="font-pixel text-[2.2rem]">1 · Sample</h2>
          <p className="mt-1 text-[14px] text-graphite">Optional: add a photograph and drag a box around the indicator strip. Without a photograph, the scan returns the recorded replay for Day {day}.</p>
          <div className="mt-3">
            <ImageWorkbench onCanvas={onCanvas} scanning={scanning} cropLabel="Indicator region" emptyTitle="Drop an indicator photo" />
          </div>
          {!canvas && (
            <div className="relative mt-4 overflow-hidden border-[3px] border-ink bg-cream p-4">
              <div className="mb-2 text-[13px] font-bold uppercase tracking-wide text-graphite">Replay sample · Day {day} · {HOURS[day]} h</div>
              <div className="flex justify-around">
                {(["prototype", "control"] as Condition[]).map((c) => {
                  const rec = indicatorFor(c, pigment, d);
                  return (
                    <div key={c} className="flex flex-col items-center gap-1 text-center">
                      <Sprite name="flask" size={8} recolor={{ L: NOMINAL_SWATCH[pigment][rec.colour] }} title={`${CONDITION_LABEL[c]} indicator vial`} />
                      <span className="text-[14px] font-bold">{CONDITION_LABEL[c]}</span>
                    </div>
                  );
                })}
              </div>
              {scanning && <div className="scan-line" />}
            </div>
          )}
          <button className="btn btn-primary mt-4 w-full" onClick={run} disabled={scanning}>
            <ScanLine size={20} /> {scanning ? "Scanning…" : canvas ? `Scan ${pigment === "cabbage" ? "red cabbage" : "curcumin"} photo` : `Scan ${pigment === "cabbage" ? "red cabbage" : "curcumin"} · Day ${day}`}
          </button>
        </section>

        {/* ---------- results ---------- */}
        <section className="pixel-card-cream p-4 sm:p-5" aria-live="polite">
          <h2 className="font-pixel text-[2.2rem]">2 · Result</h2>
          {!scan && !scanning && <p className="mt-3 text-[16px] text-graphite">Press scan to read the {PIGMENT_LABEL[pigment].toLowerCase()} indicator.</p>}
          {scanning && <p className="mt-3 text-[16px] font-bold">Scanning indicator…</p>}

          {scan?.kind === "replay" && scan.pigment === pigment && !scanning && (
            <div className="pop mt-3 space-y-3">
              <span className="pixel-badge">SOURCE: DAY-BASED REPLAY · RECORDED</span>
              <p className="text-[14px] text-graphite">Selected Day {day} ({HOURS[day]} h). This result follows the day selector.</p>
              {(["prototype", "control"] as Condition[]).map((c) => {
                const rec = indicatorFor(c, pigment, d);
                return (
                  <div key={c} className="flex items-center gap-4 border-2 border-ink bg-white p-3" style={{ borderLeft: `10px solid ${COLOR[c]}` }}>
                    <span className="inline-block h-14 w-14 shrink-0 border-[3px] border-ink" style={{ background: NOMINAL_SWATCH[pigment][rec.colour] }} aria-hidden />
                    <div>
                      <div className="text-[14px] font-bold text-graphite">{CONDITION_LABEL[c]}</div>
                      <div className="text-[18px] font-extrabold leading-tight">{rec.colour}</div>
                      <div className="pixel-text text-[2.2rem] leading-none">estimated pH {rec.ph.toFixed(1)}</div>
                    </div>
                  </div>
                );
              })}
              <p className="text-[15px]">
                Difference at this checkpoint: <strong>{(indicatorFor("control", pigment, d).ph - indicatorFor("prototype", pigment, d).ph).toFixed(1)} pH units</strong> (control − prototype).
              </p>
            </div>
          )}

          {photoScan && !scanning && (
            <div className="pop mt-3 space-y-3">
              <span className="pixel-badge">SOURCE: YOUR PHOTO · MEASURED COLOUR</span>
              {!photoScan.sample ? (
                <p role="alert" className="border-2 border-ink bg-white p-3 font-semibold" style={{ borderLeft: "10px solid #FF5E24" }}>The selected region is too small to measure. Draw a larger box on the indicator.</p>
              ) : (
                <>
                  <div className="flex items-center gap-4 border-2 border-ink bg-white p-3">
                    <span className="inline-block h-16 w-16 shrink-0 border-[3px] border-ink" style={{ background: photoScan.sample.hex }} />
                    <div className="text-[15px]">
                      <div className="pixel-text text-[2rem] leading-none">{photoScan.sample.hex}</div>
                      RGB {photoScan.sample.rgb.join(", ")} · HSV {photoScan.sample.hsv.map((v) => Math.round(v)).join(", ")}
                      <br />CIELAB L* {photoScan.sample.lab[0].toFixed(1)}, a* {photoScan.sample.lab[1].toFixed(1)}, b* {photoScan.sample.lab[2].toFixed(1)}
                    </div>
                  </div>
                  {photoScan.sample.spread > 12 && <p className="text-[14px] font-semibold">The region is not uniform (spread ΔE {photoScan.sample.spread.toFixed(0)}); select a tighter box on the indicator for a better reading.</p>}
                  {!match || match.quality === "no reliable match" ? (
                    <ModelView pigment={pigment} sample={photoScan.sample} />
                  ) : (
                    <MatchView pigment={pigment} match={match} />
                  )}
                  <p className="text-[13px] text-graphite">Recorded replay values for Day {day} are kept separate: scan without a photograph to see them.</p>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* ---------- calibration ---------- */}
      <section className="pixel-card mt-8 p-4 sm:p-5">
        <h2 className="font-pixel text-[2.2rem]">Calibration · {PIGMENT_LABEL[pigment]}</h2>
        <p className="mt-1 max-w-3xl text-[14px] text-graphite">
          Each pigment keeps its own reference set — the two scales are never merged. References are stored in this browser only. Add a reference by scanning a photo of a swatch, then entering its pH from a pH meter or reference chart.
        </p>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-[14px] font-bold">Label
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. buffer pH 7" className="mt-1 block w-44 border-2 border-ink bg-white px-2 py-1.5 text-[16px]" />
              </label>
              <label className="text-[14px] font-bold">pH
                <input value={phIn} onChange={(e) => setPhIn(e.target.value)} inputMode="decimal" placeholder="7.0" className="mt-1 block w-20 border-2 border-ink bg-white px-2 py-1.5 text-[16px]" />
              </label>
              <button className="btn btn-sm" onClick={addCal}><Plus size={15} /> Add from last scan</button>
            </div>
            {calMsg && <p className="mt-2 text-[14px] font-semibold">{calMsg}</p>}
            <label className="mt-4 flex cursor-pointer items-start gap-2 text-[14px]">
              <input type="checkbox" checked={cal.useNominal} onChange={(e) => calStore.set({ ...cal, useNominal: e.target.checked })} className="mt-1 h-4 w-4" />
              <span><strong>Use provisional nominal palette</strong> — display colours for the recorded colour names. Gives a colour-name match only (never an exact pH) and is not a photometric calibration.</span>
            </label>
          </div>
          <ul className="space-y-2">
            {cal[pigment].length === 0 && <li className="text-[14px] text-graphite">No user references yet for this pigment.</li>}
            {cal[pigment].map((e, i) => (
              <li key={i} className="flex items-center gap-3 border-2 border-ink bg-white p-2 text-[15px]">
                <span className="inline-block h-7 w-7 border-2 border-ink" style={{ background: e.hex }} />
                <span className="flex-1"><strong>{e.label}</strong> · pH {e.ph}</span>
                <button className="btn btn-sm !p-1.5" aria-label={`Remove ${e.label}`} onClick={() => calStore.set({ ...cal, [pigment]: cal[pigment].filter((_, k) => k !== i) })}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- all-day comparison ---------- */}
      <section className="mt-8">
        <h2 className="font-pixel text-[2.4rem]">Recorded {PIGMENT_LABEL[pigment].toLowerCase()} · all checkpoints</h2>
        <div className="pixel-card mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-[15px]">
            <thead>
              <tr className="border-b-[3px] border-ink bg-cream text-left text-[13px] font-extrabold uppercase tracking-wide">
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Six-perforation prototype</th>
                <th className="px-3 py-2">Sealed control</th>
              </tr>
            </thead>
            <tbody>
              {HOURS.map((h, i) => (
                <tr key={h} onClick={() => setDay(i)} className={`cursor-pointer border-b border-ink/20 ${i === day ? "bg-signal/20 font-bold" : "hover:bg-mist/60"}`}>
                  <th className="px-3 py-2 text-left"><span className="pixel-text text-[1.4rem]">{h} h</span></th>
                  {(["prototype", "control"] as Condition[]).map((c) => {
                    const rec = indicatorFor(c, pigment, i as DayIndex);
                    return (
                      <td key={c} className="px-3 py-2">
                        <span className="mr-2 inline-block h-4 w-4 align-middle border-2 border-ink" style={{ background: NOMINAL_SWATCH[pigment][rec.colour] }} />
                        {rec.colour} · pH {rec.ph.toFixed(1)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function MatchView({ pigment, match }: { pigment: PigmentId; match: NonNullable<ReturnType<typeof nearest>> }) {
  const { entry, deltaE, quality } = match;
  const range = entry.origin === "nominal-palette" ? phRangeForColour(pigment, entry.label) : null;
  return (
    <div className="border-2 border-ink bg-white p-3" style={{ borderLeft: `10px solid ${quality === "no reliable match" ? "#E2B43B" : "#128E44"}` }}>
      <div className="flex items-center gap-3">
        <span className="inline-block h-8 w-8 border-2 border-ink" style={{ background: entry.hex }} />
        <div>
          <div className="text-[13px] font-bold uppercase tracking-wide text-graphite">Nearest {entry.origin === "user-calibration" ? "calibrated" : "provisional"} reference</div>
          <div className="text-[18px] font-extrabold">{entry.label}</div>
        </div>
      </div>
      <p className="mt-2 text-[15px]">ΔE*ab (CIE76) to that reference: <strong>{deltaE.toFixed(1)}</strong> — {quality}.</p>
      {quality === "no reliable match" ? (
        <p className="mt-1 text-[15px] font-semibold">The colour is too far from every reference to assign a pH. Add calibration swatches under the same lighting.</p>
      ) : entry.ph !== null ? (
        <p className="pixel-text mt-1 text-[2rem] leading-none">colour-based estimate ≈ pH {entry.ph.toFixed(1)}</p>
      ) : (
        <p className="mt-1 text-[15px]">
          Colour name match only{range ? `. In the recorded runs this colour appeared at pH ${range[0] === range[1] ? range[0].toFixed(1) : `${range[0].toFixed(1)}–${range[1].toFixed(1)}`}, which differs between boxes — no exact pH is assigned without calibration.` : "."}
        </p>
      )}
    </div>
  );
}

/**
 * Literature-model analysis used when no user calibration matches: fits the measured
 * colour against the published pH progression for the selected pigment (and, for
 * cross-checking, the other pigment). Reports an uncalibrated estimate only when the
 * colour plausibly is that pigment; otherwise explains why (e.g. near-grey region).
 */
function ModelView({ pigment, sample }: { pigment: PigmentId; sample: PigmentSample }) {
  const est = estimatePigmentPh(pigment, sample.lab, sample.hsv);
  const otherId: PigmentId = pigment === "cabbage" ? "curcumin" : "cabbage";
  const other = estimatePigmentPh(otherId, sample.lab, sample.hsv);
  const reliable = est.unreliableReason === null;
  const ref = PIGMENT_REFERENCES[pigment];
  return (
    <div className="border-2 border-ink bg-white p-3" style={{ borderLeft: `10px solid ${reliable ? "#128E44" : "#FF5E24"}` }}>
      <div className="text-[13px] font-bold uppercase tracking-wide text-graphite">
        Literature model estimate · {PIGMENT_LABEL[pigment]} · uncalibrated
      </div>
      {reliable ? (
        <>
          <p className="pixel-text mt-1 text-[2.2rem] leading-none">
            ≈ pH {est.ph.toFixed(1)} <span className="text-[1.4rem]">· {est.bandLabel}</span>
          </p>
          <p className="mt-1 text-[15px]">
            {est.quality} — ΔE*ab {est.deltaE.toFixed(1)} to the nearest published {ref.shortName.toLowerCase()} colour at pH {est.ph.toFixed(1)}.
          </p>
        </>
      ) : (
        <>
          <p className="mt-1 text-[16px] font-extrabold">Not a recognisable {ref.shortName.toLowerCase()} colour yet — no pH reported.</p>
          <p className="mt-1 text-[15px]">{est.unreliableReason}</p>
          <p className="mt-1 text-[13px] text-graphite">
            Diagnostics: best literature fit ΔE {est.deltaE.toFixed(1)} at pH {est.ph.toFixed(1)} ({est.bandLabel}) — shown for troubleshooting only, not as a reading.
          </p>
        </>
      )}
      <p className="mt-2 text-[13px] text-graphite">
        Cross-check: the other pigment ({PIGMENT_REFERENCES[otherId].shortName.toLowerCase()}) fits at ΔE {other.deltaE.toFixed(1)}
        {other.unreliableReason ? " (also unreliable)" : ` near pH ${other.ph.toFixed(1)}`}. The two scales are analysed separately and never merged.
      </p>
      <p className="mt-1 text-[14px] text-graphite">
        This estimate comes from the published literature progression ({ref.citationUrl.replace("https://doi.org/", "doi:")}), whose formulation differs from BIOBROWN&apos;s. It is not a BIOBROWN
        calibration — photograph buffer swatches of known pH under the same light and add them below to calibrate this pigment properly.
      </p>
    </div>
  );
}


