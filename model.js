export const fields = [
  ["load", "Tensile load", "kN", 15, 0.01, 1000],
  ["width", "Bond width", "mm", 50, 1, 1000],
  ["length", "Overlap per side", "mm", 65, 1, 1000],
  ["baseThickness", "Parent thickness", "mm", 3, 0.1, 100],
  ["patchThickness", "Thickness per patch", "mm", 1.5, 0.1, 100],
  ["baseModulus", "Parent axial modulus", "GPa", 55, 0.1, 300],
  ["patchModulus", "Patch axial modulus", "GPa", 70, 0.1, 300],
  ["adhesiveThickness", "Bondline thickness", "mm", 0.3, 0.01, 10],
  ["adhesiveModulus", "Adhesive shear modulus", "GPa", 0.45, 0.001, 10],
  ["adhesiveLimit", "Adhesive shear threshold", "MPa", 18, 0.1, 200],
  ["baseLimit", "Parent tensile threshold", "MPa", 320, 0.1, 5000],
  ["patchLimit", "Patch tensile threshold", "MPa", 450, 0.1, 5000],
];
export const defaults = Object.fromEntries(fields.map(([key, , , value]) => [key, value]));

export function solve(input, intervals = 240) {
  for (const [key, label, unit, , min, max] of fields) {
    if (!Number.isFinite(input[key]) || input[key] < min || input[key] > max) {
      throw new RangeError(`${label} must be between ${min} and ${max} ${unit}.`);
    }
  }
  const { width, length, baseThickness, patchThickness, adhesiveThickness } = input;
  const load = input.load * 1000;
  const parentEA = input.baseModulus * 1000 * width * baseThickness;
  const patchesEA = 2 * input.patchModulus * 1000 * width * patchThickness;
  const beta = Math.sqrt(2 * width * input.adhesiveModulus * 1000 / adhesiveThickness
    * (1 / parentEA + 1 / patchesEA));
  const shared = load * patchesEA / (parentEA + patchesEA);
  const span = beta * length;
  // Exponential forms keep large beta*length from overflowing.
  const denominator = -Math.expm1(-2 * span);
  const sinhRatio = z => Math.exp(z - span) * -Math.expm1(-2 * z) / denominator;
  const coshRatio = z => Math.exp(z - span) * (1 + Math.exp(-2 * z)) / denominator;

  function at(x) {
    const left = beta * (length - x);
    const right = beta * x;
    const patches = shared + (load - shared) * sinhRatio(left) - shared * sinhRatio(right);
    const shear = beta * ((load - shared) * coshRatio(left) + shared * coshRatio(right)) / (2 * width);
    return { x, patches, parent: load - patches, shear };
  }

  const start = at(0);
  const end = at(length);
  const peak = Math.max(start.shear, end.shear);
  const checks = [
    { name: "Adhesive shear", stress: peak, threshold: input.adhesiveLimit },
    { name: "Parent tension", stress: load / (width * baseThickness), threshold: input.baseLimit },
    { name: "Patch tension", stress: load / (2 * width * patchThickness), threshold: input.patchLimit },
  ].map(check => ({ ...check, ratio: check.stress / check.threshold }));
  return { points: Array.from({ length: intervals + 1 }, (_, i) => at(length * i / intervals)),
    peak, peakPosition: start.shear >= end.shear ? "Butt line" : "Patch end",
    average: load / (2 * width * length), transferLength: 1 / beta, checks };
}

export function toCsv(input, result) {
  const rows = [
    ["Input", "Value", "Unit"],
    ...fields.map(([key, label, unit]) => [label, input[key], unit]),
    [],
    ["Check", "Peak stress (MPa)", "Threshold (MPa)", "Stress / threshold"],
    ...result.checks.map(check => [check.name, check.stress, check.threshold, check.ratio]),
    [],
    ["Overlap position (mm)", "Parent load (N)", "Combined patch load (N)", "Bondline shear (MPa)"],
    ...result.points.map(p => [p.x, p.parent, p.patches, p.shear].map(value => Number(value.toPrecision(10)))),
  ];
  return rows.map(row => row.join(",")).join("\r\n") + "\r\n";
}
