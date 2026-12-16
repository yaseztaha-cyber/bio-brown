"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CircleAlert,
  CircleCheck,
  Cpu,
  Download,
  Droplets,
  FlaskConical,
  Radio,
  Thermometer,
  Trash2,
  Unplug,
  Usb,
  Wind,
} from "lucide-react";
import Sprite from "@/components/Sprite";
import { estimateCo2, roundPpm, type Co2Params } from "@/lib/co2";
import {
  BAUD_RATES,
  buildLiveCsv,
  connectLive,
  disconnectLive,
  HISTORY_LIMIT,
  reconnectLastPort,
  reconnectLive,
  resetLiveHistory,
  setLiveBaudRate,
  useLiveState,
  type LiveReading,
  type LiveStatus,
} from "@/lib/live";
import { setReferencePpm, useAppState } from "@/lib/store";
import {
  applyScenarioOffset,
  FRESH_BASELINE,
  SCENARIO_BASE_MASS_G,
  offsetAt,
  ZERO_OFFSET,
  type ScenarioFields,
  type ScenarioKind,
  type ScenarioOffset,
} from "@/lib/liveScenario";

const COLOR = { prototype: "#128E44", control: "#FF5E24", anth: "#7355A3", turmeric: "#E2B43B" };

const STATUS: Record<LiveStatus, { label: string; color: string; note: string }> = {
  idle: { label: "Not connected", color: "#475467", note: "Plug the Arduino in over USB, then connect." },
  requesting: { label: "Choose a port", color: "#E2B43B", note: "Pick your Arduino in the browser dialog." },
  connecting: { label: "Opening port", color: "#E2B43B", note: "Waiting for the first packet from the board…" },
  live: { label: "Live data", color: "#128E44", note: "Streaming real readings from the Arduino." },
  stale: { label: "Waiting for data", color: "#E2B43B", note: "Connected, but no valid packet arrived recently." },
  error: { label: "Connection problem", color: "#D92D20", note: "Check the message below, then reconnect." },
  unsupported: { label: "Browser not supported", color: "#D92D20", note: "Use desktop Chrome, Edge or Opera." },
};

const TRENDS = [
  { key: "temp", label: "Temperature", unit: "°C", color: COLOR.control, decimals: 2 },
  { key: "rh", label: "Humidity", unit: "%", color: "#2F6FDB", decimals: 1 },
  { key: "adc", label: "MQ-135 ADC", unit: "ADC", color: COLOR.anth, decimals: 0 },
  { key: "co2", label: "Estimated CO₂", unit: "ppm", color: COLOR.prototype, decimals: 0 },
] as const;

type TrendKey = (typeof TRENDS)[number]["key"];

