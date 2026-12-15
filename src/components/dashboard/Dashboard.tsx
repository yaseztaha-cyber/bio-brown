"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { Droplets, Thermometer, Wind, FlaskConical, Keyboard, Cpu, Usb } from "lucide-react";
import Sprite from "@/components/Sprite";
import Timeline from "@/components/Timeline";
import { Legend, LineChart, type Series } from "@/components/LineChart";
import {
  CONDITION_DETAIL, CONDITION_LABEL, DATA, HOURS, NOMINAL_SWATCH, indicatorFor, type Condition, type DayIndex, type PigmentId,
} from "@/data/experiment";
import { animatedReading, type AnimatedMetric } from "@/lib/animate";
import { ADC_MAX, CURVE_INTERCEPT, CURVE_SLOPE, DEFAULT_REFERENCE_PPM, estimateSeries, roundPpm } from "@/lib/co2";
import { setDay, setReferencePpm, setView, useAppState, type View } from "@/lib/store";
import { useTicker } from "@/lib/ticker";

const COLOR: Record<Condition, string> = { prototype: "#128E44", control: "#FF5E24" };
const SERIES_META = [
  { id: "control", label: "Sealed control (0 openings)", color: COLOR.control },
  { id: "prototype", label: "Six-perforation prototype", color: COLOR.prototype },
];

function LiveValue({ metric, condition, day, decimals }: { metric: AnimatedMetric; condition: Condition; day: DayIndex; decimals: number }) {
  const t = useTicker();
  const r = animatedReading(metric, condition, day, t);
  return <>{r.value.toFixed(decimals)}</>;
}

function Dot({ c }: { c: Condition }) {
  return <span className="inline-block h-3.5 w-3.5 shrink-0 border-2 border-ink" style={{ background: COLOR[c] }} aria-hidden />;
}

