"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Droplets, Eye, Cpu, ScanEye, ShieldCheck } from "lucide-react";
import ExplodedBox from "@/components/ExplodedBox";
import { Legend, LineChart, type Series } from "@/components/LineChart";
import Photo from "@/components/Photo";
import Sprite from "@/components/Sprite";
import { PHOTOS } from "@/data/credits";
import { DATA } from "@/data/experiment";
import { estimateSeries, roundPpm } from "@/lib/co2";
import { setDay, useAppState } from "@/lib/store";

const STEPS = [
  { n: "01", title: "Protect", Icon: ShieldCheck, text: "The double-layer outer structure provides physical protection.", sprite: "box" as const },
  { n: "02", title: "Manage moisture", Icon: Droplets, text: "The starch-based absorbent pad is intended to collect excess droplets, while the ventilation openings allow air exchange.", sprite: "flask" as const },
  { n: "03", title: "Indicate", Icon: Eye, text: "Red cabbage anthocyanin and curcumin respond to their surrounding chemical conditions through colour changes.", sprite: "cabbage" as const },
  { n: "04", title: "Monitor", Icon: Cpu, text: "Arduino-based sensors record temperature, relative humidity, mass, and a broad gas-sensor response.", sprite: "arduino" as const },
  { n: "05", title: "Analyse", Icon: ScanEye, text: "The AI Analyzer processes photographs and collected measurements to identify patterns associated with changes in cauliflower condition.", sprite: "chip" as const },
];

const META = [
  { id: "control", label: "Sealed control (0 openings)", color: "#FF5E24" },
  { id: "prototype", label: "Six-perforation prototype", color: "#128E44" },
];

