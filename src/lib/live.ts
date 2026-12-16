"use client";

import { useSyncExternalStore } from "react";

/**
 * BIO BROWN — live hardware session (Web Serial).
 *
 * This module is the ONLY place that talks to the Arduino. It never touches the
 * recorded reference dataset in `src/data/experiment.ts`: live packets are held in
 * a separate, bounded, in-memory ring buffer and every reading is tagged
 * `hardware-live` by the UI that renders it.
 *
 * Transport: newline-delimited text over USB serial (Web Serial API).
 * Accepted line formats:
 *   {"temp":22.4,"rh":76,"adc":182}        JSON (recommended; extra keys ignored)
 *   22.4,76,182                            CSV: temperature, humidity, ADC[, mass loss]
 *   temp=22.4 rh=76 adc=182                key=value / key:value pairs
 * Lines starting with #, // or ; are treated as comments/handshakes and ignored.
 */

export type LiveStatus = "idle" | "requesting" | "connecting" | "live" | "stale" | "error" | "unsupported";

export interface LiveReading {
  /** Host clock timestamp (ms since epoch) when the packet was parsed. */
  receivedAt: number;
  /** Temperature in °C. */
  temp?: number;
  /** Relative humidity in %. */
  rh?: number;
  /** MQ-135 raw ADC counts. */
  adc?: number;
  /** Optional mass loss in % (requires a load cell in the firmware). */
  massLoss?: number;
  /** Optional absolute mass in grams from the load cell (`mass_g` / `grams` packet keys). */
  massG?: number;
  /** Optional device uptime in ms (`ms` key in the JSON packet). */
  deviceMs?: number;
}

export interface LiveState {
  supported: boolean;
  status: LiveStatus;
  baudRate: number;
  portLabel: string | null;
  reading: LiveReading | null;
  /** Bounded capture of this session (oldest first). */
  history: readonly LiveReading[];
  /** Timestamp of the last accepted reading. */
  lastAt: number | null;
  /** First ADC value captured in this session — the CO₂ reference anchor. */
  adcAnchor: number | null;
  error: string | null;
  /** Non-empty lines that could not be parsed. */
  unsupportedLines: number;
  /** Accepted packets in this session. */
  received: number;
}

export const BAUD_RATES = [9600, 57600, 115200] as const;
export const DEFAULT_BAUD_RATE = 9600;
export const HISTORY_LIMIT = 1800;
export const STALE_AFTER_MS = 6000;

const SERVER_STATE: LiveState = {
  supported: false,
  status: "idle",
  baudRate: DEFAULT_BAUD_RATE,
  portLabel: null,
  reading: null,
  history: [],
  lastAt: null,
  adcAnchor: null,
  error: null,
  unsupportedLines: 0,
  received: 0,
};

function hasSerial(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator && !!navigator.serial;
}

const INITIAL: LiveState =
  typeof navigator === "undefined"
    ? SERVER_STATE
    : {
        ...SERVER_STATE,
        supported: hasSerial(),
        status: hasSerial() ? "idle" : "unsupported",
      };

let state: LiveState = INITIAL;
const listeners = new Set<() => void>();

function set(patch: Partial<LiveState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): LiveState {
  return state;
}

function getServerSnapshot(): LiveState {
  return SERVER_STATE;
}

export function useLiveState(): LiveState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

const NUMBER = /^-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?$/;

type LiveField = "temp" | "rh" | "adc" | "massLoss" | "massG";

