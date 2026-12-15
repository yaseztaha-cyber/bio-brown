import Link from "next/link";
import { ArrowRight, ScanEye } from "lucide-react";
import ExplodedBox from "@/components/ExplodedBox";
import HomeTimeline from "@/components/home/HomeTimeline";
import Photo from "@/components/Photo";
import Sprite from "@/components/Sprite";
import { PHOTOS } from "@/data/credits";

const STATIONS = [
  { n: "01", href: "/dashboard", title: "Sensor Dashboard", text: "Six time points, two boxes: temperature, humidity, MQ-135 raw ADC, mass loss, estimated CO₂ and both indicators.", sprite: "dht11" as const },
  { n: "02", href: "/ai-lab", title: "AI Lab", text: "Photograph a cauliflower and get colour measurements, a discolouration map and a day-by-day comparison.", sprite: "cauliflower" as const },
  { n: "03", href: "/pigment-scanner", title: "Pigment Scanner", text: "Read red cabbage anthocyanin and curcumin separately — recorded replay or your own indicator photo.", sprite: "flask" as const },
  { n: "04", href: "/idea", title: "The Idea", text: "The problem, the packaging design, how it works, and what 120 hours of data actually show.", sprite: "box" as const },
];

export default function HomePage() {
  return (
    <>
      {/* ---------------- hero ---------------- */}
      <section className="relative overflow-hidden border-b-[3px] border-ink bg-cream">
        <div className="checker absolute inset-x-0 top-0 h-3 opacity-90" aria-hidden />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <span className="pixel-badge">STEM CAPSTONE · SMART PACKAGING</span>
            <h1 className="font-pixel mt-4 text-[clamp(5rem,16vw,11rem)] leading-[0.82] text-ink">
              BIO<br />
              <span className="text-signal" style={{ WebkitTextStroke: "3px #101828" }}>BROWN</span>
            </h1>
            <p className="font-pixel mt-5 max-w-xl text-[clamp(1.8rem,3.4vw,2.6rem)] leading-[1.05]">
              Smart packaging. Natural indicators. Intelligent food monitoring.
            </p>
            <p className="mt-5 max-w-xl text-[17px] text-graphite">
              A smart cauliflower packaging prototype combining moisture management, natural pH-responsive indicators, electronic sensors, and AI-assisted image analysis.
            </p>
            <dl className="mt-6 grid max-w-xl grid-cols-3 gap-3" aria-label="Study highlights">
              {[
                ["120 h", "recorded comparison"],
                ["79.7%", "lower mass loss*"],
                ["2", "natural indicators"],
              ].map(([v, l]) => (
                <div key={l} className="border-[3px] border-ink bg-white px-3 py-2 shadow-[4px_4px_0_#101828]">
                  <dd className="pixel-text text-[1.9rem] leading-none">{v}</dd>
                  <dt className="mt-1 text-[12px] font-bold uppercase tracking-wide text-graphite">{l}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[12px] text-graphite">*Prototype vs unwrapped control at 120 h — see Experimental Results for the calculation.</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/dashboard" className="btn btn-primary !px-6 !py-3 text-[17px]">
                Open the dashboard <ArrowRight size={20} strokeWidth={3} />
              </Link>
              <Link href="/ai-lab" className="btn !px-6 !py-3 text-[17px]">
                <ScanEye size={20} strokeWidth={2.6} /> Try the AI Analyzer
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px]">
            <Photo photo={PHOTOS.cauliflowerField} priority aspect="4 / 3.4" sizes="(min-width: 1024px) 40vw, 90vw" className="shadow-[8px_8px_0_#101828]" />
            <div className="pixel-card absolute -bottom-8 -left-3 flex items-center gap-3 p-3 sm:-left-8">
              <div className="flex flex-col items-center">
                <Sprite name="flask" size={5} recolor={{ L: "#7355A3" }} title="Red cabbage anthocyanin vial" />
                <span className="text-[13px] font-bold">Anthocyanin</span>
              </div>
              <div className="flex flex-col items-center">
                <Sprite name="flask" size={5} recolor={{ L: "#E2B43B" }} title="Curcumin vial" />
                <span className="text-[13px] font-bold">Curcumin</span>
              </div>
              <p className="max-w-[9rem] text-[13px] leading-tight text-graphite">Two natural indicators, read separately</p>
            </div>
            <Sprite name="spark" size={5} className="float absolute -right-3 -top-6" />
            <Sprite name="leaf" size={5} className="float absolute right-6 top-[-2.2rem] hidden sm:block" style={{ animationDelay: "1s" }} />
          </div>
        </div>
      </section>
      <div className="pixel-strip" aria-hidden />

      {/* ---------------- components ---------------- */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <span className="pixel-badge">THE PACKAGE</span>
        <h2 className="font-pixel mt-3 max-w-3xl text-[clamp(2.8rem,6vw,4.6rem)]">Nine parts, one smart box.</h2>
        <p className="mt-3 max-w-2xl text-[17px] text-graphite">
          Explore the BIO BROWN package layer by layer — from the double-layer cardboard body to the Arduino monitoring system and the AI Analyzer.
        </p>
        <div className="mt-10">
          <ExplodedBox linkLabel="Read the full idea" />
        </div>
      </section>

      {/* ---------------- timeline ---------------- */}
      <section className="checker-soft border-y-[3px] border-ink">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <span className="pixel-badge">FIVE-DAY STUDY</span>
          <h2 className="font-pixel mt-3 text-[clamp(2.8rem,6vw,4.6rem)]">0 h → 120 h</h2>
          <p className="mt-3 max-w-2xl text-[17px] text-graphite">
            Two boxes of cauliflower, one with six ventilation openings and one sealed, observed at six checkpoints. Pick one to jump straight into its readings.
          </p>
          <div className="pixel-card mt-8 p-5 sm:p-8">
            <HomeTimeline />
          </div>
          <p className="mt-4 text-[14px] text-graphite">
            Keyboard: <kbd className="border-2 border-ink bg-white px-1.5 font-bold">Ctrl</kbd>+0–5 or <kbd className="border-2 border-ink bg-white px-1.5 font-bold">Alt</kbd>+<kbd className="border-2 border-ink bg-white px-1.5 font-bold">Shift</kbd>+0–5 from any page.
          </p>
        </div>
      </section>

      {/* ---------------- scientific results highlight ---------------- */}
      <section className="border-b-[3px] border-ink bg-ink text-white" aria-label="Scientific results highlight">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <span className="pixel-badge">SCIENTIFIC RESULTS CENTER</span>
            <p className="pixel-text mt-4 text-[clamp(3.5rem,9vw,6rem)] leading-none text-turmeric">79.7%</p>
            <p className="font-pixel mt-2 text-[1.8rem]">LOWER RELATIVE MASS LOSS</p>
            <p className="mt-3 max-w-md text-[15px] text-white/75">
              Six-perforation prototype vs unwrapped control after 120 hours (2.4% vs 11.8% mass loss) — a relative reduction in reported mass loss, with the full calculation shown.
            </p>
          </div>
          <div className="space-y-4">
            <p className="max-w-xl text-[17px] text-white/85">
              The <strong className="text-turmeric">Experimental Results Center</strong> adds the three-condition comparison, the sealed design&apos;s failure sequence, and a seven-day timeline where Day 6–7 are clearly marked trend-based projections. The{" "}
              <strong className="text-turmeric">Pigment Laboratory</strong> holds separate literature reference scales for red cabbage anthocyanin and curcumin — with BIOBROWN buffer calibration honestly marked as pending.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/results" className="btn btn-primary">Experimental Results <ArrowRight size={18} /></Link>
              <Link href="/pigment-lab" className="btn">Pigment Laboratory</Link>
              <Link href="/methodology" className="btn">Methodology</Link>
            </div>
            <p className="text-[13px] text-white/60">Live monitoring is unchanged: the dashboard and hardware mode keep showing their own data, separately.</p>
          </div>
        </div>
      </section>

      {/* ---------------- indicators + stations ---------------- */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <span className="pixel-badge">NATURAL INDICATORS</span>
          <h2 className="font-pixel text-[clamp(2.8rem,6vw,4.6rem)]">Colour tells the story.</h2>
          <p className="text-[17px] text-graphite">
            Red cabbage anthocyanin and turmeric&apos;s curcumin both change colour as the chemistry inside the package shifts. In the sealed control they ran far from their starting colours; in the ventilated prototype they moved much less.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <Photo photo={PHOTOS.cabbageHalf} aspect="1 / 1.05" sizes="(min-width: 1024px) 20vw, 45vw" />
            <Photo photo={PHOTOS.turmeric} aspect="1 / 1.05" position="40% 50%" sizes="(min-width: 1024px) 20vw, 45vw" />
          </div>
        </div>
        <div>
          <span className="pixel-badge">EXPLORE</span>
          <h2 className="font-pixel mt-3 text-[clamp(2.8rem,6vw,4.6rem)]">Four stations.</h2>
          <ul className="mt-6 divide-y-[3px] divide-ink border-[3px] border-ink bg-white">
            {STATIONS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="group flex items-center gap-4 p-4 no-underline transition-colors hover:bg-turmeric/40 sm:p-5">
                  <span className="font-pixel text-[3rem] text-signal">{s.n}</span>
                  <span className="flex-1">
                    <span className="font-pixel block text-[2rem]">{s.title}</span>
                    <span className="block text-[15px] text-graphite">{s.text}</span>
                  </span>
                  <Sprite name={s.sprite} size={3} className="hidden sm:block" />
                  <ArrowRight className="transition-transform group-hover:translate-x-1" strokeWidth={3} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
