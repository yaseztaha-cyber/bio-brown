"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Camera, Crop, ImagePlus, Maximize, RefreshCw, RotateCcw, RotateCw, Trash2, Upload, X } from "lucide-react";

type Crop = { x: number; y: number; w: number; h: number };
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SRC = 1600;
const MAX_OUT = 1024;

function cropCanvas(src: HTMLCanvasElement, crop: Crop | null): HTMLCanvasElement {
  if (!crop) return src;
  const sx = Math.round(crop.x * src.width), sy = Math.round(crop.y * src.height);
  const sw = Math.max(8, Math.round(crop.w * src.width)), sh = Math.max(8, Math.round(crop.h * src.height));
  const k = Math.min(1, MAX_OUT / Math.max(sw, sh));
  const out = document.createElement("canvas");
  out.width = Math.max(8, Math.round(sw * k));
  out.height = Math.max(8, Math.round(sh * k));
  out.getContext("2d")!.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out;
}

function fromDrawable(d: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, MAX_SRC / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(d, 0, 0, c.width, c.height);
  return c;
}

export default function ImageWorkbench({
  onCanvas,
  scanning = false,
  cropLabel = "Crop region",
  emptyTitle = "Drop a photograph here",
}: {
  onCanvas: (c: HTMLCanvasElement | null) => void;
  scanning?: boolean;
  cropLabel?: string;
  emptyTitle?: string;
}) {
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [cam, setCam] = useState(false);
  const display = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const gesture = useRef<{ mode: "draw" | "move"; sx: number; sy: number; start: Crop | null } | null>(null);
  const [live, setLive] = useState<Crop | null>(null);

  useEffect(() => {
    if (!src || !display.current) return;
    display.current.width = src.width;
    display.current.height = src.height;
    display.current.getContext("2d")!.drawImage(src, 0, 0);
  }, [src]);

  const commit = useCallback(
    (s: HTMLCanvasElement | null, c: Crop | null) => {
      setSrc(s);
      setCrop(c);
      onCanvas(s ? cropCanvas(s, c) : null);
    },
    [onCanvas],
  );

  const loadFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    if (!ACCEPT.includes(file.type)) return setError("Unsupported file type. Please use a JPG, PNG or WEBP image.");
    if (file.size > MAX_BYTES) return setError("That file is larger than 20 MB. Please choose a smaller photograph.");
    try {
      let canvas: HTMLCanvasElement;
      if (typeof createImageBitmap === "function") {
        const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
        canvas = fromDrawable(bmp, bmp.width, bmp.height);
        bmp.close();
      } else {
        const url = URL.createObjectURL(file);
        const img = await new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = () => rej(new Error("decode"));
          i.src = url;
        });
        canvas = fromDrawable(img, img.naturalWidth, img.naturalHeight);
        URL.revokeObjectURL(url);
      }
      setName(file.name);
      commit(canvas, null);
    } catch {
      setError("This image could not be decoded. Try another file.");
    }
  };

  const rotate = (dir: 1 | -1) => {
    if (!src) return;
    const c = document.createElement("canvas");
    c.width = src.height;
    c.height = src.width;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((dir * Math.PI) / 2);
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
    commit(c, null);
  };

  const norm = (e: RPointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
  };
  const onDown = (e: RPointerEvent) => {
    if (!src) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = norm(e);
    const inside = crop && p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h;
    gesture.current = { mode: inside ? "move" : "draw", sx: p.x, sy: p.y, start: crop };
    if (!inside) setLive({ x: p.x, y: p.y, w: 0, h: 0 });
  };
  const onMove = (e: RPointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const p = norm(e);
    if (g.mode === "draw") {
      setLive({ x: Math.min(g.sx, p.x), y: Math.min(g.sy, p.y), w: Math.abs(p.x - g.sx), h: Math.abs(p.y - g.sy) });
    } else if (g.start) {
      const nx = Math.max(0, Math.min(1 - g.start.w, g.start.x + p.x - g.sx));
      const ny = Math.max(0, Math.min(1 - g.start.h, g.start.y + p.y - g.sy));
      setLive({ ...g.start, x: nx, y: ny });
    }
  };
  const onUp = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || !src) return;
    const l = live;
    setLive(null);
    if (l && l.w > 0.03 && l.h > 0.03) commit(src, l);
    else if (g.mode === "draw") setLive(null);
  };

  const keyCrop = (e: React.KeyboardEvent) => {
    if (!src) return;
    const c = crop ?? { x: 0.15, y: 0.15, w: 0.7, h: 0.7 };
    const step = e.shiftKey ? 0.1 : 0.03;
    let n = { ...c };
    if (e.key === "ArrowLeft") n.x = Math.max(0, c.x - step);
    else if (e.key === "ArrowRight") n.x = Math.min(1 - c.w, c.x + step);
    else if (e.key === "ArrowUp") n.y = Math.max(0, c.y - step);
    else if (e.key === "ArrowDown") n.y = Math.min(1 - c.h, c.y + step);
    else if (e.key === "+" || e.key === "=") n = { x: c.x + step / 2, y: c.y + step / 2, w: Math.max(0.1, c.w - step), h: Math.max(0.1, c.h - step) };
    else if (e.key === "-") { const w = Math.min(1, c.w + step), h = Math.min(1, c.h + step); n = { x: Math.max(0, Math.min(1 - w, c.x - step / 2)), y: Math.max(0, Math.min(1 - h, c.y - step / 2)), w, h }; }
    else return;
    e.preventDefault();
    commit(src, n);
  };

  const shown = live ?? crop;
  const outW = src && crop ? Math.round(crop.w * src.width) : src?.width;
  const outH = src && crop ? Math.round(crop.h * src.height) : src?.height;

  return (
    <div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={captureRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ""; }} />

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-sm btn-primary" onClick={() => fileRef.current?.click()}>
          {src ? <RefreshCw size={16} /> : <Upload size={16} />} {src ? "Replace image" : "Upload photograph"}
        </button>
        <button
          className="btn btn-sm"
          onClick={() => {
            setError(null);
            if (typeof navigator.mediaDevices?.getUserMedia === "function" && window.isSecureContext) setCam(true);
            else captureRef.current?.click();
          }}
        >
          <Camera size={16} /> Take photograph
        </button>
        <button className="btn btn-sm" onClick={() => rotate(-1)} disabled={!src} aria-label="Rotate left"><RotateCcw size={16} /> Rotate</button>
        <button className="btn btn-sm" onClick={() => rotate(1)} disabled={!src} aria-label="Rotate right"><RotateCw size={16} /> Rotate</button>
        <button className="btn btn-sm" onClick={() => src && commit(src, { x: 0.15, y: 0.15, w: 0.7, h: 0.7 })} disabled={!src}><Crop size={16} /> Centre 70%</button>
        <button className="btn btn-sm" onClick={() => src && commit(src, null)} disabled={!src || !crop}><Maximize size={16} /> Full frame</button>
        <button className="btn btn-sm" onClick={() => { setName(""); setError(null); commit(null, null); }} disabled={!src}><Trash2 size={16} /> Remove</button>
      </div>

      {error && (
        <p role="alert" className="pop mt-3 border-2 border-ink bg-white p-3 text-[15px] font-semibold" style={{ borderLeft: "10px solid #FF5E24" }}>
          {error}
        </p>
      )}

      <div className="mt-3">
        {!src ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); loadFile(e.dataTransfer.files?.[0]); }}
            className={`checker-soft flex min-h-[300px] flex-col items-center justify-center gap-3 border-[3px] border-dashed border-ink p-6 text-center ${drag ? "!bg-signal/20" : ""}`}
          >
            <ImagePlus size={44} strokeWidth={1.8} aria-hidden />
            <div className="font-pixel text-[2.2rem]">{emptyTitle}</div>
            <p className="max-w-sm text-[15px] text-graphite">JPG, PNG or WEBP up to 20 MB. Photos are processed in your browser and are not stored.</p>
            <button className="btn btn-primary" onClick={() => fileRef.current?.click()}><Upload size={18} /> Choose a file</button>
          </div>
        ) : (
          <div>
            <div
              ref={frame}
              tabIndex={0}
              role="application"
              aria-label={`${cropLabel}. Drag on the image to select an area, drag inside it to move. Arrow keys move the selection, plus and minus resize it.`}
              onKeyDown={keyCrop}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="relative mx-auto w-full max-w-[720px] touch-none select-none overflow-hidden border-[3px] border-ink bg-ink"
              style={{ aspectRatio: `${src.width} / ${src.height}`, cursor: "crosshair", maxHeight: "70vh" }}
            >
              <canvas ref={display} className="reveal absolute inset-0 h-full w-full" />
              {/* measurement grid */}
              <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)", backgroundSize: "10% 10%" }} />
              {shown && (
                <>
                  <div className="pointer-events-none absolute inset-0 bg-ink/45" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 ${shown.y * 100}%,${shown.x * 100}% ${shown.y * 100}%,${shown.x * 100}% ${(shown.y + shown.h) * 100}%,${(shown.x + shown.w) * 100}% ${(shown.y + shown.h) * 100}%,${(shown.x + shown.w) * 100}% ${shown.y * 100}%,0 ${shown.y * 100}%)` }} />
                  <div className="pointer-events-none absolute border-[3px] border-dashed border-signal" style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%`, width: `${shown.w * 100}%`, height: `${shown.h * 100}%`, boxShadow: "0 0 0 2px #fff" }} />
                </>
              )}
              {scanning && <div className="scan-line" />}
              {(["left-1 top-1 border-l-4 border-t-4", "right-1 top-1 border-r-4 border-t-4", "left-1 bottom-1 border-l-4 border-b-4", "right-1 bottom-1 border-r-4 border-b-4"]).map((c) => (
                <span key={c} className={`pointer-events-none absolute h-5 w-5 border-white ${c}`} />
              ))}
            </div>
            <p className="mt-2 text-center text-[13px] text-graphite">
              {name && <strong className="text-ink">{name}</strong>} · {outW}×{outH}px {crop ? `(${cropLabel.toLowerCase()} selected)` : "(full frame)"} · drag to select, drag inside to move
            </p>
          </div>
        )}
      </div>

      {cam && <CameraPanel onClose={() => setCam(false)} onFallback={() => { setCam(false); captureRef.current?.click(); }} onShot={(c) => { setCam(false); setName("camera capture"); commit(c, null); }} />}
    </div>
  );
}