function Card({ title, icon, children, className = "", note }: { title: string; icon: ReactNode; children: ReactNode; className?: string; note?: string }) {
  return (
    <section className={`pixel-card flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold uppercase tracking-wide text-graphite">
        <span className="text-ink">{icon}</span>
        {title}
      </h3>
      <div className="mt-3 flex-1">{children}</div>
      {note && <p className="mt-3 border-t-2 border-dashed border-ink/20 pt-2 text-[13px] leading-snug text-graphite">{note}</p>}
    </section>
  );
}

function Row({ c, big, small, label }: { c: Condition; big: ReactNode; small: ReactNode; label?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[14px] font-bold">
          <Dot c={c} />
          {label ?? CONDITION_LABEL[c]}
        </div>
        <div className="mt-0.5 text-[13px] text-graphite">{small}</div>
      </div>
      <div className="pixel-text text-[3rem] leading-none text-ink">{big}</div>
    </div>
  );
}

function PhScale({ pigment, day, conds }: { pigment: PigmentId; day: DayIndex; conds: Condition[] }) {
  const min = 5.5, max = 9.5;
  const pos = (ph: number) => `${((ph - min) / (max - min)) * 100}%`;
  return (
    <div className="mt-3" aria-hidden>
      <div className="relative h-7 border-2 border-ink" style={{ background: "repeating-linear-gradient(90deg,#F3E5DF 0 24px,#fff 24px 48px)" }}>
        {conds.map((c) => (
          <span
            key={c}
            className="absolute top-[-6px] h-[34px] w-[10px] -translate-x-1/2 border-2 border-ink"
            style={{ left: pos(indicatorFor(c, pigment, day).ph), background: COLOR[c], transition: "left 0.3s steps(6)" }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[12px] font-semibold text-graphite">
        {[6, 7, 8, 9].map((v) => (
          <span key={v}>pH {v}</span>
        ))}
      </div>
    </div>
  );
}

function IndicatorCard({ pigment, day, conds }: { pigment: PigmentId; day: DayIndex; conds: Condition[] }) {
  const isCab = pigment === "cabbage";
  return (
    <section className="pixel-card flex min-w-0 flex-col p-4 sm:p-5" style={{ borderTop: `10px solid ${isCab ? "#7355A3" : "#E2B43B"}` }}>
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold uppercase tracking-wide text-graphite">
        <Sprite name={isCab ? "cabbage" : "turmeric"} size={3} />
        {isCab ? "Red cabbage anthocyanin" : "Curcumin (turmeric)"} · Day {day}
      </h3>
      <div className={`mt-3 grid gap-3 ${conds.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {conds.map((c) => {
          const rec = indicatorFor(c, pigment, day);
          const hex = NOMINAL_SWATCH[pigment][rec.colour];
          return (
            <div key={c} className="flex items-center gap-3 border-2 border-ink bg-cream/60 p-3">
              <div className="relative">
                <Sprite name="flask" size={5} recolor={{ L: hex }} title={`${rec.colour} sample`} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] font-bold text-graphite">
                  <Dot c={c} />
                  {CONDITION_LABEL[c]}
                </div>
                <div className="text-[17px] font-extrabold leading-tight">{rec.colour}</div>
                <div className="pixel-text text-[2.1rem] leading-none">
                  pH ≈ {rec.ph.toFixed(1)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <PhScale pigment={pigment} day={day} conds={conds} />
      <p className="mt-3 text-[13px] leading-snug text-graphite">
        Recorded colour with a reported colour-based pH estimate — not a pH-meter measurement. Swatch is a display approximation of the recorded colour name.
      </p>
    </section>
  );
}

function fmtPpm(n: number) {
  return n.toLocaleString("en-US");
}

export default function Dashboard() {
  const { day, view, referencePpm } = useAppState();
  const conds: Condition[] = view === "compare" ? ["prototype", "control"] : [view];

  const co2 = useMemo(
    () => ({
      control: estimateSeries(DATA.control.adc, { referencePpm }).map((e) => roundPpm(e.ppm)),
      prototype: estimateSeries(DATA.prototype.adc, { referencePpm }).map((e) => roundPpm(e.ppm)),
    }),
    [referencePpm],
  );

  const mk = (pick: (c: Condition) => readonly number[]): Series[] =>
    SERIES_META.map((s) => ({ ...s, values: pick(s.id as Condition) }));

  const charts = useMemo(
    () => ({
      temp: mk((c) => DATA[c].temp),
      rh: mk((c) => DATA[c].rh),
      adc: mk((c) => DATA[c].adc),
      co2: mk((c) => co2[c]),
      mass: mk((c) => DATA[c].massLoss),
      turmeric: mk((c) => DATA[c].turmeric.map((r) => r.ph)),
      cabbage: mk((c) => DATA[c].cabbage.map((r) => r.ph)),
    }),
    [co2],
  );
  const days = [0, 1, 2, 3, 4, 5];
  const views: { id: View; label: string }[] = [
    { id: "compare", label: "Compare both" },
    { id: "prototype", label: "Prototype" },
    { id: "control", label: "Sealed control" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* ---------- header + controls ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pixel-badge">SENSOR DASHBOARD</span>
          <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Five days, two boxes.</h1>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">
            Cauliflower stored for 120 hours in a <strong className="text-ink">sealed control</strong> box (no openings) and in the{" "}
            <strong className="text-ink">BIO BROWN prototype</strong> (six ventilation openings). Pick a storage day and every reading, chart and indicator follows.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Sprite name="arduino" size={6} className="float hidden sm:block" />
          <Link href="/live" className="btn btn-sm">
            <Usb size={17} strokeWidth={2.5} /> Connect Arduino · live mode
          </Link>
        </div>
      </div>

      <section className="pixel-card-cream mt-8 p-4 sm:p-6" aria-label="Replay controls">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-pixel text-[2.4rem]">Storage day {day}</h2>
              <p className="pixel-text text-[1.8rem]">
                Elapsed: {HOURS[day]} h <span className="text-graphite">({day === 0 ? "initial condition" : `${day} day${day > 1 ? "s" : ""}`})</span>
              </p>
            </div>
            <div className="mt-4">
              <Timeline showObservation={false} />
            </div>
            <p className="mt-4 flex items-center gap-2 text-[14px] text-graphite">
              <Keyboard size={18} aria-hidden /> Shortcuts: <kbd className="border-2 border-ink bg-white px-1.5 font-bold">Ctrl</kbd>+0–5, or fallback{" "}
              <kbd className="border-2 border-ink bg-white px-1.5 font-bold">Alt</kbd>+<kbd className="border-2 border-ink bg-white px-1.5 font-bold">Shift</kbd>+0–5
            </p>
          </div>
          <div>
            <h2 className="text-[14px] font-extrabold uppercase tracking-wide text-graphite">Selected condition</h2>
            <div role="radiogroup" aria-label="Condition view" className="mt-2 flex flex-wrap gap-2">
              {views.map((v) => (
                <button
                  key={v.id}
                  role="radio"
                  aria-checked={view === v.id}
                  onClick={() => setView(v.id)}
                  className={`btn btn-sm ${view === v.id ? "btn-dark" : ""}`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-2" aria-live="polite">
              {conds.map((c) => (
                <div key={c} className="border-2 border-ink bg-white p-3" style={{ borderLeft: `10px solid ${COLOR[c]}` }}>
                  <div className="text-[15px] font-extrabold">{CONDITION_LABEL[c]}</div>
                  <div className="text-[13px] text-graphite">{CONDITION_DETAIL[c]}</div>
                  <p className="mt-1 text-[15px]">{DATA[c].observations[day]}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- sensor cards ---------- */}
      <div className="mt-10 flex items-center gap-3">
        <Sprite name="dht11" size={4} />
        <Sprite name="mq135" size={4} className="hidden sm:block" />
        <Sprite name="loadcell" size={4} className="hidden sm:block" />
        <h2 className="font-pixel text-[2.6rem]">Sensor readings · {HOURS[day]} h</h2>
      </div>
      <p className="mt-1 text-[14px] text-graphite">
        Large numbers breathe slightly around the recorded value (replay display variation: temperature ±0.15 °C, humidity under ±1 point, ADC ±2.5, zero-mean, bounded). The recorded reading is always printed beneath; charts and tables show recorded data only.
      </p>
      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Temperature · DHT11" icon={<Thermometer size={20} />}>
          {conds.map((c) => (
            <Row key={c} c={c} big={<><LiveValue metric="temp" condition={c} day={day} decimals={2} /><span className="text-[1.4rem]"> °C</span></>} small={`Recorded ${DATA[c].temp[day].toFixed(1)} °C`} />
          ))}
        </Card>
        <Card title="Relative humidity · DHT11" icon={<Droplets size={20} />}>
          {conds.map((c) => (
            <Row key={c} c={c} big={<><LiveValue metric="rh" condition={c} day={day} decimals={1} /><span className="text-[1.4rem]"> %</span></>} small={`Recorded ${DATA[c].rh[day]} % RH`} />
          ))}
        </Card>
        <Card
          title="MQ-135 Raw ADC Response"
          icon={<Wind size={20} />}
          note="Raw 10-bit ADC counts (0–1023) from a broad-range gas sensor. Not a gas concentration."
        >
          {conds.map((c) => {
            const pct = ((DATA[c].adc[day] / DATA[c].adc[0]) - 1) * 100;
            return (
              <Row
                key={c}
                c={c}
                big={<LiveValue metric="adc" condition={c} day={day} decimals={0} />}
                small={`Recorded ${DATA[c].adc[day]} ADC · ${pct >= 0 ? "+" : ""}${pct.toFixed(1)} % vs 0 h baseline`}
              />
            );
          })}
        </Card>
        <Card title="Load cell · Mass loss" icon={<Sprite name="loadcell" size={4} />} note="Weighing sensor (load cell): cauliflower mass recorded as % loss from the initial mass. Fixed at the recorded value — no replay wobble on this channel.">
          {conds.map((c) => (
            <Row key={c} c={c} big={<>{DATA[c].massLoss[day].toFixed(1)}<span className="text-[1.4rem]"> %</span></>} small={day === 0 ? "Initial mass · 100% baseline" : `+${(DATA[c].massLoss[day] - DATA[c].massLoss[day - 1]).toFixed(1)} points since previous checkpoint · ${(100 - DATA[c].massLoss[day]).toFixed(1)}% of initial mass remaining`} />
          ))}
        </Card>

        {/* CO2 */}
        <Co2Card day={day} conds={conds} co2={co2} referencePpm={referencePpm} />
      </div>

      {/* ---------- indicators ---------- */}
      <div className="mt-12 flex items-center gap-3">
        <Sprite name="flask" size={4} recolor={{ L: "#A98BD6" }} />
        <h2 className="font-pixel text-[2.6rem]">Natural indicators · {HOURS[day]} h</h2>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <IndicatorCard pigment="cabbage" day={day as DayIndex} conds={conds} />
        <IndicatorCard pigment="curcumin" day={day as DayIndex} conds={conds} />
      </div>

      {/* ---------- charts ---------- */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-pixel text-[2.6rem]">120-hour trends</h2>
        <Legend series={SERIES_META} />
      </div>
      <p className="mt-1 text-[14px] text-graphite">Hover or tap a chart to inspect a checkpoint; click it to select that storage day. Charts always plot the exact recorded dataset.</p>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Temperature" unit="°C" series={charts.temp} day={day} decimals={1} />
        <ChartCard title="Relative humidity" unit="%" series={charts.rh} day={day} />
        <ChartCard title="MQ-135 raw ADC response" unit="ADC" series={charts.adc} day={day} />
        <ChartCard title="Mass loss (load cell)" unit="%" series={charts.mass} day={day} decimals={1} zeroBase />
        <ChartCard title="Turmeric estimated pH" unit="pH" series={charts.turmeric} day={day} decimals={1} />
        <ChartCard title="Red cabbage estimated pH" unit="pH" series={charts.cabbage} day={day} decimals={1} />
        <ChartCard
          wide
          title="Estimated CO₂ concentration (illustrative model estimate)"
          unit="ppm"
          series={charts.co2}
          day={day}
          zeroBase
        />
      </div>

      {/* ---------- records ---------- */}
      <div className="mt-12 flex items-center gap-3">
        <Cpu size={30} aria-hidden />
        <h2 className="font-pixel text-[2.6rem]">Recorded dataset</h2>
      </div>
      <RecordTable day={day} co2={co2} />

      <p className="mt-8 border-2 border-dashed border-ink/40 bg-white/60 p-4 text-[14px] text-graphite">
        <strong className="text-ink">Data sources.</strong> Everything on this page comes from the project&apos;s recorded reference dataset (
        <code>recorded-reference</code>). The slight movement of the large numbers is a deterministic replay display effect (<code>replay-simulated</code>) and is never stored as a reading.
        To read a connected Arduino instead, open <Link href="/live" className="font-bold text-ink underline underline-offset-2">live hardware mode</Link> —
        it streams real <code>hardware-live</code> sensor packets through Web Serial and never writes into this recorded dataset.
      </p>
    </div>
  );
}

function ChartCard({ title, unit, series, day, decimals = 0, zeroBase, wide }: { title: string; unit: string; series: Series[]; day: number; decimals?: number; zeroBase?: boolean; wide?: boolean }) {
  return (
    <section className={`pixel-card min-w-0 p-4 sm:p-5 ${wide ? "lg:col-span-2" : ""}`}>
      <h3 className="text-[16px] font-extrabold">
        {title} <span className="font-semibold text-graphite">({unit})</span>
      </h3>
      <div className="mt-2">
        <LineChart title={title} unit={unit} series={series} day={day} onSelect={setDay} decimals={decimals} zeroBase={zeroBase} height={wide ? 290 : 250} />
      </div>
    </section>
  );
}

function Co2Card({ day, conds, co2, referencePpm }: { day: number; conds: Condition[]; co2: Record<Condition, number[]>; referencePpm: number }) {
  const maxAll = Math.max(...co2.control, ...co2.prototype);
  const custom = referencePpm !== DEFAULT_REFERENCE_PPM;
  return (
    <Card title="Estimated CO₂ Concentration (ppm)" icon={<FlaskConical size={20} />} className="md:col-span-2 xl:col-span-2">
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div>
          {(["prototype", "control"] as Condition[]).map((c) => {
            const v = co2[c][day];
            const dSince0 = v - co2[c][0];
            const dPrev = day > 0 ? v - co2[c][day - 1] : 0;
            const dim = !conds.includes(c);
            return (
              <div key={c} className={`py-2 transition-opacity ${dim ? "opacity-40" : ""}`}>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[14px] font-bold">
                      <Dot c={c} />
                      {CONDITION_LABEL[c]}
                    </div>
                    <div className="mt-0.5 text-[13px] text-graphite">
                      Raw ADC {DATA[c].adc[day]} (0 h: {DATA[c].adc[0]}) · {day === 0 ? "reference level" : `${dSince0 >= 0 ? "+" : ""}${fmtPpm(dSince0)} ppm since 0 h · ${dPrev >= 0 ? "+" : ""}${fmtPpm(dPrev)} vs previous`}
                    </div>
                  </div>
                  <div className="pixel-text whitespace-nowrap text-[3rem] leading-none">
                    {fmtPpm(v)}
                    <span className="text-[1.3rem]"> ppm</span>
                  </div>
                </div>
                <div className="mt-2 h-3 border-2 border-ink bg-cream">
                  <div className="h-full" style={{ width: `${(v / maxAll) * 100}%`, background: COLOR[c], transition: "width 0.3s steps(8)" }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="space-y-3 text-[14px]">
          <label className="block font-bold">
            Initial reference concentration (ppm)
            <div className="mt-1 flex gap-2">
              <input
                key={referencePpm}
                type="number"
                min={300}
                max={2000}
                step={10}
                defaultValue={referencePpm}
                aria-label="Initial reference CO2 concentration in ppm"
                className="w-28 border-2 border-ink bg-white px-2 py-1.5 text-[16px]"
                onBlur={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 300 && v <= 2000) setReferencePpm(v);
                  else e.target.value = String(referencePpm);
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
              <button className="btn btn-sm" onClick={() => setReferencePpm(DEFAULT_REFERENCE_PPM)} disabled={!custom}>
                Reset to {DEFAULT_REFERENCE_PPM}
              </button>
            </div>
          </label>
          <p className="text-[13px] leading-snug text-graphite">
            Model-based illustrative estimate — not a measured CO₂ concentration. Both boxes are assumed to start at {referencePpm} ppm and use their own 0 h ADC reading as the anchor. Values above ~1,000 ppm extrapolate beyond the two reference points of the published calibration curve.
          </p>
        </div>
      </div>
      <details className="mt-3 border-t-2 border-dashed border-ink/20 pt-3 text-[14px]">
        <summary className="cursor-pointer font-bold">How it is calculated</summary>
        <div className="mt-2 space-y-2 leading-snug text-graphite">
          <p>
            <strong className="text-ink">Published curve (López Angulo, 2024):</strong> log₁₀(Rs/R₀) = {CURVE_SLOPE} × log₁₀(CO₂) + {CURVE_INTERCEPT}, rearranged to CO₂ = 10^[(log₁₀(Rs/R₀) − {CURVE_INTERCEPT}) / {CURVE_SLOPE}].
          </p>
          <p>
            <strong className="text-ink">Sensor resistance (Winsen, 2021):</strong> Rs = (Vc / Vout − 1) × RL. With the Arduino&apos;s 10-bit ADC, Vout / Vc = ADC / {ADC_MAX}, so Rs = ({ADC_MAX} / ADC − 1) × RL. RL is not assumed: it cancels because each box&apos;s Rs is expressed relative to its own 0 h reading, and R₀ is anchored to the {referencePpm} ppm starting assumption.
          </p>
          <p>
            <strong className="text-ink">Not corrected:</strong> the MQ-135 is sensitive to temperature and humidity, and no validated environmental correction exists for this experiment, so none was applied. The humid sealed box in particular may bias the response. Firmware / circuit files were not available in this project, so the module&apos;s RL, supply voltage and ADC reference are unverified.
          </p>
        </div>
      </details>
    </Card>
  );
}

function RecordTable({ day, co2 }: { day: number; co2: Record<Condition, number[]> }) {
  const head = "px-2 py-2 text-left text-[13px] font-extrabold uppercase tracking-wide";
  return (
    <div className="pixel-card mt-5 overflow-x-auto">
      <table className="w-full min-w-[860px] text-[15px]">
        <caption className="sr-only">Recorded dataset for both conditions at each checkpoint</caption>
        <thead>
          <tr className="border-b-[3px] border-ink bg-cream">
            <th className={head} rowSpan={2}>Time</th>
            <th className={`${head} border-l-[3px] border-ink`} colSpan={5}><span className="mr-1 inline-block h-3 w-3 border-2 border-ink" style={{ background: COLOR.prototype }} />Six-perforation prototype</th>
            <th className={`${head} border-l-[3px] border-ink`} colSpan={5}><span className="mr-1 inline-block h-3 w-3 border-2 border-ink" style={{ background: COLOR.control }} />Sealed control</th>
          </tr>
          <tr className="border-b-2 border-ink bg-cream text-[13px] text-graphite">
            {["Temp °C", "RH %", "ADC", "Mass loss %", "CO₂* ppm", "Temp °C", "RH %", "ADC", "Mass loss %", "CO₂* ppm"].map((h, i) => (
              <th key={i} className={`px-2 py-1.5 text-left font-bold ${i % 5 === 0 ? "border-l-[3px] border-ink" : ""}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((h, i) => (
            <tr
              key={h}
              onClick={() => setDay(i)}
              className={`cursor-pointer border-b border-ink/20 ${i === day ? "bg-signal/20 font-bold" : "hover:bg-mist/60"}`}
            >
              <th className="px-2 py-2 text-left"><span className="pixel-text text-[1.4rem]">{h} h</span></th>
              {(["prototype", "control"] as Condition[]).flatMap((c) => [
                DATA[c].temp[i].toFixed(1),
                DATA[c].rh[i],
                DATA[c].adc[i],
                DATA[c].massLoss[i].toFixed(1),
                fmtPpm(co2[c][i]),
              ].map((v, k) => (
                <td key={`${c}${k}`} className={`px-2 py-2 tabular-nums ${k === 0 ? "border-l-[3px] border-ink" : ""}`}>{v}</td>
              )))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t-2 border-ink px-3 py-2 text-[13px] text-graphite">* Illustrative model-based estimate (see the CO₂ card); every other column is a recorded value.</p>
      <div className="overflow-x-auto border-t-[3px] border-ink">
        <table className="w-full min-w-[860px] text-[15px]">
          <caption className="sr-only">Recorded indicator colours and colour-based pH estimates</caption>
          <thead>
            <tr className="border-b-2 border-ink bg-cream text-[13px] font-extrabold uppercase tracking-wide">
              <th className="px-2 py-2 text-left">Time</th>
              <th className="px-2 py-2 text-left">Prototype · turmeric</th>
              <th className="px-2 py-2 text-left">Prototype · red cabbage</th>
              <th className="border-l-[3px] border-ink px-2 py-2 text-left">Control · turmeric</th>
              <th className="px-2 py-2 text-left">Control · red cabbage</th>
            </tr>
          </thead>
          <tbody>
            {HOURS.map((h, i) => (
              <tr key={h} onClick={() => setDay(i)} className={`cursor-pointer border-b border-ink/20 ${i === day ? "bg-signal/20 font-bold" : "hover:bg-mist/60"}`}>
                <th className="px-2 py-2 text-left"><span className="pixel-text text-[1.4rem]">{h} h</span></th>
                <td className="px-2 py-2">{DATA.prototype.turmeric[i].colour}, pH {DATA.prototype.turmeric[i].ph.toFixed(1)}</td>
                <td className="px-2 py-2">{DATA.prototype.cabbage[i].colour}, pH {DATA.prototype.cabbage[i].ph.toFixed(1)}</td>
                <td className="border-l-[3px] border-ink px-2 py-2">{DATA.control.turmeric[i].colour}, pH {DATA.control.turmeric[i].ph.toFixed(1)}</td>
                <td className="px-2 py-2">{DATA.control.cabbage[i].colour}, pH {DATA.control.cabbage[i].ph.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


