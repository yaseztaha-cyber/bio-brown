import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA, HOURS, SUPPLIED_CO2_ESTIMATES, indicatorFor, type Condition, type DayIndex } from "../src/data/experiment.ts";
import { DEFAULT_CO2_PARAMS, estimateSeries, estimateCo2, ppmFromRatio, ratioFromPpm, roundPpm } from "../src/lib/co2.ts";
import { CYCLE_MS, amplitudeFor, animatedReading, zeroMeanWave } from "../src/lib/animate.ts";
import { deltaE76, hexToRgb, rgbToHsv, rgbToLab } from "../src/lib/color.ts";
import { nearest, nominalReferences, samplePixels } from "../src/lib/pigment.ts";
import { buildLiveCsv, parseSerialLine, reconnectLive, splitSerialLines } from "../src/lib/live.ts";
import {
  appearanceFactor,
  condensationFactor,
  estimateShelfLife,
  formatDays,
  humidityFactor,
  massLossFactor,
  SHELF_LIFE_PARAMS,
  temperatureFactor,
} from "../src/lib/shelfLife.ts";
import { SHELF_LIFE_REFERENCES } from "../src/data/shelfLifeReferences.ts";

const CONDS: Condition[] = ["prototype", "control"];

test("day mapping is 0,24,48,72,96,120 h", () => {
  assert.deepEqual([...HOURS], [0, 24, 48, 72, 96, 120]);
});

test("dataset: exact recorded values and immutability", () => {
  assert.deepEqual([...DATA.prototype.temp], [22.4, 22.8, 23.1, 22.7, 23.3, 23.0]);
  assert.deepEqual([...DATA.prototype.rh], [76, 81, 83, 84, 85, 86]);
  assert.deepEqual([...DATA.prototype.adc], [182, 189, 202, 218, 236, 254]);
  assert.deepEqual([...DATA.prototype.massLoss], [0.0, 0.4, 0.9, 1.4, 1.9, 2.4]);
  assert.deepEqual([...DATA.control.temp], [22.5, 23.0, 23.4, 23.1, 23.6, 23.3]);
  assert.deepEqual([...DATA.control.rh], [78, 89, 93, 95, 96, 96]);
  assert.deepEqual([...DATA.control.adc], [184, 206, 239, 280, 328, 375]);
  assert.deepEqual([...DATA.control.massLoss], [0.0, 0.3, 0.8, 1.6, 2.9, 4.3]);
  assert.ok(Object.isFrozen(DATA) && Object.isFrozen(DATA.control.adc) && Object.isFrozen(DATA.control.turmeric[0]));
  assert.throws(() => {
    (DATA.control.adc as number[])[0] = 1;
  });
  assert.equal(Object.keys(DATA).sort().join(), "control,prototype", "no unwrapped-control dataset");
});

test("indicator replay results per day (Ctrl+1 and Ctrl+2 examples)", () => {
  const r = (c: Condition, p: "cabbage" | "curcumin", d: DayIndex) => indicatorFor(c, p, d);
  assert.deepEqual(r("prototype", "cabbage", 1), { colour: "Violet-blue", ph: 6.1 });
  assert.deepEqual(r("control", "cabbage", 1), { colour: "Blue-violet", ph: 6.4 });
  assert.deepEqual(r("prototype", "curcumin", 1), { colour: "Bright yellow", ph: 6.1 });
  assert.deepEqual(r("control", "curcumin", 1), { colour: "Deep yellow", ph: 6.4 });
  assert.deepEqual(r("prototype", "cabbage", 2), { colour: "Blue-violet", ph: 6.4 });
  assert.deepEqual(r("control", "cabbage", 2), { colour: "Blue", ph: 7.1 });
  assert.deepEqual(r("prototype", "curcumin", 2), { colour: "Deep yellow", ph: 6.4 });
  assert.deepEqual(r("control", "curcumin", 2), { colour: "Yellow-orange", ph: 7.1 });
  assert.deepEqual(r("control", "curcumin", 5), { colour: "Orange-brown", ph: 8.8 });
  assert.deepEqual(r("control", "cabbage", 5), { colour: "Teal-green", ph: 8.8 });
  // every day yields a distinct control pH for each pigment (no fixed result)
  for (const p of ["cabbage", "curcumin"] as const) {
    assert.equal(new Set([0, 1, 2, 3, 4, 5].map((d) => r("control", p, d as DayIndex).ph)).size, 6);
  }
});

