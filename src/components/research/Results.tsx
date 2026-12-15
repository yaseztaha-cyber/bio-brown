"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenText, Droplets, FlaskConical, Scale, TriangleAlert, Wind } from "lucide-react";
import { Legend, LineChart, type Series } from "@/components/LineChart";
import { ProjectionChart } from "@/components/research/ProjectionChart";
import Sprite from "@/components/Sprite";
import { DATA } from "@/data/experiment";
import {
  AMBIENT_TEMP_C,
  EXTENDED_METRICS,
  PROJECTION_DISCLAIMER,
  PROTOTYPE_OBSERVATIONS,
  RECORDED_CABBAGE_SERIES,
  RECORDED_DURATION_H,
  REPORTED_ENDPOINTS,
  SEALED_OBSERVATIONS,
  TRIAL_COLOR,
  TRIAL_DETAIL,
  TRIAL_LABEL,
  massLossDifferencePoints,
  relativeMassLossReductionPct,
  type TrialCondition,
} from "@/data/research";

/** Count-up for hero numbers; instant when reduced motion is preferred. */
function useCountUp(target: number, decimals = 1, durationMs = 900): string {
  const [value, setValue] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      if (reduced) {
        setValue(target);
        return;
      }
      const t = Math.min(1, (now - t0) / durationMs);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value.toFixed(decimals);
}

function EndpointBar({ label, detail, value, unit, max, color, tag }: { label: string; detail: string; value: number; unit: string; max: number; color: string; tag: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="mr-2 inline-block h-3.5 w-3.5 border-2 border-ink align-middle" style={{ background: color }} aria-hidden />
          <span className="text-[16px] font-extrabold">{label}</span>
          <span className="ml-2 text-[13px] font-semibold text-graphite">{detail}</span>
        </div>
        <div className="pixel-text text-[2.6rem] leading-none">
          {value}
          <span className="text-[1.4rem]"> {unit}</span>
        </div>
      </div>
      <div className="mt-1.5 h-6 border-[3px] border-ink bg-cream" role="img" aria-label={`${label}: ${value} ${unit}`}>
        <div className="h-full" style={{ width: `${Math.max(3, (value / max) * 100)}%`, background: color, transition: "width 0.7s steps(10)" }} />
      </div>
      <p className="mt-1 text-[12px] font-bold uppercase tracking-wide text-graphite">{tag}</p>
    </div>
  );
}

const PROTO = "#128E44";
const SEALED = "#FF5E24";
const UNWRAPPED = "#7355A3";