const ALIASES: Record<string, LiveField> = {
  temp: "temp",
  temperature: "temp",
  temperaturec: "temp",
  tempc: "temp",
  t: "temp",
  rh: "rh",
  humidity: "rh",
  hum: "rh",
  humi: "rh",
  relativehumidity: "rh",
  h: "rh",
  adc: "adc",
  mq135: "adc",
  mq135adc: "adc",
  gas: "adc",
  g: "adc",
  raw: "adc",
  mass: "massLoss",
  massloss: "massLoss",
  weightloss: "massLoss",
  massg: "massG",
  grams: "massG",
  gram: "massG",
  massgrams: "massG",
  weightg: "massG",
  weightgrams: "massG",
};

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (NUMBER.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function inRange(n: number | undefined, min: number, max: number): n is number {
  return n !== undefined && n >= min && n <= max;
}

/**
 * Split a serial buffer into complete lines. Handles LF, CRLF and bare CR
 * terminators (some boards print `\r` only) and strips a leading UTF-8 BOM.
 * The returned `rest` is the unterminated tail and must stay buffered.
 */
export function splitSerialLines(buffer: string): { lines: string[]; rest: string } {
  const clean = buffer.startsWith("\uFEFF") ? buffer.slice(1) : buffer;
  const parts = clean.split(/\r\n|\n|\r/);
  const rest = parts.pop() ?? "";
  return { lines: parts, rest };
}

function makeReading(fields: Partial<Record<LiveField, number>>, deviceMs?: number): LiveReading | null {
  const reading: LiveReading = { receivedAt: Date.now() };
  if (inRange(fields.temp, -50, 100)) reading.temp = fields.temp;
  if (inRange(fields.rh, 0, 100)) reading.rh = fields.rh;
  if (inRange(fields.adc, 0, 65535)) reading.adc = fields.adc;
  if (inRange(fields.massLoss, -100, 100)) reading.massLoss = fields.massLoss;
  if (inRange(fields.massG, 0, 10000)) reading.massG = fields.massG;
  if (inRange(deviceMs, 0, Number.MAX_SAFE_INTEGER)) reading.deviceMs = deviceMs;
  if (
    reading.temp === undefined &&
    reading.rh === undefined &&
    reading.adc === undefined &&
    reading.massLoss === undefined &&
    reading.massG === undefined
  ) {
    return null;
  }
  return reading;
}

function fromEntries(entries: [string, unknown][]): LiveReading | null {
  const fields: Partial<Record<LiveField, number>> = {};
  let deviceMs: number | undefined;
  for (const [rawKey, rawValue] of entries) {
    const key = normalizeKey(rawKey);
    const field = ALIASES[key];
    if (field) {
      const value = asNumber(rawValue);
      if (value !== undefined) fields[field] = value;
    } else if (key === "ms" || key === "millis" || key === "devicems" || key === "uptime") {
      deviceMs = asNumber(rawValue);
    }
  }
  return makeReading(fields, deviceMs);
}

/** Parse one serial line. Returns null for comments, blank lines and unrecognised text. */
export function parseSerialLine(line: string): LiveReading | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("#") || trimmed.startsWith("//") || trimmed.startsWith(";")) return null;

  // 1) JSON object
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      return fromEntries(Object.entries(parsed as Record<string, unknown>));
    } catch {
      return null;
    }
  }

  // 2) key=value / key:value pairs (e.g. temp=22.4 rh=76 adc=182)
  const pairs = Array.from(trimmed.matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)\s*[=:]\s*(-?\d+(?:\.\d+)?)/g));
  if (pairs.length > 0) {
    return fromEntries(pairs.map((m) => [m[1].trim(), m[2]] as [string, string]));
  }

  // 3) Bare CSV: temp,rh,adc[,mass loss]
  const parts = trimmed.split(/[,;\t ]+/).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => NUMBER.test(p))) {
    const n = parts.map(Number);
    return makeReading({ temp: n[0], rh: n[1], adc: n[2], massLoss: n[3] });
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Serial transport                                                    */
/* ------------------------------------------------------------------ */

let port: SerialPort | null = null;
/** Last port we opened successfully — kept after a disconnect so it can be reopened without the picker. */
let lastPort: SerialPort | null = null;
let readerRef: ReadableStreamDefaultReader<Uint8Array> | null = null;
let watchTimer: ReturnType<typeof setInterval> | null = null;
let closing = false;
let serialEventsBound = false;
let reconnectInFlight: Promise<boolean> | null = null;
let lastReconnectAt = 0;
let autoReconnectAttempts = 0;

/** Minimum gap between automatic reopen attempts. */
const RECONNECT_COOLDOWN_MS = 1200;
/** Cap on quiet retries after an unexpected close, so a dead board cannot loop forever. */
const MAX_AUTO_RECONNECTS = 3;

const MIN_COMMIT_MS = 80;
let pending: LiveReading | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lastCommit = 0;

function message(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return fallback;
}

function portLabelFor(p: SerialPort): string {
  try {
    const info = p.getInfo();
    const hex = (n: number | undefined) =>
      n === undefined ? "????" : n.toString(16).toUpperCase().padStart(4, "0");
    if (info.usbVendorId !== undefined || info.usbProductId !== undefined) {
      return `USB ${hex(info.usbVendorId)}:${hex(info.usbProductId)}`;
    }
  } catch {
    /* getInfo is optional in older implementations */
  }
  return "Serial device";
}

function stopWatch() {
  if (watchTimer !== null) {
    clearInterval(watchTimer);
    watchTimer = null;
  }
}

function startWatch() {
  stopWatch();
  watchTimer = setInterval(() => {
    if (state.status !== "live" && state.status !== "stale" && state.status !== "connecting") return;
    const stale = state.lastAt === null || Date.now() - state.lastAt > STALE_AFTER_MS;
    if (stale && (state.status === "live" || state.status === "connecting")) set({ status: "stale" });
    else if (!stale && state.status === "stale") set({ status: "live" });
  }, 1000);
}

function flushPending() {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!pending) return;
  const reading = pending;
  pending = null;
  lastCommit = Date.now();
  autoReconnectAttempts = 0;
  const next = [...state.history, reading];
  set({
    reading,
    history: next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next,
    lastAt: reading.receivedAt,
    adcAnchor: state.adcAnchor ?? reading.adc ?? null,
    received: state.received + 1,
    // A packet that arrives after the port closed must not resurrect the session.
    status: port ? "live" : state.status,
    error: port ? null : state.error,
  });
}