test("CO2 formula reproduces the supplied estimate table", () => {
  for (const c of CONDS) {
    const got = estimateSeries(DATA[c].adc).map((e) => roundPpm(e.ppm));
    assert.deepEqual(got, [...SUPPLIED_CO2_ESTIMATES[c]]);
  }
});

test("CO2: anchor, inverse relation and configurable reference", () => {
  assert.ok(Math.abs(ppmFromRatio(ratioFromPpm(1234)) - 1234) < 1e-6);
  assert.equal(Math.round(estimateCo2(182, 182).ppm), 430);
  const hi = estimateCo2(254, 182, { referencePpm: 600 }).ppm;
  const lo = estimateCo2(254, 182, DEFAULT_CO2_PARAMS).ppm;
  assert.ok(hi > lo, "changing the reference recalculates the estimate");
  // raw ADC series is preserved
  assert.deepEqual(estimateSeries(DATA.control.adc).map((e) => e.adc), [...DATA.control.adc]);
});

test("animated values: zero-mean, bounded, never reach the neighbouring day", () => {
  const N = 2400;
  for (const c of CONDS) {
    for (const metric of ["temp", "rh", "adc"] as const) {
      for (const d of [0, 1, 2, 3, 4, 5] as DayIndex[]) {
        let sum = 0;
        const amp = amplitudeFor(metric, c, d);
        const ref = DATA[c][metric][d];
        for (let i = 0; i < N; i++) {
          const v = animatedReading(metric, c, d, (i / N) * CYCLE_MS);
          sum += v.value;
          assert.ok(Math.abs(v.value - ref) <= amp + 1e-9);
          assert.equal(v.reference, ref);
          assert.equal(v.source, "replay-simulated");
          for (const nb of [d - 1, d + 1]) {
            if (nb < 0 || nb > 5) continue;
            const other = DATA[c][metric][nb];
            if (other === ref) assert.equal(v.value, ref, "identical neighbouring records → no variation");
            else assert.ok(Math.abs(v.value - ref) < Math.abs(other - ref), "stays closer to its own day");
          }
        }
        assert.ok(Math.abs(sum / N - ref) < 1e-6, `mean equals reference (${c} ${metric} day ${d})`);
      }
    }
  }
  assert.ok(Math.max(...Array.from({ length: 500 }, (_, i) => Math.abs(zeroMeanWave((i / 500) * CYCLE_MS, CYCLE_MS, 1)))) <= 1);
  assert.ok(amplitudeFor("temp", "control", 2) <= 0.2 && amplitudeFor("adc", "control", 2) <= 3);
});

test("recorded data is unchanged after animation calls", () => {
  const before = JSON.stringify(DATA);
  for (let i = 0; i < 100; i++) animatedReading("adc", "control", 3, i * 137);
  assert.equal(JSON.stringify(DATA), before);
});

test("colour maths", () => {
  const white = rgbToLab([255, 255, 255]);
  assert.ok(Math.abs(white[0] - 100) < 0.1 && Math.abs(white[1]) < 0.1 && Math.abs(white[2]) < 0.1);
  const black = rgbToLab([0, 0, 0]);
  assert.ok(black[0] < 0.1);
  assert.deepEqual(rgbToHsv([255, 0, 0]).map(Math.round), [0, 100, 100]);
  assert.equal(deltaE76([50, 0, 0], [50, 3, 4]), 5);
});