export default function Results() {
  const reduction = relativeMassLossReductionPct();
  const animatedReduction = useCountUp(reduction, 1);
  const diffPoints = massLossDifferencePoints();
  const { massLossPct120h, deltaE120h, humidityPct, mq135RawAdc } = REPORTED_ENDPOINTS;

  const humiditySeries: Series[] = [
    { id: "prototype", label: "Six-perforation prototype", color: PROTO, values: DATA.prototype.rh },
    { id: "sealed", label: "Sealed initial design", color: SEALED, values: DATA.control.rh },
  ];
  const mqSeries: Series[] = [
    { id: "prototype", label: "Six-perforation prototype", color: PROTO, values: DATA.prototype.adc },
    { id: "sealed", label: "Sealed initial design", color: SEALED, values: DATA.control.adc },
  ];
  const cabbageSeries: Series[] = [
    { id: "prototype", label: "Prototype (recorded series)", color: PROTO, values: RECORDED_CABBAGE_SERIES.prototypePh },
    { id: "control", label: "Control as reported — see identity note", color: SEALED, values: RECORDED_CABBAGE_SERIES.controlPh },
  ];

  const conditions: TrialCondition[] = ["prototype", "sealed", "unwrapped"];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* ---------- header ---------- */}
      <span className="pixel-badge">EXPERIMENTAL RESULTS CENTER</span>
      <h1 className="font-pixel mt-3 text-[clamp(3rem,9vw,6.2rem)]">THE DIFFERENCE IS IN THE DATA.</h1>
      <p className="mt-4 max-w-3xl text-[18px] text-graphite">
        The reported {RECORDED_DURATION_H}-hour comparison between the <strong className="text-ink">six-perforation prototype</strong>, the{" "}
        <strong className="text-ink">unwrapped control</strong> and the <strong className="text-ink">sealed initial design</strong>, at {AMBIENT_TEMP_C.toLowerCase()}.
        Historical research results live here — separate from the live sensor dashboard, which keeps showing real device data.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/dashboard" className="btn btn-sm">Sensor dashboard (recorded replay) <ArrowRight size={16} /></Link>
        <Link href="/live" className="btn btn-sm">Live hardware mode</Link>
        <Link href="/methodology" className="btn btn-sm"><BookOpenText size={17} /> Research methodology</Link>
      </div>

      {/* three conditions — never silently merged */}
      <div className="mt-8 grid gap-4 md:grid-cols-3" aria-label="Trial conditions">
        {conditions.map((c) => (
          <div key={c} className="pixel-card min-w-0 p-4" style={{ borderTop: `10px solid ${TRIAL_COLOR[c]}` }}>
            <h2 className="text-[16px] font-extrabold">{TRIAL_LABEL[c]}</h2>
            <p className="mt-1 text-[14px] text-graphite">{TRIAL_DETAIL[c]}</p>
            <p className="mt-2 text-[12px] font-bold uppercase tracking-wide text-graphite">
              {c === "unwrapped" ? "Endpoints reported only — no sensor series" : c === "sealed" ? "Recorded series in the dashboard dataset" : "Recorded series in the dashboard dataset"}
            </p>
          </div>
        ))}
      </div>

      {/* ---------- hero stat: 79.7% ---------- */}
      <section className="pixel-card-ink mt-10 p-6 sm:p-10" aria-label="Main mass-loss result">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="pixel-badge">MAIN RESULT · MASS LOSS AFTER 120 HOURS</p>
            <p className="pixel-text mt-4 text-[clamp(4.5rem,14vw,9rem)] leading-none text-turmeric" aria-label={`${reduction.toFixed(1)} percent lower relative mass loss`}>
              {animatedReduction}%
            </p>
            <p className="font-pixel mt-2 text-[2rem] text-white">LOWER RELATIVE MASS LOSS</p>
            <p className="mt-3 max-w-xl text-[16px] text-white/80">
              Six-perforation prototype: <strong className="text-white">{massLossPct120h.prototype.toFixed(1)}%</strong> · Unwrapped control:{" "}
              <strong className="text-white">{massLossPct120h.unwrapped.toFixed(1)}%</strong>
            </p>
          </div>
          <div className="min-w-0 border-[3px] border-white bg-white p-5 text-ink">
            <h2 className="text-[14px] font-extrabold uppercase tracking-wide text-graphite">Show the calculation</h2>
            <dl className="mt-4 space-y-4">
              <div className="border-b-2 border-dashed border-ink/20 pb-3">
                <dt className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Difference in mass loss</dt>
                <dd className="mt-1 text-[18px] font-extrabold leading-snug">11.8% − 2.4% = {diffPoints.toFixed(1)} percentage points</dd>
              </div>
              <div className="border-b-2 border-dashed border-ink/20 pb-3">
                <dt className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Relative reduction</dt>
                <dd className="mt-1 text-[18px] font-extrabold leading-snug">({diffPoints.toFixed(1)} ÷ 11.8) × 100 = {reduction.toFixed(1)}%</dd>
              </div>
              <div>
                <dt className="text-[12px] font-extrabold uppercase tracking-wide text-graphite">Result</dt>
                <dd className="pixel-text mt-1 text-[2.2rem] leading-none">{reduction.toFixed(1)}% <span className="text-[1.3rem]">lower relative mass loss</span></dd>
              </div>
            </dl>
            <p className="mt-4 border-t-2 border-ink pt-3 text-[14px] leading-snug text-graphite">
              Calculated from the reported 120-hour mass-loss values. A relative reduction in mass loss only — not a shelf-life, freshness, or spoilage claim.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- mass loss endpoints ---------- */}
      <section className="pixel-card mt-8 p-4 sm:p-6" aria-labelledby="massloss-h">
        <h2 id="massloss-h" className="flex items-center gap-2 text-[18px] font-extrabold">
          <Scale size={22} aria-hidden /> Mass loss after 120 hours <span className="text-[14px] font-semibold text-graphite">(prototype vs unwrapped)</span>
        </h2>
        <div className="mt-5 space-y-5">
          <EndpointBar label="Six-perforation prototype" detail="" value={massLossPct120h.prototype} unit="%" max={massLossPct120h.unwrapped} color={PROTO} tag="Reported endpoint · results document" />
          <EndpointBar label="Unwrapped control" detail="no packaging" value={massLossPct120h.unwrapped} unit="%" max={massLossPct120h.unwrapped} color={UNWRAPPED} tag="Reported endpoint · results document" />
          <EndpointBar label="Sealed initial design" detail="different comparison — for context" value={DATA.control.massLoss[5]} unit="%" max={massLossPct120h.unwrapped} color={SEALED} tag="Recorded dashboard series · sealed ≠ unwrapped" />
        </div>
        <p className="mt-4 border-t-2 border-dashed border-ink/20 pt-3 text-[14px] text-graphite">
          The sealed design&apos;s 4.3% is its own recorded value from the sensor dataset. It must not be confused with the unwrapped control&apos;s reported 11.8% — the 79.7% figure compares the prototype against the{" "}
          <strong className="text-ink">unwrapped</strong> control only. The prototype&apos;s recorded mass-loss progression (0 → 0.4 → 0.9 → 1.4 → 1.9 → 2.4%) is plotted in the seven-day timeline below and in full on the{" "}
          <Link href="/dashboard" className="font-bold text-ink underline underline-offset-2">sensor dashboard</Link>. No intermediate unwrapped checkpoints were reported, so none are drawn.
        </p>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* ---------- ΔE ---------- */}
        <section className="pixel-card min-w-0 p-4 sm:p-6" aria-labelledby="deltae-h">
          <h2 id="deltae-h" className="flex items-center gap-2 text-[18px] font-extrabold">
            <FlaskConical size={22} aria-hidden /> Surface colour difference ΔE
          </h2>
          <p className="mt-1 text-[14px] text-graphite">Reported ΔE at 120 hours — prototype vs unwrapped control. Lower means the surface colour moved less from its starting appearance.</p>
          <div className="mt-5 space-y-5">
            <EndpointBar label="Six-perforation prototype" detail="" value={deltaE120h.prototype} unit="ΔE" max={deltaE120h.unwrapped} color={PROTO} tag="Reported endpoint" />
            <EndpointBar label="Unwrapped control" detail="" value={deltaE120h.unwrapped} unit="ΔE" max={deltaE120h.unwrapped} color={UNWRAPPED} tag="Reported endpoint" />
          </div>
          <p className="mt-4 border-t-2 border-dashed border-ink/20 pt-3 text-[14px] text-graphite">
            <strong className="text-ink">Method note:</strong> the original image-measurement procedure behind these ΔE values is not fully documented. They are reported surface colour differences; on their own they do not establish freshness or food safety.
          </p>
        </section>

        {/* ---------- humidity endpoints ---------- */}
        <section className="pixel-card min-w-0 p-4 sm:p-6" aria-labelledby="humidity-h">
          <h2 id="humidity-h" className="flex items-center gap-2 text-[18px] font-extrabold">
            <Droplets size={22} aria-hidden /> Humidity progression
          </h2>
          <p className="mt-1 text-[14px] text-graphite">
            This is the <strong className="text-ink">prototype vs sealed</strong> comparison (not vs unwrapped): prototype {humidityPct.prototype.initial}% → {humidityPct.prototype.final}%, sealed {humidityPct.sealed.initial}% → {humidityPct.sealed.final}% RH. The sealed box saturated; condensation followed.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            {[
              [PROTO, "Prototype", `${humidityPct.prototype.initial}% → ${humidityPct.prototype.final}%`],
              [SEALED, "Sealed design", `${humidityPct.sealed.initial}% → ${humidityPct.sealed.final}%`],
            ].map(([color, label, v]) => (
              <div key={label as string} className="border-2 border-ink bg-cream/60 p-3">
                <div className="text-[13px] font-bold uppercase tracking-wide text-graphite">{label}</div>
                <div className="pixel-text text-[1.9rem] leading-tight">{v}</div>
                <div className="mx-auto mt-1 h-2.5 w-10 border-2 border-ink" style={{ background: color as string }} aria-hidden />
              </div>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-graphite">Full recorded progression for both boxes:</p>
          <div className="mt-2">
            <LineChart title="Relative humidity, prototype vs sealed" unit="%" series={humiditySeries} day={5} onSelect={() => {}} decimals={0} height={220} />
          </div>
        </section>
      </div>

      {/* ---------- sealed vs prototype timelines ---------- */}
      <section className="mt-10" aria-labelledby="timelines-h">
        <h2 id="timelines-h" className="font-pixel text-[2.6rem]">Why the design changed</h2>
        <p className="mt-1 max-w-3xl text-[15px] text-graphite">
          Reported observation sequences. No experimental photographs of these events are available in this project, so the stages are shown as labelled observation records — not as invented images.
        </p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="pixel-card min-w-0 p-4 sm:p-6" style={{ borderTop: `10px solid ${SEALED}` }}>
            <h3 className="flex items-center gap-2 text-[17px] font-extrabold">
              <Sprite name="box" size={3} /> Sealed initial design — failure sequence
            </h3>
            <ol className="mt-4 space-y-0">
              {SEALED_OBSERVATIONS.map((o, i) => (
                <li key={o.hour} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < SEALED_OBSERVATIONS.length - 1 && <span className="absolute left-[19px] top-9 h-[calc(100%-2rem)] w-[3px] bg-ink/25" aria-hidden />}
                  <span className="pixel-text z-10 flex h-10 w-10 shrink-0 items-center justify-center border-[3px] border-ink bg-signal text-[1.15rem]">{o.hour}</span>
                  <div className="min-w-0 pt-1">
                    <div className="text-[13px] font-extrabold uppercase tracking-wide text-graphite">{o.hour} h</div>
                    <p className="text-[16px] font-semibold">{o.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="pixel-card min-w-0 p-4 sm:p-6" style={{ borderTop: `10px solid ${PROTO}` }}>
            <h3 className="flex items-center gap-2 text-[17px] font-extrabold">
              <Sprite name="box" size={3} recolor={{ N: "#C9A06B" }} /> Six-perforation prototype — revised concept
            </h3>
            <ol className="mt-4 space-y-0">
              {PROTOTYPE_OBSERVATIONS.map((o, i) => (
                <li key={o.hour} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < PROTOTYPE_OBSERVATIONS.length - 1 && <span className="absolute left-[19px] top-9 h-[calc(100%-2rem)] w-[3px] bg-ink/25" aria-hidden />}
                  <span className="pixel-text z-10 flex h-10 w-10 shrink-0 items-center justify-center border-[3px] border-ink bg-leaf text-[1.15rem] text-white">{o.hour}</span>
                  <div className="min-w-0 pt-1">
                    <div className="text-[13px] font-extrabold uppercase tracking-wide text-graphite">{o.hour} h</div>
                    <p className="text-[16px] font-semibold">{o.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ---------- MQ135 ---------- */}
      <section className="pixel-card mt-8 p-4 sm:p-6" aria-labelledby="mq-h">
        <h2 id="mq-h" className="flex items-center gap-2 text-[18px] font-extrabold">
          <Wind size={22} aria-hidden /> MQ-135 recorded response (raw ADC)
        </h2>
        <p className="mt-1 max-w-3xl text-[14px] text-graphite">
          Prototype {mq135RawAdc.prototype.initial} → {mq135RawAdc.prototype.final} vs sealed {mq135RawAdc.sealed.initial} → {mq135RawAdc.sealed.final}. These are <strong className="text-ink">raw ADC counts</strong> from a
          broad-response gas sensor — not a gas concentration, not ammonia ppm, not CO₂ ppm, and not a verified spoilage-gas measurement.
        </p>
        <div className="mt-4">
          <LineChart title="MQ-135 raw ADC response, prototype vs sealed" unit="ADC" series={mqSeries} day={5} onSelect={() => {}} decimals={0} height={230} />
        </div>
        <Legend series={mqSeries} />
        <p className="mt-3 border-t-2 border-dashed border-ink/20 pt-3 text-[14px] text-graphite">
          The dashboard&apos;s CO₂ figures are a separate, clearly-labelled illustrative model estimate anchored to each box&apos;s own 0-hour ADC — they are not reproduced here as measurements. The MQ-135 responds broadly (and is affected by humidity), so its rise in the humid sealed box cannot be read as a specific gas concentration.
        </p>
      </section>

      {/* ---------- seven-day extension ---------- */}
      <section className="mt-12 border-y-[3px] border-ink bg-cream/70 px-4 py-8 sm:px-6" aria-labelledby="seven-h">
        <span className="pixel-badge">SEVEN-DAY EXTENDED RESULTS</span>
        <h2 id="seven-h" className="font-pixel mt-3 text-[clamp(2.6rem,6vw,4.4rem)]">120 hours recorded. Two days projected.</h2>
        <div className="mt-4 flex items-start gap-3 border-[3px] border-ink bg-turmeric/30 p-4">
          <TriangleAlert size={26} className="mt-0.5 shrink-0" aria-hidden />
          <p className="max-w-3xl text-[16px] font-bold leading-snug">{PROJECTION_DISCLAIMER}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[14px] font-bold" aria-label="Chart legend">
          <span className="flex items-center gap-2"><span className="inline-block h-3 w-8 border-2 border-ink bg-leaf" aria-hidden /> Recorded (solid, filled markers)</span>
          <span className="flex items-center gap-2"><span className="inline-block h-0 w-8 border-t-[3px] border-dashed border-ink" aria-hidden /> Projected (dashed, hollow markers)</span>
          <span className="flex items-center gap-2"><span className="inline-block h-5 w-[3px] bg-ink" aria-hidden /> Divider at 120 h — recorded data ends</span>
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {EXTENDED_METRICS.map((metric) => (
            <article key={metric.id} className="pixel-card min-w-0 p-4 sm:p-5">
              <h3 className="text-[16px] font-extrabold">
                {metric.title} <span className="font-semibold text-graphite">({metric.unit})</span>
              </h3>
              <div className="mt-2">
                <ProjectionChart metric={metric} color={PROTO} />
              </div>
              <p className="mt-2 border-t-2 border-dashed border-ink/20 pt-2 text-[13px] leading-snug text-graphite">{metric.note}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 max-w-3xl text-[14px] text-graphite">
          Projections apply only to the six-perforation prototype. No Day 6–7 control observations, MQ-135 readings or curcumin values are shown, because none were projected. This is not a verified two-day shelf-life extension, and projection values are kept out of the live monitoring database.
        </p>
      </section>

      {/* ---------- recorded red cabbage series ---------- */}
      <section className="pixel-card mt-8 p-4 sm:p-6" aria-labelledby="cabbage-series-h">
        <h2 id="cabbage-series-h" className="flex items-center gap-2 text-[18px] font-extrabold">
          <Sprite name="cabbage" size={3} /> Recorded red cabbage indicator series (0–120 h)
        </h2>
        <p className="mt-1 max-w-3xl text-[14px] text-graphite">
          Approximate colour-based pH estimates — not calibrated pH-meter measurements. Prototype shift: {RECORDED_CABBAGE_SERIES.prototypeShift}. Control shift: {RECORDED_CABBAGE_SERIES.controlShift}.
        </p>
        <div className="mt-4">
          <LineChart title="Recorded red cabbage estimated pH" unit="pH" series={cabbageSeries} day={5} onSelect={() => {}} decimals={1} height={230} />
        </div>
        <div className="pixel-card-flat mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[15px]">
            <caption className="sr-only">Recorded red cabbage estimated pH by hour</caption>
            <thead>
              <tr className="border-b-[3px] border-ink bg-cream text-left text-[13px] font-extrabold uppercase tracking-wide">
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Prototype estimated pH</th>
                <th className="px-3 py-2">Control estimated pH (as reported)</th>
              </tr>
            </thead>
            <tbody>
              {RECORDED_CABBAGE_SERIES.hours.map((h, i) => (
                <tr key={h} className="border-b border-ink/20">
                  <th className="px-3 py-2 text-left"><span className="pixel-text text-[1.4rem]">{h} h</span></th>
                  <td className="px-3 py-2 tabular-nums">{RECORDED_CABBAGE_SERIES.prototypePh[i].toFixed(1)}</td>
                  <td className="px-3 py-2 tabular-nums">{RECORDED_CABBAGE_SERIES.controlPh[i].toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <p className="border-l-[6px] border-turmeric bg-cream/60 p-3 text-[14px] leading-snug">
            <strong>Data-quality note — indicator identity.</strong> {RECORDED_CABBAGE_SERIES.identityNote}
          </p>
          <p className="border-l-[6px] border-signal bg-cream/60 p-3 text-[14px] leading-snug">
            <strong>Label note — which control?</strong> {RECORDED_CABBAGE_SERIES.labelNote}
          </p>
        </div>
      </section>

      {/* ---------- provenance ---------- */}
      <p className="mt-8 border-2 border-dashed border-ink/40 bg-white/60 p-4 text-[14px] text-graphite">
        <strong className="text-ink">Where each number comes from.</strong> Endpoint values marked “reported” come from the original BIOBROWN results document. Recorded series (humidity, MQ-135, cabbage pH) come from the frozen
        120-hour dataset behind the <Link href="/dashboard" className="font-bold text-ink underline underline-offset-2">sensor dashboard</Link>. Day 6–7 values are trend-based projections. Live readings belong only to{" "}
        <Link href="/live" className="font-bold text-ink underline underline-offset-2">live hardware mode</Link> and never enter this page. Full provenance and limitations:{" "}
        <Link href="/methodology" className="font-bold text-ink underline underline-offset-2">Research Methodology</Link>.
      </p>
    </div>
  );
}
