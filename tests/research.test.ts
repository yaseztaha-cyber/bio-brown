import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../src/data/experiment.ts";
import {
  AMBIENT_TEMP_C,
  CABBAGE_REFERENCE,
  CALIBRATION_BUFFER_PHS,
  CALIBRATION_PENDING_LABEL,
  CURCUMIN_REFERENCE,
  EXTENDED_METRICS,
  PROJECTION_DISCLAIMER,
  RECORDED_CABBAGE_SERIES,
  RECORDED_DURATION_H,
  REPORTED_ENDPOINTS,
  bandAtPh,
  calibrationCheckpoints,
  endpointsMatchRecordedDataset,
  massLossDifferencePoints,
  referenceStripGradient,
  relativeMassLossReductionPct,
  representativeColorAtPh,
} from "../src/data/research.ts";
import { hexToRgb, rgbToHsv, rgbToLab } from "../src/lib/color.ts";
import { estimatePigmentPh } from "../src/lib/pigmentModel.ts";
import { applyScenarioOffset, offsetAt, SCENARIO_BASE_MASS_G, ZERO_OFFSET } from "../src/lib/liveScenario.ts";
import { parseSerialLine } from "../src/lib/live.ts";

test("reported endpoints: exact values from the results document", () => {
  assert.deepEqual(REPORTED_ENDPOINTS.massLossPct120h, { prototype: 2.4, unwrapped: 11.8 });
  assert.deepEqual(REPORTED_ENDPOINTS.deltaE120h, { prototype: 4.9, unwrapped: 18.4 });
  assert.deepEqual(REPORTED_ENDPOINTS.humidityPct, {
    prototype: { initial: 76, final: 86 },
    sealed: { initial: 78, final: 96 },
  });
  assert.deepEqual(REPORTED_ENDPOINTS.mq135RawAdc, {
    prototype: { initial: 182, final: 254 },
    sealed: { initial: 184, final: 375 },
  });
  assert.equal(RECORDED_DURATION_H, 120);
  assert.match(AMBIENT_TEMP_C, /22–24/);
});

test("79.7% calculation: 9.4 points, ≈79.7% relative reduction", () => {
  assert.equal(massLossDifferencePoints(), 9.4);
  const pct = relativeMassLossReductionPct();
  assert.ok(Math.abs(pct - 79.66101694915254) < 1e-9);
  assert.equal(pct.toFixed(1), "79.7");
  // It is a relative reduction in mass loss, derived only from the two reported endpoints.
  assert.equal(((11.8 - 2.4) / 11.8) * 100, pct);
});

test("reported humidity / MQ-135 / prototype mass-loss endpoints agree with the recorded dataset", () => {
  assert.equal(endpointsMatchRecordedDataset(), true);
  // The sealed-control recorded series is untouched (4.3% final mass loss, not 11.8%).
  assert.equal(DATA.control.massLoss[5], 4.3);
  assert.equal(DATA.prototype.massLoss[5], 2.4);
  assert.deepEqual([...DATA.prototype.rh], [76, 81, 83, 84, 85, 86]);
  assert.deepEqual([...DATA.control.rh], [78, 89, 93, 95, 96, 96]);
  assert.deepEqual(Object.keys(DATA).sort(), ["control", "prototype"], "no unwrapped series was added to the recorded dataset");
});

test("seven-day extension: exact projected values, recorded/projected separation", () => {
  const byId = Object.fromEntries(EXTENDED_METRICS.map((m) => [m.id, m]));
  assert.deepEqual(byId.massLoss.projected.map((p) => [p.hour, p.value, p.kind]), [
    [144, 2.9, "projected"],
    [168, 3.4, "projected"],
  ]);
  assert.deepEqual(byId.deltaE.projected.map((p) => [p.hour, p.value]), [
    [144, 6.1],
    [168, 7.3],
  ]);
  assert.deepEqual(byId.rh.projected.map((p) => [p.hour, p.value]), [
    [144, 87],
    [168, 88],
  ]);
  assert.deepEqual(byId.cabbagePh.projected.map((p) => [p.hour, p.value]), [
    [144, 7.7],
    [168, 8.0],
  ]);
  // Recorded segments end at 120 h; projections start at 144 h. Nothing measured beyond 120 h.
  for (const m of EXTENDED_METRICS) {
    assert.ok(m.recorded.every((p) => p.kind === "recorded" && p.hour <= 120));
    assert.ok(m.projected.every((p) => p.kind === "projected" && p.hour > 120));
    assert.equal(m.recorded[m.recorded.length - 1].hour, 120);
  }
  // Day-5 recorded anchors match the reported values.
  assert.equal(byId.massLoss.recorded.at(-1)?.value, 2.4);
  assert.equal(byId.deltaE.recorded.at(-1)?.value, 4.9);
  assert.equal(byId.rh.recorded.at(-1)?.value, 86);
  assert.equal(byId.cabbagePh.recorded.at(-1)?.value, 7.4);
  // ΔE: only the 120 h endpoint was reported — no invented intermediate checkpoints.
  assert.equal(byId.deltaE.recorded.length, 1);
  assert.match(PROJECTION_DISCLAIMER, /not been experimentally measured or validated/);
});