test("pigment nearest-reference matching keeps scales separate", () => {
  const px = new Uint8ClampedArray(40 * 40 * 4);
  const [r, g, b] = hexToRgb("#EC9A12");
  for (let i = 0; i < px.length; i += 4) { px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; }
  const s = samplePixels(px)!;
  const cur = nearest(s.lab, nominalReferences("curcumin"))!;
  assert.equal(cur.entry.label, "Yellow-orange");
  assert.equal(cur.quality, "close");
  const cab = nearest(s.lab, nominalReferences("cabbage"))!;
  assert.equal(cab.quality, "no reliable match");
  assert.equal(nearest(s.lab, []), null, "no calibration → no match");
  assert.equal(samplePixels(new Uint8ClampedArray(8)), null);
});

test("live serial parser: JSON, key=value, CSV and aliases", () => {
  const json = parseSerialLine('{"ms":1200,"temp":22.4,"rh":76,"adc":182}');
  assert.deepEqual([json?.temp, json?.rh, json?.adc, json?.deviceMs], [22.4, 76, 182, 1200]);
  assert.ok((json?.receivedAt ?? 0) > 0);

  const k = parseSerialLine("temp=22.4 rh=76 adc=182");
  assert.deepEqual([k?.temp, k?.rh, k?.adc], [22.4, 76, 182]);

  const csv = parseSerialLine("22.4,76,182,1.5");
  assert.deepEqual([csv?.temp, csv?.rh, csv?.adc, csv?.massLoss], [22.4, 76, 182, 1.5]);

  const aliases = parseSerialLine('{"temperature":23,"humidity":"48","gas":300,"mass":0.4}');
  assert.deepEqual([aliases?.temp, aliases?.rh, aliases?.adc, aliases?.massLoss], [23, 48, 300, 0.4]);

  const short = parseSerialLine("T:22.4 H:76 G:182");
  assert.deepEqual([short?.temp, short?.rh, short?.adc], [22.4, 76, 182]);

  const words = parseSerialLine("Temperature: 22.4 C Humidity: 76 %");
  assert.deepEqual([words?.temp, words?.rh], [22.4, 76]);

  assert.equal(parseSerialLine("# handshake line"), null);
  assert.equal(parseSerialLine("// comment"), null);
  assert.equal(parseSerialLine("hello world"), null);
  assert.equal(parseSerialLine(""), null);
  assert.equal(parseSerialLine('{"rh":120}'), null, "out-of-range-only packet is rejected");
  assert.equal(parseSerialLine('{"temp":22}')?.temp, 22);
});

test("live serial framing handles LF, CRLF, bare CR and a UTF-8 BOM", () => {
  const lf = splitSerialLines('{"temp":22}\n{"temp":23}\n{"temp":2');
  assert.deepEqual(lf.lines, ['{"temp":22}', '{"temp":23}']);
  assert.equal(lf.rest, '{"temp":2');

  const crlf = splitSerialLines("a\r\nb\r\n");
  assert.deepEqual(crlf.lines, ["a", "b"]);
  assert.equal(crlf.rest, "");

  const cr = splitSerialLines("a\rb\rc");
  assert.deepEqual(cr.lines, ["a", "b"]);
  assert.equal(cr.rest, "c");

  const bom = splitSerialLines("\uFEFFtemp=22\r\n");
  assert.deepEqual(bom.lines, ["temp=22"]);
  assert.equal(bom.rest, "");

  assert.deepEqual(splitSerialLines(""), { lines: [], rest: "" });
});

test("live reconnect is safe when Web Serial is unavailable", async () => {
  const nav = (globalThis as { navigator?: { serial?: unknown } }).navigator;
  assert.equal(nav?.serial, undefined, "Node has no Web Serial");
  assert.equal(await reconnectLive(), false);
  assert.equal(await reconnectLive({ silent: true }), false);
});

const near = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;

