"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Sprite, { type SpriteName } from "./Sprite";

export interface Part {
  id: number;
  key: string;
  name: string;
  text: string;
  inBox: boolean;
  sprite?: SpriteName;
}

export const PARTS: Part[] = [
  { id: 1, key: "pet", name: "PET viewing window", text: "A clear window in the lid lets you see the curd and the indicator strips without opening the box.", inBox: true },
  { id: 2, key: "membrane", name: "Six-opening perforated kraft membrane", text: "Kraft-paper layer with six openings. They allow air exchange so humid air does not stay trapped around the curd.", inBox: true },
  { id: 3, key: "cauliflower", name: "Cauliflower", text: "The packed produce. Its colour and condition are what the sensors, indicators and the AI Analyzer all describe.", inBox: true, sprite: "cauliflower" },
  { id: 4, key: "pad", name: "Starch-based absorbent pad", text: "Intended to collect excess moisture droplets under the curd.", inBox: true },
  { id: 5, key: "body", name: "Double-layer cardboard outer body", text: "Two cardboard layers give the package its physical protection and shape.", inBox: true, sprite: "box" },
  { id: 6, key: "cabbage", name: "Red cabbage anthocyanin indicator", text: "Anthocyanin changes colour with its chemical surroundings: violet-blue near pH 6 toward blue, steel-blue and teal-green at higher pH.", inBox: true, sprite: "cabbage" },
  { id: 7, key: "curcumin", name: "Curcumin indicator", text: "Curcumin from turmeric shifts from bright yellow toward orange and brown as conditions become more alkaline.", inBox: true, sprite: "turmeric" },
  { id: 8, key: "arduino", name: "Arduino Uno monitoring system", text: "Records DHT11 temperature and humidity, a broad-range MQ-135 gas-sensor response and mass through a load cell with HX711 amplifier.", inBox: false, sprite: "arduino" },
  { id: 9, key: "ai", name: "AI Analyzer", text: "Processes photographs and collected measurements to point out patterns associated with changes in cauliflower condition.", inBox: false, sprite: "chip" },
];

const CX = 300, W = 105;
const P = (y: number, u: number, v: number) => `${CX + (u - v) * W},${y + (u + v) * (W / 2)}`;

function Slab({ y, T, top, left, right, children }: { y: number; T: number; top: string; left: string; right: string; children?: ReactNode }) {
  const pts = (a: [number, number][]) => a.map(([x, yy]) => `${x},${yy}`).join(" ");
  return (
    <g strokeLinejoin="miter" stroke="#101828" strokeWidth="3">
      <polygon points={pts([[CX - W, y + W / 2], [CX, y + W], [CX, y + W + T], [CX - W, y + W / 2 + T]])} fill={left} />
      <polygon points={pts([[CX, y + W], [CX + W, y + W / 2], [CX + W, y + W / 2 + T], [CX, y + W + T]])} fill={right} />
      <polygon points={pts([[CX, y], [CX + W, y + W / 2], [CX, y + W], [CX - W, y + W / 2]])} fill={top} />
      {children}
    </g>
  );
}