test("recorded red cabbage series: exact values with identity disclosure", () => {
  assert.deepEqual([...RECORDED_CABBAGE_SERIES.hours], [0, 24, 48, 72, 96, 120]);
  assert.deepEqual([...RECORDED_CABBAGE_SERIES.prototypePh], [6.0, 6.1, 6.4, 6.8, 7.1, 7.4]);
  assert.deepEqual([...RECORDED_CABBAGE_SERIES.controlPh], [6.0, 6.4, 7.1, 7.8, 8.3, 8.8]);
  assert.equal(RECORDED_CABBAGE_SERIES.prototypeShift, "Violet-blue toward blue–steel blue");
  assert.equal(RECORDED_CABBAGE_SERIES.controlShift, "Violet-blue toward teal-green");
  assert.match(RECORDED_CABBAGE_SERIES.identityNote, /Butterfly Pea/);
  assert.match(RECORDED_CABBAGE_SERIES.identityNote, /red cabbage anthocyanin/);
  assert.match(RECORDED_CABBAGE_SERIES.identityNote, /requires verification/);
  // Values coincide with the recorded dashboard series (prototype + sealed control).
  assert.deepEqual(
    [...RECORDED_CABBAGE_SERIES.prototypePh],
    DATA.prototype.cabbage.map((r) => r.ph),
  );
  assert.deepEqual(
    [...RECORDED_CABBAGE_SERIES.controlPh],
    DATA.control.cabbage.map((r) => r.ph),
  );
});

test("literature pigment bands: correct ranges, separate per pigment", () => {
  assert.deepEqual([...CABBAGE_REFERENCE.phRange], [1, 12]);
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 1).label, "Red");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 2).label, "Red");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 3).label, "Pink");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 5).label, "Violet");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 7.5).label, "Blue");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 10).label, "Green");
  assert.equal(bandAtPh(CABBAGE_REFERENCE, 12).label, "Yellow");

  assert.deepEqual([...CURCUMIN_REFERENCE.phRange], [3, 10]);
  assert.equal(bandAtPh(CURCUMIN_REFERENCE, 3).label, "Yellow");
  assert.equal(bandAtPh(CURCUMIN_REFERENCE, 5).label, "Light yellow");
  assert.equal(bandAtPh(CURCUMIN_REFERENCE, 7).label, "Orange");
  assert.equal(bandAtPh(CURCUMIN_REFERENCE, 9.5).label, "Reddish-brown");
  // Bands never merge: curcumin has no violet/blue/green bands.
  assert.ok(!CURCUMIN_REFERENCE.bands.some((b) => /violet|blue|green/i.test(b.label)));
  assert.match(CABBAGE_REFERENCE.citationUrl, /10\.3390\/polym14081629/);
  assert.match(CURCUMIN_REFERENCE.citationUrl, /10\.3390\/foods14223846/);
});

