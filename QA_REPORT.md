# BIO BROWN — Scientific Results Center + Pigment Laboratory: QA Report

Upgrade of the existing BIO BROWN application (`build-bio-brown-ai-website`). The live
dashboard, hardware mode and all existing routes were preserved; three sections were
added inside the existing shell/navigation/design system:

- `/results` — Experimental Results Center (reported 120 h comparisons + 7-day timeline)
- `/pigment-lab` — Pigment Laboratory (literature reference scales + calibration checkpoints)
- `/methodology` — Research Methodology (conditions, instruments, definitions, limitations, provenance)

## Data-integrity decisions (read first)

The pre-existing recorded dataset (`src/data/experiment.ts`) contains only two conditions:
the six-perforation prototype and the **sealed** control (final mass loss 4.3%). The results
document additionally reports an **unwrapped control** (mass loss 11.8%, ΔE 18.4 at 120 h) for
which no sensor/time series exists. Therefore:

- Unwrapped values are stored in `src/data/research.ts` as **reported endpoints only** — no
  intermediate unwrapped series was invented, and no chart draws one.
- The sealed 4.3% remains in the dashboard dataset untouched and is shown on `/results`
  clearly labelled as a different comparison ("sealed ≠ unwrapped").
- The 79.7% figure compares prototype vs unwrapped only: (11.8 − 2.4) / 11.8 × 100 = 79.66…% → **79.7%**,
  presented strictly as a relative reduction in reported mass loss (9.4 percentage points),
  with an explicit "not shelf life / freshness / spoilage / guaranteed efficiency" guardrail.
- Humidity and MQ-135 comparisons are labelled **prototype vs sealed** throughout; their
  reported endpoints were cross-checked against the recorded dataset by test.
- ΔE seven-day chart shows only the reported 120 h endpoint (4.9) plus projections — no
  intermediate ΔE checkpoints were reported, so none are drawn.
- Day 6–7 values (mass 2.9/3.4%, ΔE 6.1/7.3, RH 87/88%, cabbage pH est. 7.7/8.0) are dashed,
  hollow-marker **trend projections** behind a 120 h divider, with the required disclaimer.
  No Day 6–7 control, MQ-135 or curcumin values exist or are shown.
- **Red cabbage series (§7) conflict disclosed, not hidden:** an earlier presentation called
  the strip Butterfly Pea; the corrected results document says red cabbage anthocyanin. The
  page carries a data-quality note (identity requires verification). Additionally, the
  reported control pH values are numerically identical to the dashboard's **sealed**-control
  series although the results document presents them against an unwrapped control — the page
  shows both candidate labels ("label note") rather than silently choosing one.
- Pigment Laboratory keeps three evidence classes visibly separate: literature reference
  (Abedi-Firoozjah 2022 doi:10.3390/polym14081629; Demirtas 2025 doi:10.3390/foods14223846;
  Han 2023 doi:10.3390/foods12081577), BIOBROWN reported observations, and BIOBROWN buffer
  calibration. Calibration checkpoints (pH 4/7/10 per pigment) show literature reference
  colours with the actual-measurement column as **"BIOBROWN-SPECIFIC CALIBRATION PENDING"**
  (`actualHex: null` in data) — no fictional measurements anywhere.
- No experimental photographs of trial events exist in the project, so the sealed-failure and
  prototype timelines are labelled observation records, not invented images.
- Five data categories (live hardware, recorded historical, reported endpoints, projections,
  literature/calibration) remain in separate modules; nothing research-related writes to the
  live store or the frozen recorded dataset.

## Verification performed

| Check | Result |
|---|---|
| Unit tests (`tests/biobrown.test.ts` + `tests/research.test.ts`) | **30/30 pass** — incl. exact endpoints, 79.7% calculation, sealed-series immutability, projection exactness/separation, cabbage series + identity notes, pigment band ranges, interpolation clamping, calibration nulls, literature pigment model band estimates + near-grey diagnosis |
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `npm run build` | pass (all 10 pages; 3 new routes prerendered static). Note: build requires `DATABASE_URL` env — pre-existing template behaviour in `src/db/index.ts` / `/api/health`, unrelated to this change; verified with a local dummy URL |
| Route smoke test (production server) | `/`, `/dashboard`, `/live`, `/results`, `/pigment-lab`, `/methodology`, `/analyzer`, `/ai-lab`, `/pigment-scanner`, `/idea` all HTTP 200 |
| Content assertions on served HTML | 79.7% + calculation, 11.8/2.4, ΔE 18.4/4.9, divider + projection disclaimer, Butterfly Pea note, raw-ADC labelling, sealed vs unwrapped labelling, both DOIs, calibration-pending labels — all present |
| Mobile layout (390 px, in-browser DOM measurement) | No horizontal overflow on `/`, `/dashboard`, `/idea`, `/results`, `/pigment-lab`, `/methodology` (scrollWidth ≤ viewport, zero unclipped overflowing elements). Fixes applied: chart wrapper `min-w-0` + SVG `max-width`, grid `min-w-0` children, sr-only tables wrapped so they cannot expand scroll area, tooltip `max-w`, fluid Timeline buttons, `grid-cols-1` on dashboard replay grid, `overflow-x: clip` on body |
| Interaction test (pigment laboratory) | Curcumin tab switch and pH-10 jump verified in-browser: band label "Reddish-brown", swatch transitions to rgb(158,74,20) = #9E4A14, Demirtas citation rendered |
| Console errors | None on `/results`, `/pigment-lab`, `/methodology`, `/dashboard`, `/live` |
| Existing functionality | Dashboard replay, day dock/shortcuts, live mode page, analyzer, AI lab, pigment scanner, idea page all still serve and render; recorded dataset test proves sealed/prototype series byte-identical |

## Known environment notes

- The Playwright MCP server was unavailable in this environment (connection timeouts), so
  browser QA used the in-app browser (screenshots, DOM interaction, console) plus 390 px
  iframe DOM probes for layout measurement. Headless-Chrome `--window-size` screenshots crop
  at the window edge in this environment and are not representative of layout; the DOM
  measurements above are the reliable overflow evidence.
- Reduced-motion: the 79.7% count-up is instant under `prefers-reduced-motion`, and the
  global CSS already collapses animations for that preference.
- Run locally: `npm run dev` (or `npm run build && npm start`). Database-backed pages are
  unaffected; only the pre-existing `/api/health` template route needs `DATABASE_URL`.
