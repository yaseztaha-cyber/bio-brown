"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, FlaskConical, House, LayoutDashboard, Lightbulb, Pipette, Radio, ScanEye, TestTube, Timer } from "lucide-react";
import Sprite from "./Sprite";
import { HOURS } from "@/data/experiment";
import { CREDIT_LIST, SCIENCE_REFERENCES } from "@/data/credits";
import { useLiveState } from "@/lib/live";
import { nextDay, prevDay, setDay, useAppState } from "@/lib/store";

const NAV = [
  { href: "/", label: "Overview", Icon: House },
  { href: "/dashboard", label: "Sensor Dashboard", Icon: LayoutDashboard },
  { href: "/live", label: "Live mode", Icon: Radio },
  { href: "/results", label: "Results", Icon: FlaskConical },
  { href: "/analyzer", label: "Shelf-life", Icon: Timer },
  { href: "/ai-lab", label: "AI Lab", Icon: ScanEye },
  { href: "/pigment-scanner", label: "Pigment Scanner", Icon: Pipette },
  { href: "/pigment-lab", label: "Pigment Lab", Icon: TestTube },
  { href: "/methodology", label: "Methodology", Icon: BookOpen },
  { href: "/idea", label: "The Idea", Icon: Lightbulb },
];

export function SiteHeader() {
  const path = usePathname();
  const live = useLiveState();
  const streaming = live.status === "live";
  const waiting = live.status === "stale";
  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-cream">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <Link href="/" className="flex items-center gap-3 no-underline" aria-label="BIO BROWN — overview">
          <Sprite name="cauliflower" size={4} />
          <span className="font-pixel text-[2rem] text-ink">BIO BROWN</span>
        </Link>
        <nav aria-label="Primary" className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-1 sm:justify-end">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-full border-[3px] px-3 py-1.5 text-[15px] font-bold no-underline transition-colors ${
                  active ? "border-ink bg-ink text-white shadow-[3px_3px_0_#FF5E24]" : "border-transparent text-ink hover:border-ink hover:bg-white"
                }`}
              >
                <Icon size={17} strokeWidth={2.5} aria-hidden />
                {label}
                {href === "/live" && (streaming || waiting) && (
                  <span
                    className={`h-2 w-2 rounded-full ring-2 ring-white ${streaming ? "bg-leaf" : "bg-turmeric"}`}
                    title={streaming ? "Live hardware connected" : "Live hardware connected — waiting for data"}
                    aria-hidden
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

/** Global keyboard shortcuts: Ctrl/⌘ + 0–5 (where the browser allows) and Alt + Shift + 0–5 (reliable fallback). */
function useDayShortcuts(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      const m = /^(?:Digit|Numpad)([0-5])$/.exec(e.code);
      if (!m) return;
      const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
      const alt = e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey;
      if (ctrl || alt) {
        e.preventDefault();
        setDay(Number(m[1]));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

/** The ONE global day selector, fixed to the bottom of every replay page.
 *  Research pages (results / pigment lab / methodology) use full recorded
 *  series and pH controls instead, so the day dock — and its shortcuts — rest there. */
export function ReplayDock() {
  const path = usePathname();
  const hideDock = path === "/live" || path.startsWith("/results") || path.startsWith("/pigment-lab") || path.startsWith("/methodology");
  useDayShortcuts(!hideDock);
  const { day } = useAppState();
  if (hideDock) return null;
  return (
    <div className="print-hide pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center px-2">
      <div
        role="group"
        aria-label="Storage day selector"
        className="pointer-events-auto flex items-center gap-1 rounded-full border-[3px] border-ink bg-white p-1.5 shadow-[4px_4px_0_#101828] sm:gap-2"
      >
        <button className="btn btn-sm !rounded-full !p-1.5" onClick={prevDay} disabled={day === 0} aria-label="Previous storage day">
          <ChevronLeft size={18} strokeWidth={3} />
        </button>
        <div className="flex gap-1">
          {HOURS.map((h, i) => (
            <button
              key={h}
              onClick={() => setDay(i)}
              aria-pressed={day === i}
              aria-label={`Day ${i}, ${h} hours`}
              title={`Ctrl+${i} · Alt+Shift+${i}`}
              className={`pixel-text h-9 min-w-9 border-2 border-ink px-1.5 text-[1.35rem] leading-none transition-transform hover:-translate-y-0.5 ${
                day === i ? "bg-signal text-ink" : "bg-cream text-ink"
              }`}
            >
              {i}
            </button>
          ))}
        </div>
        <button className="btn btn-sm !rounded-full !p-1.5" onClick={nextDay} disabled={day === 5} aria-label="Next storage day">
          <ChevronRight size={18} strokeWidth={3} />
        </button>
        <div className="pixel-text hidden min-w-[5.5rem] pl-1 pr-3 text-right text-[1.5rem] sm:block" aria-live="polite">
          Day {day} · {HOURS[day]} h
        </div>
      </div>
    </div>
  );
}

export function PageTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <main key={path} id="main" className="page-enter">
      {children}
    </main>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t-[3px] border-ink bg-ink text-white">
      <div className="pixel-strip" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Sprite name="cauliflower" size={4} />
            <span className="font-pixel text-4xl">BIO BROWN</span>
          </div>
          <p className="mt-3 max-w-sm text-[15px] text-white/80">
            A STEM capstone: smart cauliflower packaging with natural indicators, electronic sensors and AI-assisted image analysis.
            Indicator pH values are colour-based estimates, not pH-meter readings. Nothing here guarantees food safety.
          </p>
        </div>
        <div>
          <h2 className="font-pixel text-2xl text-turmeric">Scientific references</h2>
          <ul className="mt-2 space-y-2 text-[14px] text-white/80">
            {SCIENCE_REFERENCES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-pixel text-2xl text-turmeric">Photo credits</h2>
          <p className="mt-2 text-[14px] text-white/80">
            Reference photographs from Pexels (not photographs of the BIO BROWN prototype):
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
            {CREDIT_LIST.map((p) => (
              <li key={p.id}>
                <a className="underline underline-offset-2 hover:text-turmeric" href={p.url} target="_blank" rel="noreferrer noopener">
                  {p.credit}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