test("shelf life: temperature scaling follows the published respiration curve", () => {
  assert.equal(temperatureFactor(0), 1);
  assert.equal(temperatureFactor(-0.8), 0);
  assert.equal(temperatureFactor(-2), 0);
  assert.ok(near(temperatureFactor(-0.4), 0.5));
  assert.ok(near(temperatureFactor(10), 1 / 2.2, 1e-6));
  assert.ok(near(temperatureFactor(20), 1 / 2.2 ** 2, 1e-6));
  for (let t = 0; t < 30; t++) assert.ok(temperatureFactor(t + 1) < temperatureFactor(t), "factor decreases with warmth");
  assert.ok(temperatureFactor(40) >= SHELF_LIFE_PARAMS.minTempFactor);
  // 0→10 °C respiration rises ~2×, 10→20 °C ~2.3×, so the Q10 lies in that band
  assert.ok(SHELF_LIFE_PARAMS.q10 >= 2 && SHELF_LIFE_PARAMS.q10 <= 2.3);
});

test("shelf life: humidity, condensation, mass-loss and appearance factors", () => {
  assert.equal(humidityFactor(96), 1);
  assert.equal(humidityFactor(100), 1);
  assert.ok(humidityFactor(95) < 1 && humidityFactor(95) > 0.9);
  assert.ok(near(humidityFactor(86), 0.8, 1e-9));
  assert.ok(near(humidityFactor(80), 0.68, 1e-9));
  assert.equal(humidityFactor(40), 0.65, "bounded below");

  assert.equal(condensationFactor(0, 96), 1);
  assert.equal(condensationFactor(23, 86), 1);
  assert.ok(near(condensationFactor(23, 96), 0.85, 1e-9));
  assert.ok(condensationFactor(23, 96) < condensationFactor(10, 96));

  assert.equal(massLossFactor(null), 1);
  assert.equal(massLossFactor(0), 1);
  assert.ok(near(massLossFactor(5), 0.25, 1e-9));
  assert.equal(massLossFactor(10), 0.15, "bounded below");
  assert.ok(massLossFactor(2.4) > massLossFactor(4.3));

  assert.equal(appearanceFactor("Bright white"), 1);
  assert.equal(appearanceFactor("Slight cream coloration"), 0.85);
  assert.equal(appearanceFactor("Visible yellowing"), 0.65);
  assert.equal(appearanceFactor("Noticeable discoloration"), 0.4);
  assert.equal(appearanceFactor("Severe visible deterioration"), 0.15);
  assert.equal(appearanceFactor("Uncertain"), 1);
  assert.equal(appearanceFactor(null), 1);
});

test("shelf life: optimum estimate, range and elapsed subtraction", () => {
  const ideal = estimateShelfLife({
    tempC: 0,
    rhPct: 96,
    massLossPct: 0,
    appearance: "Bright white",
    elapsedDays: 0,
  });
  assert.ok(ideal);
  assert.equal(ideal.status, "fresh");
  assert.equal(ideal.confidence, "high");
  assert.ok(near(ideal.environmentalDays, 24, 1e-9));
  assert.ok(near(ideal.remainingDays, 24, 1e-9));
  assert.deepEqual(ideal.rangeDays.map((d) => Math.round(d)), [21, 28]);
  assert.ok(ideal.rangeDays[0] <= ideal.remainingDays && ideal.remainingDays <= ideal.rangeDays[1]);

  const warm = estimateShelfLife({ tempC: 23, rhPct: 96, elapsedDays: 0 });
  assert.ok(warm);
  assert.ok(warm.environmentalDays > 3 && warm.environmentalDays < 5, "room temperature gives a few days, not weeks");
  assert.equal(warm.status, "fresh");

  const late = estimateShelfLife({ tempC: 23, rhPct: 96, elapsedDays: 5 });
  assert.ok(late);
  assert.equal(late.remainingDays, 0);
  assert.equal(late.status, "past-limit");
  assert.equal(late.elapsedDays, 5);

  const noElapsed = estimateShelfLife({ tempC: 0, rhPct: 96, massLossPct: 0, appearance: "Bright white" });
  assert.ok(noElapsed);
  assert.equal(noElapsed.elapsedDays, null);
  assert.ok(near(noElapsed.remainingDays, noElapsed.environmentalDays, 1e-9));
});