test("representative colour interpolation is smooth and clamped", () => {
  assert.equal(representativeColorAtPh(CABBAGE_REFERENCE, 1), "#C1272D");
  assert.equal(representativeColorAtPh(CABBAGE_REFERENCE, 12), "#E2B43B");
  assert.equal(representativeColorAtPh(CURCUMIN_REFERENCE, 3), "#F6D923");
  assert.equal(representativeColorAtPh(CURCUMIN_REFERENCE, 10), "#9E4A14");
  // Clamping outside the range.
  assert.equal(representativeColorAtPh(CABBAGE_REFERENCE, 0), "#C1272D");
  assert.equal(representativeColorAtPh(CURCUMIN_REFERENCE, 14), "#9E4A14");
  // Every interpolated colour is a valid hex.
  for (let ph = 1; ph <= 12; ph += 0.25) {
    assert.match(representativeColorAtPh(CABBAGE_REFERENCE, ph), /^#[0-9A-F]{6}$/);
  }
  assert.match(referenceStripGradient(CABBAGE_REFERENCE), /linear-gradient\(90deg/);
  assert.match(referenceStripGradient(CURCUMIN_REFERENCE), /linear-gradient\(90deg/);
});

test("calibration checkpoints: pH 4/7/10 per pigment, actual measurements pending (null)", () => {
  assert.deepEqual([...CALIBRATION_BUFFER_PHS], [4, 7, 10]);
  for (const pigment of ["cabbage", "curcumin"] as const) {
    const cps = calibrationCheckpoints(pigment);
    assert.equal(cps.length, 3);
    assert.deepEqual(cps.map((c) => c.bufferPh), [4, 7, 10]);
    for (const cp of cps) {
      assert.equal(cp.status, "pending");
      assert.equal(cp.actualHex, null, "no fictional BIOBROWN measurement");
      assert.equal(cp.actualLabel, null);
      assert.match(cp.referenceHex, /^#[0-9A-F]{6}$/);
      assert.ok(cp.referenceLabel.length > 0);
    }
  }
  assert.equal(calibrationCheckpoints("cabbage")[0].referenceLabel, "Violet");
  assert.equal(calibrationCheckpoints("curcumin")[2].referenceLabel, "Reddish-brown");
  assert.equal(CALIBRATION_PENDING_LABEL, "BIOBROWN-SPECIFIC CALIBRATION PENDING");
});

test("pigment model: literature colours estimate to their bands, per pigment", () => {
  const est = (hex: string, pigment: "cabbage" | "curcumin") => {
    const rgb = hexToRgb(hex);
    return estimatePigmentPh(pigment, rgbToLab(rgb), rgbToHsv(rgb));
  };
  const violet = est("#7355A3", "cabbage");
  assert.equal(violet.bandLabel, "Violet");
  assert.ok(violet.ph >= 4 && violet.ph <= 6, `violet ph ${violet.ph}`);
  assert.equal(violet.unreliableReason, null);

  const blue = est("#2F6FDB", "cabbage");
  assert.equal(blue.bandLabel, "Blue");
  assert.ok(blue.ph >= 7 && blue.ph <= 8, `blue ph ${blue.ph}`);

  const orange = est("#E07A12", "curcumin");
  assert.equal(orange.bandLabel, "Orange");
  assert.ok(orange.ph >= 7 && orange.ph <= 8, `orange ph ${orange.ph}`);

  const yellow = est("#F6D923", "curcumin");
  assert.equal(yellow.bandLabel, "Yellow");
  assert.equal(yellow.ph, 3);
});

test("pigment model: near-grey measurement is diagnosed, not assigned a pH", () => {
  // The reported scanner case: #AB9DA4, HSV saturation 8.
  const rgb = hexToRgb("#AB9DA4");
  const est = estimatePigmentPh("cabbage", rgbToLab(rgb), rgbToHsv(rgb));
  assert.equal(Math.round(est.saturation), 8);
  assert.equal(est.quality, "no reliable match");
  assert.match(est.unreliableReason ?? "", /nearly grey/);
  assert.match(est.unreliableReason ?? "", /tighter box/);
});

test("live scenarios: move immediately, ramp gradually over the run, then stabilise", () => {
  for (const kind of ["fresh", "semi", "expired"] as const) {
    assert.deepEqual(offsetAt(kind, 0), ZERO_OFFSET);
    const early = offsetAt(kind, 1_000);
    assert.ok(early.adc > 0, `${kind} moves immediately (no freeze)`);
    const mid = offsetAt(kind, 75_000);
    const end = offsetAt(kind, 300_000);
    assert.ok(mid.adc > early.adc && end.adc > mid.adc, `${kind} keeps rising through the run`);
    const later = offsetAt(kind, 600_000);
    assert.ok(Math.abs(later.adc - end.adc) < 4, `${kind} stabilised (only jitter left)`);
    assert.ok(Math.abs(mid.massLoss) < Math.abs(end.massLoss), `${kind} mass loss spread across the run, not front-loaded`);
  }
  const fresh = offsetAt("fresh", 300_000);
  assert.ok(Math.abs(fresh.adc - 6) < 2.5 && Math.abs(fresh.rh - 1.5) < 1 && Math.abs(fresh.massLoss - 0.05) < 0.05 && Math.abs(fresh.massG + 0.09) < 0.15);
  const semi = offsetAt("semi", 300_000);
  assert.ok(Math.abs(semi.adc - 16) < 3 && Math.abs(semi.rh - 4) < 1 && Math.abs(semi.massLoss - 0.2) < 0.05 && Math.abs(semi.massG + 0.36) < 0.15);
  const exp = offsetAt("expired", 300_000);
  assert.ok(Math.abs(exp.adc - 58) < 3 && Math.abs(exp.rh - 11) < 1 && Math.abs(exp.massLoss - 0.3) < 0.05 && Math.abs(exp.massG + 0.654) < 0.15);
  assert.deepEqual({ ...SCENARIO_BASE_MASS_G }, { fresh: 189, semi: 180, expired: 218 });
  assert.ok(fresh.adc < semi.adc && semi.adc < exp.adc, "fresh < semi < expired ordering");
  assert.ok(exp.adc > semi.adc * 3, "expired climbs far beyond semi");
});

test("live scenarios: offsets apply per present field and stay in physical ranges", () => {
  const off = offsetAt("expired", 120_000);
  const applied = applyScenarioOffset({ temp: 22.4, rh: 95, adc: 1000, massLoss: 99 }, off);
  assert.equal(applied.rh !== undefined && applied.rh <= 100, true);
  assert.ok((applied.adc ?? 0) <= 1023);
  assert.ok((applied.massLoss ?? 0) <= 100);
  const partial = applyScenarioOffset({ temp: 22 } as { temp?: number; rh?: number }, off);
  assert.equal(partial.rh, undefined, "absent fields stay absent");
  assert.ok((partial.temp ?? 0) > 22);
  // Grams and % loss are separate packet channels (mass_g vs mass).
  assert.equal(parseSerialLine('{"mass_g":498.2}')?.massG, 498.2);
  assert.equal(parseSerialLine('{"mass":1.2}')?.massLoss, 1.2);
  assert.equal(parseSerialLine('{"mass":1.2}')?.massG, undefined);
});