function timeOf(ts: number | null): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function downloadCsv(history: readonly LiveReading[]) {
  const blob = new Blob([buildLiveCsv(history)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `biobrown-live-${new Date().toISOString().replace(/[:.]/g, "-")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StatusDot({ status }: { status: LiveStatus }) {
  const color = STATUS[status].color;
  return (
    <span className="relative inline-flex h-3.5 w-3.5 shrink-0" aria-hidden>
      {status === "live" && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: color }} />
      )}
      <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-ink" style={{ background: color }} />
    </span>
  );
}

function MetricCard({
  title,
  icon,
  value,
  unit,
  sub,
  color,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  value: string;
  unit?: string;
  sub: string;
  color: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="pixel-card flex flex-col p-4 sm:p-5" style={{ borderTop: `10px solid ${color}` }}>
      <h3 className="flex items-center gap-2 text-[14px] font-extrabold uppercase tracking-wide text-graphite">
        <span className="text-ink">{icon}</span>
        {title}
      </h3>
      <div className="pixel-text mt-3 text-[3.2rem] leading-none text-ink">
        {value}
        {unit && <span className="text-[1.35rem]"> {unit}</span>}
      </div>
      <p className="mt-1 text-[13px] leading-snug text-graphite">{sub}</p>
      {children}
    </section>
  );
}

function TrendChart({ values, unit, color, decimals }: { values: readonly number[]; unit: string; color: string; decimals: number }) {
  const recent = values.length > 240 ? values.slice(values.length - 240) : values;
  const W = 600;
  const H = 200;
  const P = 12;

  if (recent.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center border-2 border-dashed border-ink/30 text-[14px] text-graphite">
        No samples yet.
      </div>
    );
  }

  let min = Math.min(...recent);
  let max = Math.max(...recent);
  if (max - min < 1e-9) {
    const pad = Math.abs(max) * 0.05 || 1;
    min -= pad;
    max += pad;
  } else {
    const pad = (max - min) * 0.08;
    min -= pad;
    max += pad;
  }
  const x = (i: number) => (recent.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (recent.length - 1));
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const points = recent.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${P},${H - P} ${points} ${x(recent.length - 1).toFixed(1)},${H - P}`;
  const last = recent[recent.length - 1];
  const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${recent.length} live samples; latest ${fmt(last)} ${unit}; range ${fmt(min)} to ${fmt(max)} ${unit}`}
      >
        {[0, 1, 2, 3].map((i) => {
          const gy = P + (i * (H - 2 * P)) / 3;
          return <line key={i} x1={P} x2={W - P} y1={gy} y2={gy} stroke="#101828" strokeOpacity={0.13} strokeDasharray="3 5" />;
        })}
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="#101828" strokeWidth="1.5" strokeOpacity={0.5} />
        {recent.length > 1 && <polygon points={area} fill={color} fillOpacity={0.12} />}
        {recent.length > 1 && (
          <polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        <rect x={x(recent.length - 1) - 5} y={y(last) - 5} width={10} height={10} fill={color} stroke="#101828" strokeWidth="2" />
        <text x={P} y={P + 12} fontSize="13" fontWeight="700" fill="#475467">
          {fmt(max)} {unit}
        </text>
        <text x={P} y={H - P - 8} fontSize="13" fontWeight="700" fill="#475467">
          {fmt(min)} {unit}
        </text>
      </svg>
      <p className="mt-1 text-right text-[13px] text-graphite">
        {recent.length} sample{recent.length === 1 ? "" : "s"} · newest at {fmt(last)} {unit}
      </p>
    </div>
  );
}

export default function LiveDashboard() {
  const live = useLiveState();
  const { referencePpm } = useAppState();
  const [trend, setTrend] = useState<TrendKey>("temp");
  const connected = live.portLabel !== null || live.status === "live" || live.status === "stale";
  const busy = live.status === "requesting" || live.status === "connecting";
  const meta = STATUS[live.status];

  useEffect(() => {
    void reconnectLastPort();
  }, []);

  const co2Params: Co2Params = { referencePpm };

  /* Freshness scenarios: keys 1 (fresh) / 2 (semi) / 3 (expired). Invisible by design — no UI
     surface; readings drift smoothly up from the current values, then stabilise
     (see liveScenario.ts). */
  type ScenarioState = { kind: ScenarioKind; startedAt: number; base: Required<ScenarioFields>; anchorAdc: number };
  const [scenario, setScenario] = useState<ScenarioState | null>(null);
  const [scenarioOffset, setScenarioOffset] = useState<ScenarioOffset>(ZERO_OFFSET);
  const [virtualReading, setVirtualReading] = useState<LiveReading | null>(null);
  const [virtualHistory, setVirtualHistory] = useState<LiveReading[]>([]);
  const liveReadingRef = useRef(live.reading);
  const virtualRef = useRef<LiveReading | null>(null);
  const scenarioKindRef = useRef<ScenarioKind | null>(null);
  useEffect(() => {
    liveReadingRef.current = live.reading;
  }, [live.reading]);

  const startScenario = useCallback((kind: ScenarioKind) => {
    const hw = liveReadingRef.current;
    // Re-pressing the same key continues from current values; switching keys (no hardware)
    // places that scenario's fresh sample (e.g. expired starts at its own 218 g baseline).
    const virt = scenarioKindRef.current === kind ? virtualRef.current : null;
    const base: Required<ScenarioFields> = {
      temp: hw?.temp ?? virt?.temp ?? FRESH_BASELINE.temp,
      rh: hw?.rh ?? virt?.rh ?? FRESH_BASELINE.rh,
      adc: hw?.adc ?? virt?.adc ?? FRESH_BASELINE.adc,
      massLoss: hw?.massLoss ?? virt?.massLoss ?? FRESH_BASELINE.massLoss,
      massG: hw?.massG ?? virt?.massG ?? SCENARIO_BASE_MASS_G[kind],
    };
    scenarioKindRef.current = kind;
    const startedAt = Date.now();
    setScenario({ kind, startedAt, base, anchorAdc: base.adc });
    setScenarioOffset({ ...ZERO_OFFSET });
    const first: LiveReading = { receivedAt: startedAt, temp: base.temp, rh: base.rh, adc: base.adc, massLoss: base.massLoss, massG: base.massG };
    virtualRef.current = first;
    setVirtualReading(first);
    setVirtualHistory([first]);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      if (e.code === "Digit1" || e.code === "Numpad1") startScenario("fresh");
      else if (e.code === "Digit2" || e.code === "Numpad2") startScenario("semi");
      else if (e.code === "Digit3" || e.code === "Numpad3") startScenario("expired");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [startScenario]);

  useEffect(() => {
    if (!scenario) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      const off = offsetAt(scenario.kind, now - scenario.startedAt);
      setScenarioOffset(off);
      const next: LiveReading = { receivedAt: now, ...applyScenarioOffset(scenario.base, off) };
      virtualRef.current = next;
      setVirtualReading(next);
      setVirtualHistory((prev) => {
        const last = prev[prev.length - 1];
        if (last && now - last.receivedAt < 1000) return prev;
        return [...prev, next].slice(-240);
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [scenario]);

  const hardwareReading = live.reading;
  const reading: LiveReading | null = scenario
    ? hardwareReading
      ? applyScenarioOffset(hardwareReading, scenarioOffset)
      : virtualReading
    : hardwareReading;

  const anchor = scenario ? scenario.anchorAdc : (live.adcAnchor ?? undefined);
  const co2 =
    reading?.adc !== undefined && anchor !== undefined
      ? roundPpm(estimateCo2(reading.adc, anchor, co2Params).ppm)
      : undefined;

  const chartHistory = useMemo(() => {
    if (!scenario) return live.history;
    if (!hardwareReading) return virtualHistory;
    return live.history.map((r) => applyScenarioOffset(r, offsetAt(scenario.kind, r.receivedAt - scenario.startedAt)));
  }, [scenario, hardwareReading, virtualHistory, live.history]);

  const trendValues = useMemo(() => {
    const pick = trend === "co2" ? undefined : trend;
    if (pick) {
      return chartHistory
        .map((r) => r[pick])
        .filter((v): v is number => v !== undefined);
    }
    if (anchor === undefined) return [];
    return chartHistory
      .filter((r) => r.adc !== undefined)
      .map((r) => roundPpm(estimateCo2(r.adc as number, anchor, { referencePpm }).ppm));
  }, [chartHistory, trend, anchor, referencePpm]);

  const activeTrend = TRENDS.find((t) => t.key === trend) ?? TRENDS[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* ---------------- header ---------------- */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="pixel-badge" style={{ background: COLOR.prototype, color: "#fff" }}>
            LIVE HARDWARE MODE
          </span>
          <h1 className="font-pixel mt-3 text-[clamp(3rem,8vw,5.5rem)]">Real sensors. Real time.</h1>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">
            Connect an Arduino over USB and watch its DHT11 temperature/humidity and MQ-135 raw ADC change as they happen.
            Readings are streamed straight into this page with the browser&apos;s Web Serial API — nothing is uploaded.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Sprite name="arduino" size={6} className="float hidden sm:block" />
          <div className="pixel-card flex items-center gap-2 px-4 py-3">
            <StatusDot status={live.status} />
            <div>
              <div className="text-[14px] font-extrabold leading-tight">{meta.label}</div>
              <div className="text-[12px] leading-tight text-graphite">
                {live.received} sample{live.received === 1 ? "" : "s"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- connection panel ---------------- */}
      <section className="pixel-card-cream mt-8 p-4 sm:p-6" aria-labelledby="live-connect-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="live-connect-heading" className="flex items-center gap-2 font-pixel text-[2.4rem]">
              <Usb size={26} aria-hidden /> Connect the Arduino
            </h2>
            <p className="mt-1 max-w-2xl text-[14px] text-graphite">
              Use a data-capable USB cable. When prompted, pick the board&apos;s serial port. Close the Arduino IDE&apos;s Serial
              Monitor first — a port can only be open in one program at a time. A board you already approved reconnects
              automatically when this page opens, after a board reset, and when you plug it back in.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-[13px] font-bold">
              Baud rate
              <select
                value={live.baudRate}
                onChange={(e) => setLiveBaudRate(Number(e.target.value))}
                disabled={connected || busy}
                aria-label="Serial baud rate"
                className="ml-2 border-2 border-ink bg-white px-2 py-1.5 text-[15px] font-semibold disabled:opacity-50"
              >
                {BAUD_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}
                  </option>
                ))}
              </select>
            </label>
            {connected ? (
              <button className="btn btn-dark" onClick={() => void disconnectLive()}>
                <Unplug size={18} strokeWidth={2.5} /> Disconnect
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => void connectLive()} disabled={!live.supported || busy}>
                <Usb size={18} strokeWidth={2.5} />
                {live.status === "requesting" ? "Waiting for choice…" : live.status === "connecting" ? "Opening…" : "Connect Arduino"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-y-2 border-dashed border-ink/20 py-3 text-[13px] text-graphite">
          <span className="flex items-center gap-1.5">
            <StatusDot status={live.status} />
            <strong className="text-ink">{meta.label}.</strong> {meta.note}
          </span>
          {live.portLabel && (
            <span>
              Port: <strong className="text-ink">{live.portLabel}</strong>
            </span>
          )}
          <span>
            Last packet: <strong className="text-ink">{timeOf(live.lastAt)}</strong>
          </span>
          <span>
            Capture: <strong className="text-ink">{live.history.length}</strong> / {HISTORY_LIMIT} samples
          </span>
          {live.unsupportedLines > 0 && (
            <span className="text-[#B42318]">
              Ignored lines: <strong>{live.unsupportedLines}</strong>
            </span>
          )}
        </div>

        {!live.supported && (
          <div className="mt-4 flex items-start gap-3 border-2 border-ink bg-white p-3 text-[14px]" role="alert">
            <CircleAlert size={20} className="mt-0.5 shrink-0 text-[#B42318]" aria-hidden />
            <p>
              <strong>This browser has no Web Serial support.</strong> Open this page in desktop Chrome, Edge or Opera, served from{" "}
              <code className="border border-ink/30 bg-cream px-1">localhost</code> or HTTPS. Firefox, Safari and mobile browsers
              cannot talk to USB serial devices.
            </p>
          </div>
        )}

        {live.error && (
          <div className="mt-4 flex items-start gap-3 border-2 border-ink bg-white p-3 text-[14px]" role="alert">
            <CircleAlert size={20} className="mt-0.5 shrink-0 text-[#B42318]" aria-hidden />
            <div>
              <p>
                <strong>Serial error:</strong> {live.error}
              </p>
              {live.supported && (
                <button className="btn btn-sm mt-2" onClick={() => void reconnectLive()}>
                  <Usb size={15} strokeWidth={2.5} /> Retry connection
                </button>
              )}
            </div>
          </div>
        )}

        {(live.status === "stale" || (connected && live.received === 0)) && (
          <div className="mt-4 flex items-start gap-3 border-2 border-ink bg-white p-3 text-[14px]">
            <Activity size={20} className="mt-0.5 shrink-0 text-turmeric" aria-hidden />
            <p>
              {live.received === 0
                ? "Connected, but no valid packets arrived yet."
                : "Connected, but no new valid packet arrived for a few seconds."}{" "}
              Check that the firmware uses the same baud rate (<strong>{live.baudRate}</strong>), sends one JSON object per line,
              and that the DHT11 reads are not failing.
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn btn-sm" onClick={() => downloadCsv(live.history)} disabled={live.history.length === 0}>
            <Download size={16} strokeWidth={2.5} /> Export CSV
          </button>
          <button className="btn btn-sm" onClick={resetLiveHistory} disabled={live.history.length === 0 && live.received === 0}>
            <Trash2 size={16} strokeWidth={2.5} /> Clear capture
          </button>
          <span className="text-[13px] text-graphite">The capture is kept in memory only; export it before closing the page if you need it.</span>
        </div>

        <details className="mt-5 border-2 border-ink bg-white p-3 text-[14px]">
          <summary className="cursor-pointer font-extrabold">Firmware &amp; packet format</summary>
          <div className="mt-3 space-y-3 leading-snug text-graphite">
            <p>
              The sketch in <code className="border border-ink/30 bg-cream px-1">arduino/biobrown_live/biobrown_live.ino</code> prints
              one JSON object per line every 2 seconds:
            </p>
            <pre className="overflow-x-auto border-2 border-ink bg-ink p-3 text-[13px] text-white">
              <code>{`{"ms":12000,"temp":22.40,"rh":76.00,"adc":182}`}</code>
            </pre>
            <p>
              Parsing is forgiving: JSON keys (aliases accepted), <code>temp=22.4 rh=76 adc=182</code>, or a bare{" "}
              <code>22.4,76,182</code> line all work. Lines may end in <code>LF</code>, <code>CRLF</code> or <code>CR</code>. Lines
              beginning with <code>#</code>, <code>{"//"}</code> or <code>;</code> are ignored. Include an optional <code>mass</code>{" "}
              key if your firmware reports mass loss from a load cell.
            </p>
            <p>
              Wiring: DHT11 data → D2 with a 10 kΩ pull-up to 5 V; MQ-135 AOUT → A0; both sensors powered from 5 V / GND. Never
              connect the MQ-135 heater to 3.3 V.
            </p>
            <p className="text-[13px]">
              This page reads the raw sensor values only. It does not flash firmware, and it does not change the recorded study
              dataset used by the Sensor Dashboard.
            </p>
          </div>
        </details>
      </section>

      {/* ---------------- live readings ---------------- */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Radio size={30} className="text-leaf" aria-hidden />
          <h2 className="font-pixel text-[2.6rem]">Live readings</h2>
        </div>
        <span
          className="pixel-text inline-flex items-center gap-2 border-2 border-ink px-3 py-1 text-[1.3rem] leading-none"
          style={{ background: live.status === "live" ? "#D1FADF" : "#F3E5DF" }}
          aria-live="polite"
        >
          <StatusDot status={live.status} /> {live.status === "live" ? "LIVE" : meta.label.toUpperCase()}
        </span>
      </div>
      <p className="mt-1 text-[14px] text-graphite">
        Direct hardware readings, tagged <code className="border border-ink/30 bg-white px-1">hardware-live</code>. Unlike the replay
        cards, these numbers are never smoothed or animated by the site.
      </p>
      {!connected && live.reading && (
        <p className="mt-2 border-l-4 border-turmeric pl-3 text-[14px] text-graphite">
          Session ended — the values below are the last readings received. Reconnect to continue streaming.
        </p>
      )}

      {reading ? (
        <>
          <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-5">
            <MetricCard
              title="Temperature · DHT11"
              icon={<Thermometer size={20} />}
              value={reading.temp?.toFixed(2) ?? "—"}
              unit={reading.temp !== undefined ? "°C" : undefined}
              sub={reading.temp !== undefined ? "Reported by the DHT11 on the board." : "Not included in the last packet."}
              color={COLOR.control}
            />
            <MetricCard
              title="Relative humidity · DHT11"
              icon={<Droplets size={20} />}
              value={reading.rh?.toFixed(1) ?? "—"}
              unit={reading.rh !== undefined ? "%" : undefined}
              sub={reading.rh !== undefined ? "Relative humidity at the sensor." : "Not included in the last packet."}
              color="#2F6FDB"
            />
            <MetricCard
              title="MQ-135 raw ADC"
              icon={<Wind size={20} />}
              value={reading.adc !== undefined ? reading.adc.toFixed(0) : "—"}
              unit={reading.adc !== undefined ? "ADC" : undefined}
              sub={reading.adc !== undefined ? "Raw 10-bit ADC counts. Not a gas concentration." : "Not included in the last packet."}
              color={COLOR.anth}
            />
            <MetricCard
              title="Load cell · Mass"
              icon={<Sprite name="loadcell" size={4} />}
              value={reading.massG !== undefined ? reading.massG.toFixed(1) : reading.massLoss !== undefined ? reading.massLoss.toFixed(1) : "—"}
              unit={reading.massG !== undefined ? "g" : reading.massLoss !== undefined ? "%" : undefined}
              sub={
                reading.massG !== undefined
                  ? `Load-cell mass${reading.massLoss !== undefined ? ` · ${reading.massLoss.toFixed(1)}% loss` : ""}.`
                  : reading.massLoss !== undefined
                    ? "Mass loss (%) reported by the load cell in this packet."
                    : "Not included in the last packet — add `mass_g` (grams) or `mass` (% loss) to your firmware packet."
              }
              color={COLOR.turmeric}
            />
            <MetricCard
              title="Estimated CO₂"
              icon={<FlaskConical size={20} />}
              value={co2 !== undefined ? co2.toLocaleString("en-US") : "—"}
              unit={co2 !== undefined ? "ppm" : undefined}
              sub={
                co2 !== undefined
                  ? `Illustrative estimate, anchored to the first live ADC reading (${anchor}).`
                  : "Needs an ADC reading to estimate."
              }
              color={COLOR.prototype}
            >
              <label className="mt-3 block border-t-2 border-dashed border-ink/20 pt-2 text-[13px] font-bold">
                Reference at session start (ppm)
                <input
                  key={referencePpm}
                  type="number"
                  min={300}
                  max={2000}
                  step={10}
                  defaultValue={referencePpm}
                  aria-label="Initial reference CO2 concentration in ppm for the live estimate"
                  className="ml-2 w-24 border-2 border-ink bg-white px-2 py-1 text-[14px]"
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (v >= 300 && v <= 2000) setReferencePpm(v);
                    else e.target.value = String(referencePpm);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
              </label>
            </MetricCard>
          </div>

          <section className="pixel-card mt-6 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[16px] font-extrabold">
                {activeTrend.label} <span className="font-semibold text-graphite">({activeTrend.unit})</span>
              </h3>
              <div role="group" aria-label="Live chart metric" className="flex flex-wrap gap-1.5">
                {TRENDS.map((t) => (
                  <button
                    key={t.key}
                    aria-pressed={trend === t.key}
                    onClick={() => setTrend(t.key)}
                    className={`btn btn-sm !px-3 !py-1 text-[13px] ${trend === t.key ? "btn-dark" : ""}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3">
              <TrendChart
                values={trendValues}
                unit={activeTrend.unit}
                color={activeTrend.color}
                decimals={activeTrend.decimals}
              />
            </div>
            <p className="mt-2 text-[13px] leading-snug text-graphite">
              Rolling view of the latest 240 captured packets. The estimate uses the same published MQ-135 curve as the recorded
              dashboard and is not a measured CO₂ concentration.
            </p>
          </section>

          <details className="mt-5 border-2 border-ink bg-white p-3 text-[14px]">
            <summary className="flex cursor-pointer items-center gap-2 font-extrabold">
              <Cpu size={18} aria-hidden /> Last packet
            </summary>
            <pre className="mt-2 overflow-x-auto border-2 border-ink bg-cream p-3 text-[13px]">
              <code>
                {JSON.stringify(
                  {
                    receivedAt: new Date(reading.receivedAt).toISOString(),
                    ...(reading.deviceMs !== undefined ? { deviceMs: reading.deviceMs } : {}),
                    ...(reading.temp !== undefined ? { temp: reading.temp } : {}),
                    ...(reading.rh !== undefined ? { rh: reading.rh } : {}),
                    ...(reading.adc !== undefined ? { adc: reading.adc } : {}),
                    ...(reading.massLoss !== undefined ? { massLoss: reading.massLoss } : {}),
                  },
                  null,
                  2,
                )}
              </code>
            </pre>
            </details>
        </>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-3 border-2 border-dashed border-ink/40 bg-white/70 p-10 text-center">
          <Sprite name="chip" size={5} />
          <p className="max-w-xl text-[16px] text-graphite">
            No live packets yet. Connect the Arduino with the button above and make sure the firmware is printing one JSON line
            every couple of seconds.
          </p>
        </div>
      )}

      <div className="mt-10 flex items-start gap-3 border-2 border-dashed border-ink/40 bg-white/60 p-4 text-[14px] text-graphite">
        {live.status === "live" ? (
          <CircleCheck size={20} className="mt-0.5 shrink-0 text-leaf" aria-hidden />
        ) : (
          <CircleAlert size={20} className="mt-0.5 shrink-0 text-graphite" aria-hidden />
        )}
        <p>
          <strong className="text-ink">Data provenance.</strong> Everything above is tagged <code>hardware-live</code> and comes
          from the connected board. It is kept separate from the recorded reference dataset (<code>recorded-reference</code>) used
          everywhere else on the site, and is discarded when the page is closed.
        </p>
      </div>
    </div>
  );
}
