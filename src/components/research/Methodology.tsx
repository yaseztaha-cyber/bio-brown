"use client";

import Link from "next/link";
import { ArrowRight, BookOpenText, FlaskConical } from "lucide-react";
import Sprite from "@/components/Sprite";
import {
  AMBIENT_TEMP_C,
  CABBAGE_REFERENCE,
  CURCUMIN_CONTEXT_SOURCE,
  CURCUMIN_REFERENCE,
  RECORDED_DURATION_H,
  REPORTED_ENDPOINTS,
} from "@/data/research";

const SOURCES = [
  {
    label: "Red cabbage anthocyanin review (2022)",
    citation: CABBAGE_REFERENCE.citation,
    url: CABBAGE_REFERENCE.citationUrl,
    use: "Literature pH colour progression for the anthocyanin reference scale. Formulation-dependent; not a BIOBROWN calibration.",
  },
  {
    label: "Zein–curcumin films for sea bream freshness (2025)",
    citation: CURCUMIN_REFERENCE.citation,
    url: CURCUMIN_REFERENCE.citationUrl,
    use: "Literature pH colour progression for the curcumin reference scale. Fish-packaging film formulation — reference material only, never BIOBROWN cauliflower evidence.",
  },
  {
    label: "Zein/shellac curcumin film (2023) — additional context",
    citation: CURCUMIN_CONTEXT_SOURCE.citation,
    url: CURCUMIN_CONTEXT_SOURCE.url,
    use: "Additional context on curcumin film behaviour.",
  },
];

function Section({ id, badge, title, children }: { id: string; badge: string; title: string; children: React.ReactNode }) {
  return (
    <section className="pixel-card mt-8 p-4 sm:p-6" aria-labelledby={id}>
      <span className="pixel-badge">{badge}</span>
      <h2 id={id} className="font-pixel mt-3 text-[2.2rem]">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-graphite">{children}</div>
    </section>
  );
}

