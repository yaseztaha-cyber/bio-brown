"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Bookmark, CheckCircle2, Cpu, ScanSearch, Trash2 } from "lucide-react";
import ImageWorkbench from "@/components/ImageWorkbench";
import Sprite from "@/components/Sprite";
import { CONDITION_LABEL, DATA, HOURS, type Condition } from "@/data/experiment";
import { analyzeCanvas, CATEGORY_ORDER, METHOD_NOTES, type AnalysisResult } from "@/lib/imageAnalysis";
import { deltaE76, type Lab } from "@/lib/color";
import { createLocalStore } from "@/lib/localStore";
import { useAppState } from "@/lib/store";

type RefImg = { lab: Lab; hex: string; at: string } | null;
const refStore = createLocalStore<RefImg>("biobrown:cauli-ref:v1", null);

interface AiAnswer {
  category: string; confidence: string; isCauliflower: boolean; visibleDiscolouration: string; yellowingOrBrowning: string;
  surfaceSpots: string; wetnessOrCondensation: string; imageQuality: string; observations: string[]; uncertainReason: string | null;
}
type AiState = { s: "idle" } | { s: "loading" } | { s: "ok"; model: string; a: AiAnswer } | { s: "error"; msg: string };

function toPreview(c: HTMLCanvasElement, max = 768, q = 0.82) {
  const k = Math.min(1, max / Math.max(c.width, c.height));
  const o = document.createElement("canvas");
  o.width = Math.round(c.width * k);
  o.height = Math.round(c.height * k);
  o.getContext("2d")!.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL("image/jpeg", q);
}

const CAT_COLOR: Record<string, string> = {
  "Bright white": "#FFFFFF", "Slight cream coloration": "#F3E5C8", "Visible yellowing": "#E2B43B", "Noticeable discoloration": "#C98A3B", "Severe visible deterioration": "#7A4A22",
};

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="border-2 border-ink bg-white p-3">
      <div className="text-[13px] font-bold uppercase tracking-wide text-graphite">{k}</div>
      <div className="pixel-text text-[1.9rem] leading-tight">{v}</div>
      {sub && <div className="text-[13px] text-graphite">{sub}</div>}
    </div>
  );
}

