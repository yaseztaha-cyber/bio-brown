"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { ExtendedMetric } from "@/data/research";

/**
 * Seven-day chart: recorded segment (0–120 h, solid line, filled markers) and
 * trend-based projection (144–168 h, dashed line, hollow markers), separated by
 * a vertical divider at 120 hours. All metrics share the same 0–168 h axis.
 * The projected segment connects from the final recorded point — it is a
 * visual continuation of the trend, clearly dashed and labelled.
 */
function ProjectionChartBase({ metric, color, height = 240 }: { metric: ExtendedMetric; color: string; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hoverHour, setHoverHour] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = { l: 52, r: 18, t: 26, b: 38 };
  const iw = width - m.l - m.r;
  const ih = height - m.t - m.b;

  const allPoints = [...metric.recorded, ...metric.projected];
  const { lo, hi, ticks } = useMemo(() => {
    const vals = allPoints.map((p) => p.value);
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (metric.id === "massLoss") min = Math.min(0, min);
    const pad = (max - min) * 0.12 || 1;
    const span = [min - pad, max + pad];
    // simple 4-tick "nice" scale
    const step0 = (span[1] - span[0]) / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(step0 || 1)));
    const norm = step0 / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const tLo = Math.floor(span[0] / step) * step;
    const tHi = Math.ceil(span[1] / step) * step;
    const ts: number[] = [];
    for (let v = tLo; v <= tHi + step / 2; v += step) ts.push(Number(v.toFixed(6)));
    return { lo: tLo, hi: tHi, ticks: ts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric]);

  const X = (h: number) => m.l + (h / 168) * iw;
  const Y = (v: number) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: metric.decimals, maximumFractionDigits: metric.decimals });

  const pathOf = (pts: readonly { hour: number; value: number }[]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${X(p.hour).toFixed(1)},${Y(p.value).toFixed(1)}`).join(" ");

  const lastRecorded = metric.recorded[metric.recorded.length - 1];
  // Projection segment starts at the last recorded point so the trend continuation is visible.
  const projectionLine = lastRecorded ? [lastRecorded, ...metric.projected] : metric.projected;

  const nearestPoint = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect();
    const hour = ((clientX - r.left - m.l) / iw) * 168;
    let best = allPoints[0];
    let bd = Infinity;
    for (const p of allPoints) {
      const d = Math.abs(p.hour - hour);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  };

  const hovered = hoverHour !== null ? allPoints.find((p) => p.hour === hoverHour) ?? null : null;
  const tipLeft = hovered ? Math.min(Math.max(X(hovered.hour), 86), width - 86) : 0;

  return (
    <div ref={wrap} className="relative min-w-0 select-none">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${metric.title} (${metric.unit}) over 7 days. Recorded data to 120 hours; Day 6 and Day 7 are trend-based projections, not measured.`}
        onPointerMove={(e) => setHoverHour(nearestPoint(e.clientX).hour)}
        onPointerLeave={() => setHoverHour(null)}
        style={{ display: "block", touchAction: "pan-y", maxWidth: "100%" }}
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

        {/* x axis: 0..168 h, shared scale */}
        {[0, 24, 48, 72, 96, 120, 144, 168].map((h) => (
          <text key={h} x={X(h)} y={height - 12} textAnchor="middle" fontSize="12" fontWeight={h === 120 ? 800 : 600} fill={h === 120 ? "#101828" : "#475467"}>
            {h === 144 ? "D6" : h === 168 ? "D7" : `${h}h`}
          </text>
        ))}

        {/* projection zone shading + divider at 120 h */}
        <rect x={X(120)} y={m.t} width={X(168) - X(120)} height={ih} fill="#E2B43B" fillOpacity={0.14} />
        <line x1={X(120)} x2={X(120)} y1={m.t} y2={m.t + ih} stroke="#101828" strokeWidth="3" strokeDasharray="6 3" />
        <text x={X(120) - 6} y={m.t - 8} textAnchor="end" fontSize="11" fontWeight="800" fill="#101828" letterSpacing="0.04em">
          RECORDED ENDS
        </text>
        <text x={X(120) + 6} y={m.t - 8} textAnchor="start" fontSize="11" fontWeight="800" fill="#101828" letterSpacing="0.04em">
          PROJECTED →
        </text>

        {/* recorded line (only when more than one point was reported) */}
        {metric.recorded.length > 1 && (
          <path d={pathOf(metric.recorded)} fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />
        )}
        {/* projected line: dashed */}
        <path d={pathOf(projectionLine)} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeDasharray="7 5" opacity={0.85} />

        {/* recorded markers: filled squares */}
        {metric.recorded.map((p) => (
          <rect key={`r${p.hour}`} x={X(p.hour) - 5} y={Y(p.value) - 5} width={10} height={10} fill={color} stroke="#101828" strokeWidth="2" />
        ))}
        {/* projected markers: hollow squares */}
        {metric.projected.map((p) => (
          <rect key={`p${p.hour}`} x={X(p.hour) - 5} y={Y(p.value) - 5} width={10} height={10} fill="#fff" stroke="#101828" strokeWidth="2.5" />
        ))}

        {/* endpoint labels */}
        {lastRecorded && (
          <text x={X(lastRecorded.hour)} y={Y(lastRecorded.value) - 13} textAnchor="middle" fontSize="14" fontWeight="800" fill="#101828" stroke="#fff" strokeWidth="4" paintOrder="stroke">
            {fmt(lastRecorded.value)}
          </text>
        )}
        {metric.projected.map((p) => (
          <text key={`l${p.hour}`} x={X(p.hour)} y={Y(p.value) - 13} textAnchor="middle" fontSize="14" fontWeight="800" fill="#475467" stroke="#fff" strokeWidth="4" paintOrder="stroke">
            {fmt(p.value)}
          </text>
        ))}
      </svg>

      {/* tooltip */}
      <div
        className="pointer-events-none absolute top-1 z-10 max-w-[min(20rem,85vw)] -translate-x-1/2 border-2 border-ink bg-white px-2.5 py-1.5 text-[13px] shadow-[3px_3px_0_#101828]"
        style={{ left: tipLeft, opacity: hovered ? 1 : 0, transition: "opacity 0.1s" }}
        aria-hidden
      >
        {hovered && (
          <>
            <div className="pixel-text text-lg leading-none">
              {hovered.hour} h {hovered.kind === "projected" ? "· projected" : "· recorded"}
            </div>
            <div className="mt-1 whitespace-nowrap font-semibold">
              {fmt(hovered.value)} {metric.unit}
            </div>
            {hovered.kind === "projected" && <div className="text-[12px] font-bold text-graphite">Trend-based projection — not measured</div>}
          </>
        )}
      </div>

      <div className="sr-only">
        <table>
        <caption>{metric.title} — recorded to 120 hours, then projected</caption>
        <thead>
          <tr>
            <th>Time</th>
            <th>Value ({metric.unit})</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {allPoints.map((p) => (
            <tr key={p.hour}>
              <td>{p.hour} h</td>
              <td>{fmt(p.value)}</td>
              <td>{p.kind}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}

export const ProjectionChart = memo(ProjectionChartBase);