function ingest(reading: LiveReading) {
  pending = reading;
  const wait = MIN_COMMIT_MS - (Date.now() - lastCommit);
  if (wait <= 0) flushPending();
  else if (flushTimer === null) flushTimer = setTimeout(flushPending, wait);
}

function handleLine(line: string) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//") || trimmed.startsWith(";")) return;
  const reading = parseSerialLine(trimmed);
  if (!reading) {
    set({ unsupportedLines: state.unsupportedLines + 1 });
    return;
  }
  ingest(reading);
}

async function readLoop(p: SerialPort) {
  if (!p.readable) {
    set({ status: "error", error: "The serial port did not expose a readable stream." });
    scheduleSilentRetry();
    return;
  }
  const decoder = new TextDecoder();
  const reader = p.readable.getReader();
  readerRef = reader;
  let buffer = "";

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const split = splitSerialLines(buffer);
      buffer = split.rest;
      for (const line of split.lines) handleLine(line);
      if (buffer.length > 8192) buffer = buffer.slice(-2048);
    }
    // Deliver a final unterminated packet (some firmwares omit the last newline).
    if (buffer.trim()) handleLine(buffer);
  } catch (err) {
    if (!closing) {
      set({ status: "error", error: message(err, "Lost the serial connection. Is the Arduino still plugged in?") });
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
    if (!closing && port === p) {
      port = null;
      stopWatch();
      set({
        status: "error",
        portLabel: null,
        error: state.error ?? "The serial port closed. Reconnect the Arduino and click Reconnect.",
      });
      // Boards that reset (rather than being unplugged) can be reopened silently.
      scheduleSilentRetry();
    }
  }
}

/** Quietly reopen the last port a few times after an unexpected close, then stop. */
function scheduleSilentRetry() {
  if (closing || autoReconnectAttempts >= MAX_AUTO_RECONNECTS) return;
  autoReconnectAttempts += 1;
  const delay = 900 * autoReconnectAttempts;
  setTimeout(async () => {
    if (closing || port) return;
    const ok = await reconnectLive({ silent: true });
    if (!ok) scheduleSilentRetry();
  }, delay);
}

async function openPort(selected: SerialPort, silent = false): Promise<boolean> {
  if (!silent) set({ status: "connecting", portLabel: portLabelFor(selected), error: null });
  try {
    await selected.open({ baudRate: state.baudRate, bufferSize: 4096 });
  } catch (err) {
    // A silent retry must not replace a more useful error message.
    if (!silent) {
      set({
        status: "error",
        error: message(err, `Could not open the port at ${state.baudRate} baud. Close the Arduino IDE Serial Monitor and try again.`),
        portLabel: null,
      });
    }
    return false;
  }

  port = selected;
  lastPort = selected;
  autoReconnectAttempts = 0;
  bindSerialEvents();
  set({
    status: "connecting",
    portLabel: portLabelFor(selected),
    error: null,
    lastAt: Date.now(),
  });
  startWatch();
  void readLoop(selected);
  return true;
}