export default function Methodology() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <span className="pixel-badge">RESEARCH METHODOLOGY</span>
      <h1 className="font-pixel mt-3 text-[clamp(2.8rem,8vw,5.2rem)]">How the numbers were made — and what they cannot prove.</h1>
      <p className="mt-4 max-w-3xl text-[17px] text-graphite">
        This page documents the original {RECORDED_DURATION_H}-hour experiment behind the Experimental Results Center: conditions, instruments, metric definitions, limitations, and the provenance of every value shown on the site.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/results" className="btn btn-sm">Experimental Results <ArrowRight size={16} /></Link>
        <Link href="/pigment-lab" className="btn btn-sm"><FlaskConical size={17} /> Pigment Laboratory</Link>
        <Link href="/dashboard" className="btn btn-sm">Sensor dashboard</Link>
      </div>

      <Section id="m-conditions" badge="A · TRIAL CONDITIONS" title="Three conditions, three different jobs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[15px] text-ink">
            <thead>
              <tr className="border-b-[3px] border-ink bg-cream text-left text-[13px] font-extrabold uppercase tracking-wide">
                <th className="px-3 py-2">Condition</th>
                <th className="px-3 py-2">What it was</th>
                <th className="px-3 py-2">Comparisons it feeds</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-ink/20">
              <tr><td className="px-3 py-2 font-bold">Six-perforation prototype</td><td className="px-3 py-2">BIO BROWN box with six ventilation openings</td><td className="px-3 py-2">All of them (the revised design)</td></tr>
              <tr><td className="px-3 py-2 font-bold">Sealed initial design</td><td className="px-3 py-2">Box with zero ventilation openings</td><td className="px-3 py-2">Humidity, MQ-135, observation sequence</td></tr>
              <tr><td className="px-3 py-2 font-bold">Unwrapped control</td><td className="px-3 py-2">Cauliflower without packaging</td><td className="px-3 py-2">Mass-loss and ΔE endpoints only</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Duration: <strong className="text-ink">120 hours</strong> (checkpoints at 0, 24, 48, 72, 96 and 120 h). Reported ambient temperature: <strong className="text-ink">{AMBIENT_TEMP_C}</strong>. The three conditions are never pooled: each chart on the Results page states which pair is being compared, because the unwrapped control has no sensor series and the sealed design has no unwrapped mass-loss endpoint.
        </p>
      </Section>

      <Section id="m-instruments" badge="B · INSTRUMENTS" title="What measured what">
        <ul className="list-none space-y-3">
          <li className="flex gap-3"><Sprite name="dht11" size={4} /><span><strong className="text-ink">DHT11</strong> — temperature (°C) and relative humidity (% RH) inside each box.</span></li>
          <li className="flex gap-3"><Sprite name="mq135" size={4} /><span><strong className="text-ink">MQ-135</strong> — broad-response gas sensor read as raw 10-bit ADC counts (0–1023). Reported on the Results page strictly as raw ADC.</span></li>
          <li className="flex gap-3"><Sprite name="loadcell" size={4} /><span><strong className="text-ink">Load cell</strong> — cauliflower mass, expressed as percentage mass loss from the initial mass.</span></li>
          <li className="flex gap-3"><Sprite name="flask" size={4} /><span><strong className="text-ink">Natural indicators</strong> — red cabbage anthocyanin and curcumin strips, photographed/read for colour. Their pH values are colour-based estimates.</span></li>
        </ul>
      </Section>

      <Section id="m-metrics" badge="C · METRIC DEFINITIONS" title="What each number means">
        <dl className="space-y-3 text-ink">
          <div><dt className="font-extrabold">Mass loss (%)</dt><dd className="text-graphite">Percentage of initial cauliflower mass lost by each checkpoint. Endpoints: prototype {REPORTED_ENDPOINTS.massLossPct120h.prototype.toFixed(1)}%, unwrapped {REPORTED_ENDPOINTS.massLossPct120h.unwrapped.toFixed(1)}% → {((11.8 - 2.4) / 11.8 * 100).toFixed(1)}% lower relative mass loss (a relative reduction in mass loss — nothing more).</dd></div>
          <div><dt className="font-extrabold">Surface colour difference ΔE</dt><dd className="text-graphite">Reported overall colour change of the cauliflower surface at 120 h: prototype {REPORTED_ENDPOINTS.deltaE120h.prototype.toFixed(1)}, unwrapped {REPORTED_ENDPOINTS.deltaE120h.unwrapped.toFixed(1)}. The original image-measurement procedure is not fully documented, so these values are reported as-is and cannot independently establish freshness or safety.</dd></div>
          <div><dt className="font-extrabold">Relative humidity (% RH)</dt><dd className="text-graphite">DHT11 air humidity inside the box. Prototype vs sealed comparison: {REPORTED_ENDPOINTS.humidityPct.prototype.initial}% → {REPORTED_ENDPOINTS.humidityPct.prototype.final}% vs {REPORTED_ENDPOINTS.humidityPct.sealed.initial}% → {REPORTED_ENDPOINTS.humidityPct.sealed.final}%.</dd></div>
          <div><dt className="font-extrabold">MQ-135 raw ADC</dt><dd className="text-graphite">Raw sensor counts ({REPORTED_ENDPOINTS.mq135RawAdc.prototype.initial} → {REPORTED_ENDPOINTS.mq135RawAdc.prototype.final} prototype; {REPORTED_ENDPOINTS.mq135RawAdc.sealed.initial} → {REPORTED_ENDPOINTS.mq135RawAdc.sealed.final} sealed). The MQ-135 responds to many gases and to humidity/temperature; without selective calibration these counts are not a concentration of anything specific.</dd></div>
          <div><dt className="font-extrabold">Indicator estimated pH</dt><dd className="text-graphite">≈ pH inferred from indicator colour against a reference progression. Approximate, formulation-dependent, and never a pH-meter measurement.</dd></div>
        </dl>
      </Section>

      <Section id="m-projections" badge="D · SEVEN-DAY EXTENSION" title="Recorded, then projected — never blended">
        <p>
          The original experiment ended at 120 hours. Day 6 (144 h) and Day 7 (168 h) prototype values on the Results page are <strong className="text-ink">predefined trend-based projections</strong> (mass loss 2.9% / 3.4%, ΔE 6.1 / 7.3, RH 87% / 88%, estimated cabbage pH 7.7 / 8.0). They have not been experimentally measured or validated, they carry no control-group counterparts, and they are stored separately from the live sensor data. Nothing here supports a “verified two-day shelf-life extension” claim.
        </p>
      </Section>

      <Section id="m-provenance" badge="E · DATA PROVENANCE" title="Five kinds of data, kept apart">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[15px] text-ink">
            <thead>
              <tr className="border-b-[3px] border-ink bg-cream text-left text-[13px] font-extrabold uppercase tracking-wide">
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Where it appears</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-ink/20">
              <tr><td className="px-3 py-2 font-bold">Live device measurements</td><td className="px-3 py-2"><Link href="/live" className="font-bold underline underline-offset-2">/live</Link></td><td className="px-3 py-2">Real Arduino packets over Web Serial; never mixed with research data</td></tr>
              <tr><td className="px-3 py-2 font-bold">Historical experimental results</td><td className="px-3 py-2"><Link href="/results" className="font-bold underline underline-offset-2">/results</Link>, <Link href="/dashboard" className="font-bold underline underline-offset-2">/dashboard</Link></td><td className="px-3 py-2">Recorded 120-hour dataset + reported endpoints from the results document</td></tr>
              <tr><td className="px-3 py-2 font-bold">Day 6–7 projections</td><td className="px-3 py-2"><Link href="/results" className="font-bold underline underline-offset-2">/results</Link> (dashed charts)</td><td className="px-3 py-2">Trend-based, predefined, unmeasured</td></tr>
              <tr><td className="px-3 py-2 font-bold">Literature pigment references</td><td className="px-3 py-2"><Link href="/pigment-lab" className="font-bold underline underline-offset-2">/pigment-lab</Link></td><td className="px-3 py-2">Published-study progressions; representative interpolations</td></tr>
              <tr><td className="px-3 py-2 font-bold">BIOBROWN buffer calibration</td><td className="px-3 py-2"><Link href="/pigment-lab" className="font-bold underline underline-offset-2">/pigment-lab</Link> checkpoints</td><td className="px-3 py-2">Pending — pH 4 / 7 / 10 measurements not yet supplied</td></tr>
            </tbody>
          </table>
        </div>
        <p>Project-specific measurements are cited to the original BIOBROWN results document. Published fish-packaging outcomes are never used as BIOBROWN cauliflower evidence.</p>
      </Section>

      <Section id="m-sources" badge="F · SCIENTIFIC SOURCES" title="Citations">
        <ul className="space-y-4">
          {SOURCES.map((s) => (
            <li key={s.label} className="border-l-[6px] border-anth bg-cream/60 p-3">
              <div className="flex items-center gap-2 text-[15px] font-extrabold text-ink"><BookOpenText size={18} aria-hidden /> {s.label}</div>
              <p className="mt-1 text-[14px]">{s.citation} <a href={s.url} target="_blank" rel="noreferrer noopener" className="font-bold text-ink underline underline-offset-2">{s.url}</a></p>
              <p className="mt-1 text-[14px] text-ink/80"><strong>Used for:</strong> {s.use}</p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
