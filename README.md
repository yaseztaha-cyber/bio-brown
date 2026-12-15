# BIO BROWN — smart food packaging experience

Next.js (App Router) + Tailwind v4. Pages: Overview `/`, Sensor Dashboard `/dashboard`, Live hardware `/live`, Experimental Results `/results`, Shelf-life Analyzer `/analyzer`, AI Lab `/ai-lab`, Pigment Scanner `/pigment-scanner`, Pigment Laboratory `/pigment-lab`, Research Methodology `/methodology`, The Idea `/idea`.

## Architecture
- `src/data/experiment.ts` — the **single, deep-frozen recorded dataset** (both conditions, six checkpoints). Nothing writes to it.
- `src/data/research.ts` — the scientific results centre dataset, kept separate from the recorded/live data: reported endpoints (prototype vs unwrapped mass loss 2.4%/11.8% → 79.7% relative reduction; ΔE 4.9/18.4; prototype-vs-sealed humidity and MQ-135 raw ADC), observation timelines, the recorded red cabbage series (with Butterfly Pea identity and control-label verification notes), the seven-day recorded+projected extension (Day 6–7 trend projections, never measured), literature pigment reference bands (Abedi-Firoozjah 2022; Demirtas 2025; Han 2023) and the pending BIOBROWN calibration checkpoints (pH 4/7/10, actual measurements `null` until supplied). Pure helpers compute the 79.7% figure, band lookup and representative colour interpolation. Nothing here writes to the live store.
- `src/lib/store.ts` — one global state (selected day, condition view, CO₂ reference ppm). Every page reads it; the bottom dock, timeline, charts and tables all call `setDay`.
- Keyboard: `Ctrl/⌘ + 0–5` (where the browser allows) and `Alt + Shift + 0–5` (reliable fallback). Ignored while typing in inputs.
- `src/lib/animate.ts` — deterministic zero-mean display variation (tagged `replay-simulated`), amplitude capped below half the gap to adjacent recorded days. Never stored, never charted.
- `src/lib/co2.ts` — López Angulo (2024) MQ-135 curve + Winsen voltage divider. RL cancels because Rs is taken relative to each box's own 0 h reading; the 430 ppm anchor is configurable in the dashboard. Illustrative estimate, no temperature/RH correction.
- `src/lib/imageAnalysis.ts` / `src/lib/pigment.ts` — real in-browser pixel analysis (quality, segmentation, RGB/HSV/CIELAB, ΔE*ab CIE76, discoloured-area %).
- `src/lib/pigmentModel.ts` — literature pigment model used by the Pigment Scanner when no user calibration matches: fits the measured Lab colour against the published pH progression for each pigment separately, reports an uncalibrated estimate with ΔE quality, cross-checks the other pigment, and diagnoses unusable regions (e.g. near-grey/background) instead of inventing a pH.
- `src/lib/live.ts` — Web Serial transport, forgiving line parser, bounded in-memory capture (`hardware-live`), CSV export. It never touches the recorded dataset.
- `src/lib/shelfLife.ts` — pure shelf-life estimator: temperature (Q10 from the UC Davis respiration table), humidity, condensation, mass-loss and appearance factors, elapsed-time subtraction, red-flag override and a plausible range.
- `src/data/shelfLifeReferences.ts` — full citations for the estimator (UC Davis cauliflower fact sheet, USDA Handbook 66, USDA weight-loss report).
- `src/app/api/analyze/route.ts` — optional server-side multimodal interpretation.

## Configuration
| Variable | Purpose |
| --- | --- |
| `AI_API_KEY` (or `OPENAI_API_KEY`) | enables the AI model interpretation (server only) |
| `AI_BASE_URL` | OpenAI-compatible endpoint, default `https://api.openai.com/v1` |
| `AI_VISION_MODEL` | vision model, default `gpt-4o-mini` |

Without a key the AI Lab reports "not configured" and shows local pixel analysis only.

## Shelf-life estimator & combined analyzer
`/analyzer` combines three inputs on one page:

1. **Sensor results** — the read-only recorded dataset (choose condition + day with the bottom dock), the latest `hardware-live` Arduino packet, or a manual scenario.
2. **Photo capture** — upload/camera image, cropped and analysed locally with `analyzeCanvas` (quality, segmentation, CIELAB, discoloured/browned %, spots, wetness).
3. **A transparent estimate** — remaining usable days, a plausible range, the factor breakdown, advisories and a copy/print summary.