export default function ExplodedBox({ withLegend = true, linkLabel }: { withLegend?: boolean; linkLabel?: string }) {
  const [active, setActive] = useState<string | null>(null);
  const activeBox = PARTS.find((p) => p.key === active)?.inBox ? active : null;
  const dim = (k: string) => (activeBox && activeBox !== k ? 0.25 : 1);
  const cur = PARTS.find((p) => p.key === active);
  const holes: [number, number][] = [[0.3, 0.2], [0.3, 0.5], [0.3, 0.8], [0.7, 0.2], [0.7, 0.5], [0.7, 0.8]];
  const Y = { lid: 10, mem: 135, pad: 360, body: 480 };
  const badge = (n: number, x: number, y: number, lx: number, key: string) => (
    <g opacity={dim(key)} style={{ transition: "opacity .2s" }}>
      <line x1={x + 16} y1={y} x2={lx} y2={y} stroke="#101828" strokeWidth="2" strokeDasharray="4 4" />
      <rect x={x - 16} y={y - 16} width="32" height="32" fill={active === key ? "#FF5E24" : "#E2B43B"} stroke="#101828" strokeWidth="3" />
      <text x={x} y={y + 8} textAnchor="middle" fontSize="22" fontFamily="var(--font-display)" fill="#101828">{n}</text>
    </g>
  );

  return (
    <div className={withLegend ? "grid items-center gap-6 lg:grid-cols-[1.1fr_1fr]" : ""}>
      <figure className="m-0">
        <svg viewBox="0 0 600 660" role="img" aria-label="Exploded isometric view of the BIO BROWN package: lid with PET window, perforated kraft membrane, cauliflower, starch pad, double-layer cardboard body, and two indicator strips" className="mx-auto h-auto w-full max-w-[560px]">
          {/* body */}
          <g opacity={dim("body")} style={{ transition: "opacity .2s" }}>
            <Slab y={Y.body} T={55} top="#B98F63" left="#A07849" right="#86633B">
              <polygon points={[P(Y.body, 0.1, 0.1), P(Y.body, 0.9, 0.1), P(Y.body, 0.9, 0.9), P(Y.body, 0.1, 0.9)].join(" ")} fill="#7B5A38" strokeWidth="2" />
              <polyline points={`${CX - W},${Y.body + W / 2 + 28} ${CX},${Y.body + W + 28} ${CX + W},${Y.body + W / 2 + 28}`} fill="none" strokeWidth="2" strokeDasharray="6 4" />
            </Slab>
          </g>
          {/* pad */}
          <g opacity={dim("pad")} style={{ transition: "opacity .2s" }}>
            <Slab y={Y.pad} T={14} top="#FBF6EA" left="#E9DEC6" right="#D8CBAE">
              {[[0.25, 0.3], [0.5, 0.5], [0.7, 0.35], [0.4, 0.75], [0.75, 0.7], [0.2, 0.7]].map(([u, v], i) => {
                const [x, yy] = P(Y.pad, u, v).split(",").map(Number);
                return <rect key={i} x={x - 2} y={yy - 2} width="4" height="4" fill="#B9AC8E" stroke="none" />;
              })}
            </Slab>
          </g>
          {/* cauliflower */}
          <g opacity={dim("cauliflower")} style={{ transition: "opacity .2s" }} stroke="#101828" strokeWidth="3">
            <ellipse cx="238" cy="330" rx="42" ry="20" fill="#128E44" />
            <ellipse cx="362" cy="330" rx="42" ry="20" fill="#128E44" />
            <ellipse cx="300" cy="342" rx="52" ry="18" fill="#0B6B32" />
            {[[255, 300, 36], [345, 300, 36], [300, 280, 42], [270, 322, 32], [330, 322, 32]].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? "#FFFFFF" : "#F6F0E2"} />
            ))}
            {[[290, 270], [320, 295], [262, 305], [345, 310]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="none" strokeWidth="2" strokeOpacity=".35" />)}
          </g>
          {/* membrane */}
          <g opacity={dim("membrane")} style={{ transition: "opacity .2s" }}>
            <Slab y={Y.mem} T={8} top="#DDBD94" left="#C29C70" right="#A9835A">
              {holes.map(([u, v], i) => {
                const [x, y] = P(Y.mem, u, v).split(",").map(Number);
                return <ellipse key={i} cx={x} cy={y} rx="12" ry="6" fill="#101828" strokeWidth="0" />;
              })}
            </Slab>
          </g>
          {/* lid with PET window */}
          <g opacity={dim("pet")} style={{ transition: "opacity .2s" }}>
            <Slab y={Y.lid} T={12} top="#C9A27A" left="#AA8159" right="#8E6A47">
              <polygon points={[P(Y.lid, 0.2, 0.2), P(Y.lid, 0.8, 0.2), P(Y.lid, 0.8, 0.8), P(Y.lid, 0.2, 0.8)].join(" ")} fill="#BFE3FA" fillOpacity="0.85" strokeWidth="2.5" />
              <line x1={P(Y.lid, 0.35, 0.25).split(",")[0]} y1={P(Y.lid, 0.35, 0.25).split(",")[1]} x2={P(Y.lid, 0.6, 0.25).split(",")[0]} y2={P(Y.lid, 0.6, 0.25).split(",")[1]} stroke="#fff" strokeWidth="4" />
            </Slab>
          </g>
          {/* indicator strips */}
          <g opacity={dim("cabbage")} style={{ transition: "opacity .2s" }}>
            <polygon points="450,372 545,372 545,392 450,392" fill="#7355A3" stroke="#101828" strokeWidth="3" />
            <path d="M405,520 L450,392" stroke="#101828" strokeWidth="2" strokeDasharray="5 4" fill="none" />
          </g>
          <g opacity={dim("curcumin")} style={{ transition: "opacity .2s" }}>
            <polygon points="450,408 545,408 545,428 450,428" fill="#E2B43B" stroke="#101828" strokeWidth="3" />
            <path d="M405,530 L450,428" stroke="#101828" strokeWidth="2" strokeDasharray="5 4" fill="none" />
          </g>
          {badge(1, 50, 62, CX - W + 6, "pet")}
          {badge(2, 50, 187, CX - W + 6, "membrane")}
          {badge(3, 50, 305, 215, "cauliflower")}
          {badge(4, 50, 419, CX - W + 6, "pad")}
          {badge(5, 50, 555, CX - W + 6, "body")}
          {badge(6, 565, 345, 548, "cabbage")}
          {badge(7, 565, 440, 548, "curcumin")}
        </svg>
        <figcaption className="mt-1 text-center text-[13px] text-graphite">Schematic illustration of the layer arrangement — not a photograph of the prototype.</figcaption>
      </figure>

      {withLegend && (
        <div>
          <ol className="space-y-1.5" aria-label="Package components">
            {PARTS.map((p) => (
              <li key={p.id}>
                <button
                  onMouseEnter={() => p.inBox && setActive(p.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(p.key)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(active === p.key ? null : p.key)}
                  aria-pressed={active === p.key}
                  className={`flex w-full items-center gap-3 border-[3px] border-ink px-3 py-2 text-left transition-transform hover:-translate-x-1 ${active === p.key ? "bg-signal" : "bg-white"}`}
                >
                  <span className="pixel-text w-7 text-[1.7rem] leading-none">{p.id}</span>
                  <span className="flex-1 text-[15px] font-bold leading-snug">{p.name}</span>
                  {p.sprite && <Sprite name={p.sprite} size={2} />}
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-3 min-h-[3.5rem] border-l-[6px] border-ink bg-white/70 px-3 py-2 text-[15px]" aria-live="polite">
            {cur ? <><strong>{cur.name}.</strong> {cur.text}</> : "Hover, focus or tap a component to highlight it and read what it does."}
          </p>
          {linkLabel && (
            <Link href="/idea" className="btn btn-sm mt-3">{linkLabel}</Link>
          )}
        </div>
      )}
    </div>
  );
}