test("shelf life: low humidity, mass loss and appearance all shorten life", () => {
  const dry = estimateShelfLife({ tempC: 5, rhPct: 70 });
  const humid = estimateShelfLife({ tempC: 5, rhPct: 96 });
  assert.ok(dry && humid);
  assert.ok(dry.environmentalDays < humid.environmentalDays);

  const damaged = estimateShelfLife({
    tempC: 5,
    rhPct: 96,
    massLossPct: 4.3,
    appearance: "Noticeable discoloration",
  });
  assert.ok(damaged);
  assert.ok(damaged.remainingDays < humid.remainingDays / 2);
  assert.ok(damaged.conditionFactor < 0.3);
});

test("shelf life: red flags override the estimate and missing inputs return null", () => {
  const unsafe = estimateShelfLife({ tempC: 0, rhPct: 96, redFlags: { mould: true } });
  assert.ok(unsafe);
  assert.equal(unsafe.status, "unsafe");
  assert.equal(unsafe.confidence, "low");
  assert.ok(unsafe.advisories.some((a) => /discard/i.test(a)));

  assert.equal(estimateShelfLife({ tempC: Number.NaN, rhPct: 96 }), null);
  assert.equal(estimateShelfLife({ tempC: 0, rhPct: Number.NaN }), null);

  assert.equal(formatDays(0), "0");
  assert.equal(formatDays(0.4), "0.4");
  assert.equal(formatDays(24), "24");
  assert.equal(formatDays(3.9), "4");
});

test("shelf life: recorded dataset produces sensible end-of-storage results", () => {
  for (const c of CONDS) {
    const d0 = estimateShelfLife({
      tempC: DATA[c].temp[0],
      rhPct: DATA[c].rh[0],
      massLossPct: DATA[c].massLoss[0],
      appearance: DATA[c].appearanceCategory[0],
      elapsedDays: 0,
    });
    assert.ok(d0);
    assert.ok(d0.status === "fresh" || d0.status === "use-soon", `${c} day 0 is still usable`);
    assert.ok(d0.remainingDays > 0);
    assert.ok(d0.rangeDays[0] <= d0.remainingDays && d0.remainingDays <= d0.rangeDays[1]);

    const d5 = estimateShelfLife({
      tempC: DATA[c].temp[5],
      rhPct: DATA[c].rh[5],
      massLossPct: DATA[c].massLoss[5],
      appearance: DATA[c].appearanceCategory[5],
      elapsedDays: DATA[c].massLoss.length - 1,
    });
    assert.ok(d5);
    assert.notEqual(d5.status, "fresh", `${c} day 5 is not fresh`);
  }
});

test("shelf-life references are complete and citable", () => {
  assert.ok(SHELF_LIFE_REFERENCES.length >= 3);
  assert.ok(SHELF_LIFE_REFERENCES.some((r) => r.id === "ucdavis-cauliflower"));
  for (const r of SHELF_LIFE_REFERENCES) {
    assert.ok(r.short.length > 5 && r.citation.length > 20);
    assert.ok(/^https?:\/\//.test(r.url));
    assert.ok(r.facts.length > 0);
  }
});

test("live capture exports a stable CSV", () => {
  const csv = buildLiveCsv([
    { receivedAt: 0, temp: 22.4, adc: 182 },
    { receivedAt: 1000, rh: 76 },
  ]);
  const lines = csv.split("\n");
  assert.equal(lines[0], "received_at,iso_time,temp_c,relative_humidity_percent,mq135_adc,mass_loss_percent,mass_g");
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes("1970-01-01T00:00:00.000Z,22.4,,182,"));
  assert.ok(lines[2].endsWith(",76,,,"));
});