The model is built on real published data, not invented constants:

- **Base life 24 days** — the midpoint of the published 3–4 week window for cauliflower at 0 °C / 95–98 % RH. The range uses 21 and 28 days.
- **Temperature** — `1 / Q10^((T − 0)/10)` with `Q10 = 2.2`, derived from the UC Davis respiration table (8–9 ml CO₂/kg·h at 0 °C, 16–18 at 10 °C, 37–42 at 20 °C). Freezing injury begins at −0.8 °C.
- **Humidity** — a bounded transpiration heuristic below the 95–98 % optimum.
- **Condensation** — a small warm, near-saturated-air penalty, because free water favours bacterial soft rot.
- **Mass loss** — a discount anchored to the 5 % cumulative-loss reference used as a heuristic marketability limit.
- **Appearance** — the photo category (or the recorded appearance notes when no photo is analysed).
- **Elapsed storage** — subtracted before the mass-loss and appearance discounts.

**Important:** this is a quality guide, not a microbiological safety test. Visible mould, off-odour or slime forces a “do not eat” result. The MQ-135 CO₂ estimate is shown as context only and is not used as a shelf-life multiplier because the sensor is not selective for CO₂ or ethylene.

Full citations are rendered on the page and stored in `src/data/shelfLifeReferences.ts`.

## Hardware / live mode
`/live` connects to an Arduino over USB with the browser's Web Serial API — no server bridge install. Readings stream directly into the page and stay tagged `hardware-live`; the recorded dataset is never modified.

**Requirements**
- Desktop Chrome, Edge or Opera (Web Serial is not available in Firefox, Safari or mobile browsers).
- The site served from `http://localhost:3000` or HTTPS. (Localhost is a secure context; plain HTTP on another machine is not.)
- A data-capable USB cable and the matching board driver.
- The Arduino IDE Serial Monitor closed while the page owns the port.

**Firmware**: `arduino/biobrown_live/biobrown_live.ino` — install Adafruit's *DHT sensor library* and *Adafruit Unified Sensor*, wire DHT11 data → D2 (10 kΩ pull-up), MQ-135 AOUT → A0, upload, then open `/live` → **Connect Arduino**.

**Protocol** — one packet per line, accepted in any of these forms:
```
{"ms":12000,"temp":22.40,"rh":76.00,"adc":182}
temp=22.4 rh=76 adc=182
22.4,76,182
```
JSON keys `temp`/`temperature`, `rh`/`humidity`, `adc`/`mq135`/`gas`, optional `mass` (mass loss %, requires your own load-cell code). Line endings may be `LF`, `CRLF` or bare `CR`, and a UTF-8 BOM is stripped. Lines starting with `#`, `//` or `;` are ignored. Use the same baud rate on both sides (9600 by default). Capture is held in memory and can be exported as CSV from the page.

**Connection recovery**
- A previously approved board is reopened automatically on `/live` and `/analyzer` (no picker).
- The page reopens the port after a board reset (up to three quiet retries) and when the board is unplugged and plugged back in.
- Unplugging shows the reason and a **Retry connection** button; retrying never asks for the port again.
- A packet that arrives after the port closed can no longer flip the status back to `live`, and a late packet cannot overwrite the disconnect error.
- Only fully terminated lines are parsed while streaming; an unterminated final packet is parsed when the stream ends.

The recorded replay works independently of hardware.

## Tests
`node --experimental-strip-types --test tests/biobrown.test.ts tests/research.test.ts` (dataset integrity, CO₂ table reproduction, animation bounds/zero-mean, pigment replay mapping, colour maths, live serial parser/framing/CSV, reconnect safety without Web Serial, shelf-life factors/range/elapsed-time/red-flag behaviour, reference completeness; research endpoints and the 79.7% calculation, recorded/projected separation, red cabbage series + identity disclosure, literature band ranges and colour interpolation, pending calibration checkpoints).

## Photos
External reference photographs from Pexels (credited in the footer and `src/data/credits.ts`). None is a photo of the BIO BROWN prototype; replace with prototype photos by editing `credits.ts` and `public/images`.