function CameraPanel({ onClose, onShot, onFallback }: { onClose: () => void; onShot: (c: HTMLCanvasElement) => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } }, audio: false });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play();
          setReady(true);
        }
      } catch (e) {
        const n = (e as DOMException).name;
        setErr(
          n === "NotAllowedError" || n === "SecurityError"
            ? "Camera permission was denied. Allow camera access in your browser's site settings, or upload a photograph instead."
            : n === "NotFoundError" || n === "OverconstrainedError"
              ? "No camera was found on this device. Upload a photograph instead."
              : n === "NotReadableError"
                ? "The camera is in use by another application. Close it and try again."
                : "The camera could not be started. Upload a photograph instead.",
        );
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const snap = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    onShot(fromDrawable(v, v.videoWidth, v.videoHeight));
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-4" role="dialog" aria-modal="true" aria-label="Camera capture">
      <div className="pixel-card pop w-full max-w-xl p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-pixel text-[2rem]">Camera</h3>
          <button className="btn btn-sm !p-1.5" onClick={onClose} aria-label="Close camera"><X size={18} /></button>
        </div>
        {err ? (
          <div className="mt-3">
            <p role="alert" className="border-2 border-ink p-3 font-semibold" style={{ borderLeft: "10px solid #FF5E24" }}>{err}</p>
            <div className="mt-3 flex gap-2">
              <button className="btn btn-sm btn-primary" onClick={onFallback}><Upload size={16} /> Use file / camera app</button>
              <button className="btn btn-sm" onClick={onClose}>Close</button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-3 aspect-video overflow-hidden border-[3px] border-ink bg-ink">
              <video ref={video} playsInline muted className="h-full w-full object-cover" />
            </div>
            <button className="btn btn-primary mt-3 w-full" onClick={snap} disabled={!ready}><Camera size={18} /> {ready ? "Capture" : "Starting camera…"}</button>
          </>
        )}
      </div>
    </div>
  );
}
