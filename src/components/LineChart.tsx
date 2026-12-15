"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { HOURS } from "@/data/experiment";

export interface Series {
  id: string;
  label: string;
  color: string;
  values: readonly number[];
}

function niceTicks(min: number, max: number, target = 4) {
  const span = max - min || 1;
  const raw = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return { ticks, lo, hi };
}

function LineChartBase({
  title,
  unit,
  series,
  day,
  onSelect,
  decimals = 0,
  height = 250,
  zeroBase = false,
}: {
  title: string;
  unit: string;
  series: Series[];
  day: number;
  onSelect: (d: number) => void;
  decimals?: number;
  height?: number;
  zeroBase?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = { l: 52, r: 18, t: 22, b: 36 };
  const iw = width - m.l - m.r;
  const ih = height - m.t - m.b;

  const { ticks, lo, hi } = useMemo(() => {
    const all = series.flatMap((s) => s.values);
    let min = Math.min(...all), max = Math.max(...all);
    if (zeroBase) min = Math.min(0, min);
    const pad = (max - min) * 0.08 || 1;
    return niceTicks(zeroBase ? min : min - pad, max + pad);
  }, [series, zeroBase]);

  const X = (i: number) => m.l + (i * iw) / 5;
  const Y = (v: number) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  const pathFor = (s: Series) => s.values.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const shown = hover ?? day;

  const idxFromEvent = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect();
    const rel = (clientX - r.left - m.l) / iw;
    return Math.max(0, Math.min(5, Math.round(rel * 5)));
  };

  const tipLeft = Math.min(Math.max(X(shown), 90), width - 90);

  return (
    <div
      ref={wrap}
      className="relative min-w-0 select-none"
      tabIndex={0}
      role="group"
      aria-label={`${title}. Use left and right arrow keys to change the highlighted checkpoint.`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); onSelect(Math.min(5, day + 1)); }
        if (e.key === "ArrowLeft") { e.preventDefault(); onSelect(Math.max(0, day - 1)); }
      }}
    >
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${title} over 120 hours: ${series.map((s) => `${s.label} from ${fmt(s.values[0])} to ${fmt(s.values[5])} ${unit}`).join("; ")}`}
        onPointerMove={(e) => setHover(idxFromEvent(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => onSelect(idxFromEvent(e.clientX))}
        style={{ cursor: "pointer", touchAction: "pan-y", display: "block", maxWidth: "100%" }}
      >
        {/* grid + y axis */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={Y(t)} y2={Y(t)} stroke="#101828" strokeOpacity={0.14} strokeDasharray="2 4" />
            <text x={m.l - 8} y={Y(t) + 5} textAnchor="end" fontSize="13" fill="#475467" fontWeight="600">
              {fmt(t)}
            </text>
          </g>
        ))}
        <line x1={m.l} x2={m.l} y1={m.t} y2={m.t + ih} stroke="#101828" strokeWidth="2" />
        <line x1={m.l} x2={width - m.r} y1={m.t + ih} y2={m.t + ih} stroke="#101828" strokeWidth="2" />
        {HOURS.map((h, i) => (
          <text key={h} x={X(i)} y={height - 12} textAnchor="middle" fontSize="13" fontWeight={i === day ? 800 : 600} fill={i === day ? "#101828" : "#475467"}>
            {h} h
          </text>
        ))}
        {/* selected checkpoint band (animates between days) */}
        <g style={{ transform: `translateX(${X(day)}px)`, transition: "transform 0.3s steps(6)" }}>
          <rect x={-14} y={m.t} width={28} height={ih} fill="#FF5E24" fillOpacity={0.14} />
          <line x1={0} x2={0} y1={m.t} y2={m.t + ih} stroke="#FF5E24" strokeWidth="2.5" />
        </g>
        {hover !== null && hover !== day && <line x1={X(hover)} x2={X(hover)} y1={m.t} y2={m.t + ih} stroke="#101828" strokeOpacity={0.4} strokeDasharray="3 3" />}
        {/* series */}
        {series.map((s) => (
          <g key={s.id}>
            <path d={pathFor(s)} fill="none" stroke={s.color} strokeWidth="3.5" strokeLinejoin="round" className="draw-line" style={{ ["--len" as string]: 1400 }} />
            {s.values.map((v, i) => {
              const sel = i === day;
              const r = sel ? 8 : 4.5;
              return (
                <rect
                  key={i}
                  x={X(i) - r}
                  y={Y(v) - r}
                  width={r * 2}
                  height={r * 2}
                  fill={sel ? s.color : "#fff"}
                  stroke="#101828"
                  strokeWidth={sel ? 3 : 2}
                  style={{ transition: "all 0.2s steps(4)" }}
                />
              );
            })}
            <text
              x={X(day)}
              y={Y(s.values[day]) - 14}
              textAnchor={day === 5 ? "end" : day === 0 ? "start" : "middle"}
              fontSize="15"
              fontWeight="800"
              fill="#101828"
              stroke="#fff"
              strokeWidth="4"
              paintOrder="stroke"
            >
              {fmt(s.values[day])}
            </text>
          </g>
        ))}
      </svg>
      {/* tooltip */}
      <div
        className="pointer-events-none absolute top-1 z-10 max-w-[min(20rem,85vw)] -translate-x-1/2 border-2 border-ink bg-white px-2.5 py-1.5 text-[13px] shadow-[3px_3px_0_#101828]"
        style={{ left: tipLeft, opacity: hover !== null ? 1 : 0, transition: "opacity 0.1s" }}
        aria-hidden
      >
        <div className="pixel-text text-lg leading-none">{HOURS[shown]} h</div>
        {series.map((s) => (
          <div key={s.id} className="mt-1 flex items-center gap-1.5 font-semibold [overflow-wrap:anywhere]">
            <span className="inline-block h-2.5 w-2.5 border border-ink" style={{ background: s.color }} />
            {s.label}: {fmt(s.values[shown])} {unit}
          </div>
        ))}
      </div>
      <div className="sr-only">
        <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Time</th>
            {series.map((s) => (
              <th key={s.id}>{s.label} ({unit})</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((h, i) => (
            <tr key={h}>
              <td>{h} h</td>
              {series.map((s) => (
                <td key={s.id}>{fmt(s.values[i])}</td>
              ))}
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}

export const LineChart = memo(LineChartBase);

export function Legend({ series }: { series: Pick<Series, "id" | "label" | "color">[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[14px] font-bold">
      {series.map((s) => (
        <li key={s.id} className="flex items-center gap-2">
          <span className="inline-block h-3 w-6 border-2 border-ink" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