export default function Idea() {
  const { day } = useAppState();
  const [step, setStep] = useState(0);
  const reduction = ((DATA.control.massLoss[5] - DATA.prototype.massLoss[5]) / DATA.control.massLoss[5]) * 100;

  const charts = useMemo(() => {
    const mk = (f: (c: "control" | "prototype") => readonly number[]): Series[] => META.map((m) => ({ ...m, values: f(m.id as "control" | "prototype") }));
    return {
      mass: mk((c) => DATA[c].massLoss),
      rh: mk((c) => DATA[c].rh),
      adc: mk((c) => DATA[c].adc),
      co2: mk((c) => estimateSeries(DATA[c].adc).map((e) => roundPpm(e.ppm))),
    };
  }, []);

  const S = STEPS[step];

  return (
    <div>
      {/* ---------- intro ---------- */}
      <section className="border-b-[3px] border-ink bg-cream">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <span className="pixel-badge">THE IDEA &amp; IMPACT</span>
          <h1 className="font-pixel mt-3 max-w-4xl text-[clamp(3.2rem,9vw,6.5rem)]">Packaging that breathes, and tells you how it&apos;s going.</h1>
        </div>
      </section>

      {/* ---------- A problem ---------- */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <span className="pixel-badge">A · THE PROBLEM</span>
          <h2 className="font-pixel mt-3 text-[clamp(2.6rem,5.5vw,4.2rem)]">Fresh one day, spoiled the next.</h2>
          <div className="mt-4 space-y-4 text-[17px] text-graphite">
            <p>Cauliflower is a delicate produce: after harvest its curd keeps respiring, losing moisture and slowly turning from bright white to cream, yellow and brown. Much of what is grown is lost along the way, so deterioration after harvest is a real source of food loss.</p>
            <p>Packaging can make it worse. In a poorly ventilated box, moisture released by the produce has nowhere to go: it condenses on the lid and the curd, and wet surfaces break down quickly.</p>
            <p>Conventional packaging brings its own challenge — much of it is plastic-based and difficult to recycle, with a lasting environmental footprint. BIO BROWN explores a paper-based design instead.</p>
          </div>
        </div>
        <div className="grid grid-cols-5 gap-4">
          <Photo photo={PHOTOS.cauliflowerMacro} className="col-span-5" aspect="16 / 10" sizes="(min-width: 1024px) 40vw, 90vw" />
          <Photo photo={PHOTOS.cauliflowerField} className="col-span-3" aspect="4 / 3" sizes="(min-width: 1024px) 24vw, 55vw" />
          <Photo photo={PHOTOS.kraft} className="col-span-2" aspect="3 / 4" position="50% 40%" sizes="(min-width: 1024px) 16vw, 40vw" />
        </div>
      </section>

      {/* ---------- B solution ---------- */}
      <section className="checker-soft border-y-[3px] border-ink">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <span className="pixel-badge">B · THE BIO BROWN SOLUTION</span>
          <h2 className="font-pixel mt-3 text-[clamp(2.6rem,5.5vw,4.2rem)]">Anatomy of the package</h2>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">Every part is labelled. Use the list to highlight a layer.</p>
          <div className="pixel-card mt-8 p-4 sm:p-8">
            <ExplodedBox />
          </div>
        </div>
      </section>

      {/* ---------- C how it works ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <span className="pixel-badge">C · HOW THE SYSTEM WORKS</span>
        <h2 className="font-pixel mt-3 text-[clamp(2.6rem,5.5vw,4.2rem)]">Five steps</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
          <div role="tablist" aria-label="System steps" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {STEPS.map((s, i) => (
              <button
                key={s.n}
                role="tab"
                aria-selected={step === i}
                onClick={() => setStep(i)}
                className={`flex shrink-0 items-center gap-3 border-[3px] border-ink px-4 py-3 text-left transition-transform hover:-translate-y-0.5 lg:hover:-translate-x-1 lg:hover:translate-y-0 ${step === i ? "bg-signal shadow-[4px_4px_0_#101828]" : "bg-white"}`}
              >
                <span className="font-pixel text-[2.4rem]">{s.n}</span>
                <span className="font-pixel text-[1.8rem]">{s.title}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" className="pixel-card-cream flex min-h-[260px] flex-col justify-between gap-6 p-6 sm:p-8" key={S.n}>
            <div className="pop flex flex-wrap items-start gap-6">
              <Sprite name={S.sprite} size={8} className="float" />
              <div className="min-w-0 flex-1">
                <div className="font-pixel flex items-center gap-3 text-[3rem]">
                  <S.Icon size={34} strokeWidth={2.4} aria-hidden /> {S.n} — {S.title}
                </div>
                <p className="mt-3 max-w-xl text-[19px]">{S.text}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="btn btn-sm" onClick={() => setStep((step + 4) % 5)}>Previous step</button>
              <button className="btn btn-sm btn-primary" onClick={() => setStep((step + 1) % 5)}>Next step <ArrowRight size={16} /></button>
              {step === 3 && <Link href="/dashboard" className="btn btn-sm">See the sensor data</Link>}
              {step === 2 && <Link href="/pigment-scanner" className="btn btn-sm">Open the pigment scanner</Link>}
              {step === 4 && <Link href="/ai-lab" className="btn btn-sm">Open the AI Lab</Link>}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- D effectiveness ---------- */}
      <section className="border-t-[3px] border-ink bg-ink text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <span className="pixel-badge">D · HOW EFFECTIVE IS IT?</span>
          <h2 className="font-pixel mt-3 text-[clamp(2.6rem,5.5vw,4.2rem)]">The actual 120-hour comparison</h2>
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
            <div className="border-[3px] border-white bg-white p-6 text-ink shadow-[6px_6px_0_#FF5E24]">
              <h3 className="text-[15px] font-extrabold uppercase tracking-wide text-graphite">At the end of 120 hours</h3>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6">
                {[
                  [`${DATA.prototype.massLoss[5].toFixed(1)}%`, "Prototype mass loss", true],
                  [`${DATA.control.massLoss[5].toFixed(1)}%`, "Sealed-control mass loss", false],
                  [`${DATA.prototype.rh[5]}%`, "Prototype relative humidity", true],
                  [`${DATA.control.rh[5]}%`, "Sealed-control relative humidity", false],
                ].map(([v, l, good]) => (
                  <div key={l as string}>
                    <dd className={`pixel-text text-[3.4rem] leading-none ${good ? "text-leaf" : ""}`}>{v}</dd>
                    <dt className="mt-1 text-[14px] text-graphite">{l}</dt>
                  </div>
                ))}
              </dl>
            </div>
            <div className="space-y-4 text-[17px] text-white/85">
              <p>
                <strong className="text-turmeric">{reduction.toFixed(1)}% less mass loss.</strong> The sealed control lost {DATA.control.massLoss[5]}% of its mass; the six-opening prototype lost {DATA.prototype.massLoss[5]}%. That is ({DATA.control.massLoss[5]} − {DATA.prototype.massLoss[5]}) ÷ {DATA.control.massLoss[5]} = {reduction.toFixed(1)}% lower.
              </p>
              <p>
                <strong className="text-turmeric">Why the sealed design failed.</strong> With zero openings, moisture could only accumulate: humidity climbed to {DATA.control.rh[5]}%, condensation and droplets appeared on the lid and curd by 24–48 h, the MQ-135 raw response nearly doubled ({DATA.control.adc[0]} → {DATA.control.adc[5]}), both indicators drifted to pH ≈ {DATA.control.cabbage[5].ph.toFixed(1)} colours, and by 120 h the curd showed severe soft rot.
              </p>
              <p>
                <strong className="text-turmeric">What six openings changed.</strong> Air exchange kept humidity lower ({DATA.prototype.rh[5]}%), the pad and openings together kept the surface dry for the first days, the sensor response rose far less ({DATA.prototype.adc[0]} → {DATA.prototype.adc[5]}), the indicators stayed near pH {DATA.prototype.cabbage[5].ph.toFixed(1)}, and the curd was still intact with mild softening and a pale cream-yellow tint.
              </p>
              <p className="border-l-[6px] border-turmeric pl-3 text-[15px] text-white/70">
                These are observations from one 120-hour comparison of two boxes. They do not guarantee food safety and do not prove a specific shelf-life extension. Indicator pH values are colour-based estimates.
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-pixel text-[2.4rem]">Trends across all six time points</h3>
            <div className="bg-white p-2 text-ink"><Legend series={META} /></div>
          </div>
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            {[
              ["Mass loss", "%", charts.mass, 1, true],
              ["Relative humidity", "%", charts.rh, 0, false],
              ["MQ-135 raw ADC response", "ADC", charts.adc, 0, false],
              ["Estimated CO₂ (illustrative)", "ppm", charts.co2, 0, true],
            ].map(([t, u, s, d, z]) => (
              <section key={t as string} className="min-w-0 border-[3px] border-white bg-white p-4 text-ink">
                <h4 className="text-[16px] font-extrabold">{t as string} <span className="font-semibold text-graphite">({u as string})</span></h4>
                <LineChart title={t as string} unit={u as string} series={s as Series[]} day={day} onSelect={setDay} decimals={d as number} zeroBase={z as boolean} height={240} />
              </section>
            ))}
          </div>
          <div className="mt-8">
            <Link href="/dashboard" className="btn btn-primary">Explore every reading in the dashboard <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