export default function AiLab() {
  const { day } = useAppState();
  const ref = refStore.use();
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ r: AnalysisResult; preview: string } | null>(null);
  const [ai, setAi] = useState<AiState>({ s: "idle" });
  const [provider, setProvider] = useState<{ configured: boolean; model: string | null } | null>(null);

  useEffect(() => {
    fetch("/api/analyze").then((r) => r.json()).then(setProvider).catch(() => setProvider({ configured: false, model: null }));
  }, []);

  const onCanvas = useCallback((c: HTMLCanvasElement | null) => {
    setCanvas(c);
    setOut(null);
    setAi({ s: "idle" });
  }, []);

  const run = async () => {
    if (!canvas) return;
    setBusy(true);
    setOut(null);
    setAi({ s: "idle" });
    await new Promise((r) => setTimeout(r, 900)); // let the scan animation play; the analysis itself is real
    const r = analyzeCanvas(canvas, ref?.lab ?? null);
    const preview = toPreview(canvas);
    setOut({ r, preview });
    setBusy(false);
    if (provider?.configured) {
      setAi({ s: "loading" });
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: toPreview(canvas, 1024, 0.85),
            metrics: { meanHex: r.meanHex, lab: r.lab.map((v) => +v.toFixed(1)), discolouredPct: +r.discolouredPct.toFixed(1), localCategory: r.category },
            context: { selectedDay: day, hours: HOURS[day] },
          }),
        });
        const j = await res.json();
        if (res.ok && j.result) setAi({ s: "ok", model: j.model, a: j.result });
        else setAi({ s: "error", msg: j.error ?? j.message ?? "AI provider request failed." });
      } catch {
        setAi({ s: "error", msg: "Could not reach the analysis service." });
      }
    }
  };

  const setReference = () => {
    if (!out) return;
    refStore.set({ lab: out.r.lab, hex: out.r.meanHex, at: new Date().toISOString() });
  };

  const r = out?.r;
  const deltaE = r && ref ? deltaE76(r.lab, ref.lab) : null;
  const catIdx = r && r.category !== "Uncertain" ? CATEGORY_ORDER.indexOf(r.category) : -1;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pixel-badge">AI LAB</span>
          <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Cauliflower photo analyzer</h1>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">
            Upload or capture a photograph of a cauliflower. The lab checks image quality, finds the curd, measures colour (RGB, HSV, CIELAB), maps discoloured area, and compares the result with the storage day selected below.
          </p>
        </div>
        <Sprite name="flask" size={6} recolor={{ L: "#E2B43B" }} className="float hidden sm:block" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-[3px] border-ink bg-white p-3 text-[15px]">
        <Cpu size={20} aria-hidden />
        {provider === null ? (
          <span>Checking AI provider…</span>
        ) : provider.configured ? (
          <span><strong>Multimodal AI connected</strong> (server-side, model <code>{provider.model}</code>) — shown separately from the local pixel measurements.</span>
        ) : (
          <span>
            <strong>No multimodal AI provider configured.</strong> Results below come from real local pixel analysis only. To enable a model, set <code>AI_API_KEY</code> (and optionally <code>AI_BASE_URL</code>, <code>AI_VISION_MODEL</code>) on the server.
          </span>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]">
        {/* ---------- input ---------- */}
        <section className="pixel-card p-4 sm:p-5">
          <h2 className="font-pixel text-[2.2rem]">1 · Specimen</h2>
          <div className="mt-3">
            <ImageWorkbench onCanvas={onCanvas} scanning={busy} cropLabel="Analysis crop" emptyTitle="Drop a cauliflower photo" />
          </div>
          <button className="btn btn-primary mt-4 w-full" onClick={run} disabled={!canvas || busy}>
            <ScanSearch size={20} /> {busy ? "Scanning…" : "Scan / analyze"}
          </button>
          <div className="mt-4 border-t-2 border-dashed border-ink/25 pt-3 text-[14px]">
            <div className="font-bold">Initial reference image (for ΔE)</div>
            {ref ? (
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="inline-block h-6 w-6 border-2 border-ink" style={{ background: ref.hex }} />
                <span>Stored {new Date(ref.at).toLocaleDateString()} · mean {ref.hex}</span>
                <button className="btn btn-sm" onClick={() => refStore.set(null)}><Trash2 size={14} /> Clear</button>
              </div>
            ) : (
              <p className="mt-1 text-graphite">None stored. Analyze a photo of the fresh (0 h) cauliflower under the same light, then press “Use as initial reference”. Without it, ΔE is not reported.</p>
            )}
          </div>
        </section>

        {/* ---------- day context ---------- */}
        <section className="pixel-card-cream p-4 sm:p-5">
          <h2 className="font-pixel text-[2.2rem]">Selected reference · Day {day} ({HOURS[day]} h)</h2>
          <p className="mt-1 text-[14px] text-graphite">Change the day with the dock below or Ctrl/Alt+Shift+0–5. This context is used for the comparison in your report.</p>
          <div className="mt-3 space-y-3">
            {(["prototype", "control"] as Condition[]).map((c) => (
              <div key={c} className="border-2 border-ink bg-white p-3" style={{ borderLeft: `10px solid ${c === "prototype" ? "#128E44" : "#FF5E24"}` }}>
                <div className="text-[15px] font-extrabold">{CONDITION_LABEL[c]}</div>
                <p className="text-[15px]">{DATA[c].observations[day]}</p>
                <p className="mt-1 text-[13px] text-graphite">
                  Recorded: {DATA[c].temp[day].toFixed(1)} °C · {DATA[c].rh[day]} % RH · MQ-135 raw ADC {DATA[c].adc[day]} · mass loss {DATA[c].massLoss[day].toFixed(1)} %
                </p>
                <p className="mt-1 text-[13px]"><strong>Appearance category:</strong> {DATA[c].appearanceCategory[day]}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ---------- results ---------- */}
      <div className="mt-10" aria-live="polite">
        {busy && (
          <div className="pixel-card flex items-center gap-4 p-5">
            <Sprite name="cauliflower" size={6} className="float" />
            <div>
              <div className="font-pixel text-[2rem]">Scanning specimen…</div>
              <p className="text-[15px] text-graphite">Quality check → locate curd → colour extraction → discolouration map → comparison</p>
            </div>
          </div>
        )}
        {r && out && (
          <div className="pop space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-pixel text-[2.8rem]">Analysis report</h2>
              <span className="pixel-badge">SOURCE: LOCAL IMAGE ANALYSIS</span>
            </div>

            {/* overview */}
            <section className="pixel-card grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,320px)_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={out.preview} alt="Analyzed specimen" className="w-full border-[3px] border-ink" />
              <div>
                <h3 className="text-[14px] font-extrabold uppercase tracking-wide text-graphite">Overall classification</h3>
                <div className="font-pixel mt-1 flex items-center gap-3 text-[2.8rem]">
                  {r.category === "Uncertain" ? <AlertTriangle size={34} className="text-signal" /> : <CheckCircle2 size={34} className="text-leaf" />}
                  {r.category}
                </div>
                <p className="text-[14px] text-graphite">Confidence: <strong className="text-ink">{r.confidence}</strong> · segmentation: {r.segmentation.method === "background-contrast" ? "automatic (background contrast)" : "central-region fallback"} ({r.segmentation.coveragePct.toFixed(0)} % of frame)</p>
                <div className="mt-4 grid grid-cols-5 gap-1" role="img" aria-label={`Position on the five-step visual scale: ${r.category}`}>
                  {CATEGORY_ORDER.map((c, i) => (
                    <div key={c} className="text-center">
                      <div className={`h-7 border-2 border-ink ${i === catIdx ? "scale-y-125 shadow-[3px_3px_0_#101828]" : "opacity-60"}`} style={{ background: CAT_COLOR[c] }} />
                      <div className={`mt-1 text-[12px] leading-tight ${i === catIdx ? "font-extrabold" : "text-graphite"}`}>{c}</div>
                    </div>
                  ))}
                </div>
                <ul className="mt-4 list-disc space-y-1 pl-5 text-[15px]">
                  {r.observations.map((o, i) => <li key={i}>{o}</li>)}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn btn-sm" onClick={setReference} disabled={r.category === "Uncertain"}><Bookmark size={15} /> Use as initial reference</button>
                </div>
              </div>
            </section>

            {/* workflow */}
            <section className="pixel-card-flat p-4 sm:p-5">
              <h3 className="font-pixel text-[2rem]">Workflow results</h3>
              <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ["Image quality & lighting", `${r.quality.level.toUpperCase()}${r.quality.issues.length ? " — " + r.quality.issues.join(" ") : " — exposure, contrast and focus acceptable."}`],
                  ["Cauliflower region", `${r.segmentation.method === "background-contrast" ? "Detected by background contrast" : "Not separable — central region assumed"}; ${r.segmentation.coveragePct.toFixed(0)} % of frame.`],
                  ["Visual characteristics", `Mean colour ${r.meanHex}, ${r.colourDescription}.`],
                  ["Colour variation", `Lab L* ${r.lab[0].toFixed(1)}, a* ${r.lab[1].toFixed(1)}, b* ${r.lab[2].toFixed(1)}.`],
                  ["Discoloured areas & spots", `${r.discolouredPct.toFixed(1)} % discoloured; ${r.spotCount} spot region(s).`],
                  ["Appearance change", r.category === "Uncertain" ? "Not assigned (uncertain)." : `Category: ${r.category}.`],
                  ["Selected-day comparison", `Against Day ${day} (${HOURS[day]} h) — see below.`],
                ].map(([k, v], i) => (
                  <li key={k} className="flex gap-3 border-2 border-ink bg-white p-3 text-[15px]">
                    <span className="pixel-text text-[1.8rem] leading-none text-signal">{i + 1}</span>
                    <span><strong>{k}.</strong> {v}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* quantitative */}
            <section>
              <h3 className="font-pixel text-[2rem]">Quantitative analysis</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat k="Average RGB" v={r.meanRgb.map((v) => Math.round(v)).join(" · ")} sub={r.meanHex} />
                <Stat k="HSV" v={`${r.hsv[0].toFixed(0)}° · ${r.hsv[1].toFixed(0)}% · ${r.hsv[2].toFixed(0)}%`} sub="hue · saturation · value" />
                <Stat k="CIELAB (D65)" v={`${r.lab[0].toFixed(1)} · ${r.lab[1].toFixed(1)} · ${r.lab[2].toFixed(1)}`} sub="L* · a* · b*" />
                <Stat k="ΔE*ab vs initial reference" v={deltaE === null ? "—" : deltaE.toFixed(1)} sub={deltaE === null ? "No valid initial reference stored" : "CIE76 colour difference"} />
                <Stat k="Discoloured surface" v={`${r.discolouredPct.toFixed(1)} %`} sub={`${r.yellowingPct.toFixed(1)} % yellowing · ${r.browningPct.toFixed(1)} % browning`} />
                <Stat k="Visible spots" v={String(r.spotCount)} sub="dark blobs; cause not inferred" />
                <Stat k="Wetness proxy" v={r.wetness} sub={`${r.glossPct.toFixed(1)} % specular pixels`} />
                <Stat k="Image quality" v={r.quality.level} sub={`mean L* ${r.quality.meanL.toFixed(0)} · sharpness ${r.quality.sharpness.toFixed(0)}`} />
              </div>
              <details className="mt-3 text-[14px]">
                <summary className="cursor-pointer font-bold">How these numbers are calculated</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-graphite">
                  {Object.entries(METHOD_NOTES).map(([k, v]) => <li key={k}>{v}</li>)}
                </ul>
              </details>
            </section>

            {/* comparison */}
            <section className="pixel-card-cream p-4 sm:p-5">
              <h3 className="font-pixel text-[2rem]">Comparison with Day {day} · {HOURS[day]} h</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {(["prototype", "control"] as Condition[]).map((c) => {
                  const refCat = DATA[c].appearanceCategory[day];
                  const diff = catIdx >= 0 ? catIdx - CATEGORY_ORDER.indexOf(refCat) : null;
                  return (
                    <div key={c} className="border-2 border-ink bg-white p-3">
                      <div className="font-extrabold">{CONDITION_LABEL[c]}</div>
                      <p className="text-[15px]">Recorded appearance: {DATA[c].observations[day]}</p>
                      <p className="text-[14px] text-graphite">Reference category: <strong className="text-ink">{refCat}</strong></p>
                      <p className="mt-1 text-[15px] font-semibold">
                        {diff === null ? "No comparison — your photo’s category is uncertain." : diff === 0 ? "Your photo falls in the same visual category." : `Your photo is ${Math.abs(diff)} step${Math.abs(diff) > 1 ? "s" : ""} ${diff > 0 ? "further along the deterioration scale" : "lighter / fresher-looking"} than this record.`}
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[14px] text-graphite">Sensor context (recorded reference data for the selected day — not measured from your photo): see the Sensor Dashboard. Reference categories are a colour-based grouping of the recorded appearance notes.</p>
            </section>

            {/* ai model */}
            <section className="pixel-card-flat p-4 sm:p-5">
              <h3 className="font-pixel text-[2rem]">AI model interpretation</h3>
              {ai.s === "idle" && !provider?.configured && <p className="mt-2 text-[15px]">Not run — no multimodal provider is configured, so no AI model analysis has taken place. Everything above is local pixel analysis.</p>}
              {ai.s === "loading" && <p className="mt-2 text-[15px]">Waiting for the AI model…</p>}
              {ai.s === "error" && <p className="mt-2 text-[15px] font-semibold" role="alert">{ai.msg}</p>}
              {ai.s === "ok" && (
                <div className="mt-2 space-y-2 text-[15px]">
                  <p><strong>{ai.a.category}</strong> · confidence {ai.a.confidence} · model <code>{ai.model}</code></p>
                  {ai.a.uncertainReason && <p>Uncertain because: {ai.a.uncertainReason}</p>}
                  <ul className="list-disc pl-5">
                    <li>Discolouration: {ai.a.visibleDiscolouration}</li>
                    <li>Yellowing / browning: {ai.a.yellowingOrBrowning}</li>
                    <li>Surface spots: {ai.a.surfaceSpots}</li>
                    <li>Wetness / condensation: {ai.a.wetnessOrCondensation}</li>
                    <li>Image quality: {ai.a.imageQuality}</li>
                    {ai.a.observations.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>
              )}
            </section>

            <section className="border-2 border-dashed border-ink/50 bg-white/70 p-4 text-[14px]">
              <h3 className="font-extrabold">Limitations</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-graphite">
                <li>Colour depends on lighting, camera white balance and background; use even daylight and a plain backdrop.</li>
                <li>Firmness cannot be judged from a photograph, and an image cannot show that food is safe or unsafe.</li>
                <li>Spots are only visual blobs; no microorganism or cause is identified.</li>
                <li>Thresholds are heuristic, not validated against a labelled image set. Treat categories as descriptive, not diagnostic.</li>
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
