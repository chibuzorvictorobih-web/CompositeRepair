import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults, fields, solve, toCsv } from "../model.js";

function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}

test("boundary loads and force balance across the default overlap", () => {
  const { points } = solve(defaults);
  near(points[0].patches, 15000);
  near(points.at(-1).patches, 0);
  for (const point of points) near(point.parent + point.patches, 15000);
});

test("integrated bondline shear transfers the entire load", () => {
  const { points } = solve(defaults, 20000);
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    area += (a.shear + b.shear) / 2 * (b.x - a.x);
  }
  near(2 * defaults.width * area, 15000, 0.001);
});

test("equal adherend axial rigidities match the closed-form peak", () => {
  const input = { ...defaults, patchModulus: defaults.baseModulus };
  const result = solve(input);
  const beta = Math.sqrt(4 * 450 / (0.3 * 55000 * 3));
  const halfSpan = beta * input.length / 2;
  const expected = 15000 * beta / (4 * input.width * Math.tanh(halfSpan));
  near(result.peak, expected);
  near(result.points[0].shear, result.points.at(-1).shear);
  near(result.points[120].patches, 7500);
});

test("doubling load doubles stresses and utilization", () => {
  const original = solve(defaults);
  const doubled = solve({ ...defaults, load: 2 * defaults.load });
  near(doubled.peak, 2 * original.peak);
  for (const [index, check] of doubled.checks.entries()) {
    near(check.ratio, 2 * original.checks[index].ratio);
  }
});

test("sweeping toward a long and stiff bond stays finite", () => {
  const result = solve({ ...defaults, length: 1000, adhesiveModulus: 10,
    adhesiveThickness: 0.01, baseModulus: 0.1, patchModulus: 0.1 });
  assert.ok(result.points.every(p => Object.values(p).every(Number.isFinite)));
  assert.ok(result.peak > result.average);
});

test("input validation and CSV export", () => {
  for (const [key, , , , min, max] of fields) {
    assert.throws(() => solve({ ...defaults, [key]: min / 2 }), RangeError);
    assert.throws(() => solve({ ...defaults, [key]: max * 2 }), RangeError);
    assert.throws(() => solve({ ...defaults, [key]: NaN }), RangeError);
  }
  const csv = toCsv(defaults, solve(defaults));
  assert.match(csv, /Overlap position \(mm\),Parent load \(N\)/);
  assert.match(csv, /0,0,15000,/);
  assert.match(csv, /65,15000,0,/);
});