function bindSerialEvents() {
  if (serialEventsBound || !navigator.serial) return;
  serialEventsBound = true;
  const serial = navigator.serial;
  serial.addEventListener("disconnect", (event) => {
    if (event.target !== port) return;
    port = null;
    stopWatch();
    if (!closing) {
      set({
        status: "error",
        portLabel: null,
        error: "The Arduino was disconnected (USB unplugged). Plug it back in — the page reconnects automatically — or click Reconnect.",
      });
    }
  });
  serial.addEventListener("connect", (event) => {
    // Reopen only a device this tab has already used (the permission is still granted).
    if (closing || port || !lastPort || event.target !== lastPort) return;
    void reconnectLive({ silent: true });
  });
}

/** Open the browser's port picker and start a live session. Must be called from a user gesture. */
export async function connectLive(): Promise<void> {
  if (!hasSerial() || !navigator.serial) {
    set({
      status: "unsupported",
      error: "Web Serial is not available in this browser. Use desktop Chrome, Edge or Opera (over HTTPS or localhost).",
    });
    return;
  }
  if (port || reconnectInFlight || state.status === "requesting" || state.status === "connecting") return;

  set({ status: "requesting", error: null });
  let selected: SerialPort;
  try {
    selected = await navigator.serial.requestPort();
  } catch (err) {
    const cancelled = err instanceof DOMException && err.name === "NotFoundError";
    set({
      status: "idle",
      error: cancelled ? null : message(err, "Could not get permission for a serial port."),
    });
    return;
  }
  await openPort(selected);
}

/**
 * Reopen a port that was already approved in this browser — no picker.
 *
 * Tries the exact port used before a disconnect first, then the most recently
 * granted port. Called on page load, on replug and from the Retry button, so it
 * is safe to call repeatedly: concurrent calls share one in-flight promise and
 * a short cooldown prevents hammering the device.
 *
 * `silent` failures keep the existing error/status instead of overwriting it.
 */
export async function reconnectLive(opts?: { silent?: boolean }): Promise<boolean> {
  if (!hasSerial() || !navigator.serial) return false;
  if (port || state.status === "requesting" || state.status === "connecting") return false;
  if (reconnectInFlight) return reconnectInFlight;

  const silent = opts?.silent ?? false;
  const now = Date.now();
  // Automatic retries are throttled; an explicit Retry click is not.
  if (silent && now - lastReconnectAt < RECONNECT_COOLDOWN_MS) return false;
  lastReconnectAt = now;

  reconnectInFlight = (async () => {
    try {
      const ports = await navigator.serial!.getPorts();
      if (ports.length === 0) return false;
      const known = lastPort ? ports.find((p) => p === lastPort) : undefined;
      return await openPort(known ?? ports[ports.length - 1], silent);
    } catch {
      return false;
    } finally {
      reconnectInFlight = null;
    }
  })();

  return reconnectInFlight;
}

/** Page-load helper: quiet, one attempt, never throws. */
export async function reconnectLastPort(): Promise<boolean> {
  return reconnectLive({ silent: true });
}

/** Close the port and stop the session. Captured history is kept. */
export async function disconnectLive(): Promise<void> {
  closing = true;
  stopWatch();
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  pending = null;

  const reader = readerRef;
  readerRef = null;
  if (reader) {
    try {
      await reader.cancel();
    } catch {
      /* already cancelled */
    }
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
  }

  const p = port;
  port = null;
  if (p) {
    try {
      await p.close();
    } catch {
      /* port may already be gone after an unplug */
    }
  }

  set({
    status: state.supported ? "idle" : "unsupported",
    portLabel: null,
    error: null,
  });
  closing = false;
}

/** Baud rate can only change while disconnected. */
export function setLiveBaudRate(rate: number) {
  if (port) return;
  if (!(BAUD_RATES as readonly number[]).includes(rate)) return;
  set({ baudRate: rate });
}

/** Clear the captured session buffer (does not disconnect). */
export function resetLiveHistory() {
  pending = null;
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  set({
    history: [],
    reading: null,
    received: 0,
    unsupportedLines: 0,
    lastAt: port ? Date.now() : null,
    adcAnchor: null,
  });
}

/** CSV export of the captured session, one row per packet. */
export function buildLiveCsv(history: readonly LiveReading[]): string {
  const header = "received_at,iso_time,temp_c,relative_humidity_percent,mq135_adc,mass_loss_percent,mass_g";
  const rows = history.map((r) =>
    [
      r.receivedAt,
      new Date(r.receivedAt).toISOString(),
      r.temp ?? "",
      r.rh ?? "",
      r.adc ?? "",
      r.massLoss ?? "",
      r.massG ?? "",
    ].join(","),
  );
  return [header, ...rows].join("\n");
}
