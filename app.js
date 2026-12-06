import { defaults, fields, solve, toCsv } from "./model.js";

const get = id => document.getElementById(id);
const form = get("inputs");
const download = get("download");
const format = (n, digits = 2) => n.toLocaleString("en", { maximumFractionDigits: digits });
const groups = [["Load & geometry", 0, 5], ["Elastic properties", 5, 9], ["Screening thresholds", 9, 12]];
get("fields").innerHTML = groups.map(([heading, start, end]) =>
  `<fieldset><legend>${heading}</legend><div class="field-grid">${fields.slice(start, end)
    .map(([key, label, unit, value, min, max]) => `
    <label><span>${label} <small>(${unit})</small></span>
      <input name="${key}" type="number" step="any" min="${min}" max="${max}" value="${value}" required>
    </label>`).join("")}</div></fieldset>`).join("");

function chart(title, points, series, max) {
  const x0 = 65, x1 = 535, y0 = 18, y1 = 151;
  const length = points[points.length - 1].x;
  const x = value => x0 + value / length * (x1 - x0);
  const y = value => y1 - value / max * (y1 - y0);
  const ticks = Array.from({ length: 5 }, (_, i) => i / 4);
  const grid = ticks.map(t => `<path d="M${x0} ${y(max * t)}H${x1}" stroke="#d4e1e4"/>
    <text x="${x0 - 7}" y="${y(max * t) + 4}" text-anchor="end">${format(max * t, 3)}</text>
    <text x="${x(length * t)}" y="170" text-anchor="middle">${format(length * t, 2)}</text>`).join("");
  const curves = series.map(({ color, value }) =>
    `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${points.map(p =>
      `${x(p.x).toFixed(2)},${y(value(p)).toFixed(2)}`).join(" ")}"/>`).join("");
  const legend = series.length > 1 ? `<div class="legend">${series.map(s =>
    `<span class="${s.style}">${s.name}</span>`).join("")}</div>` : "";
  return `<figure><figcaption>${title}</figcaption>${legend}
    <svg class="chart" viewBox="0 0 565 204" role="img" aria-label="${title} along the overlap. Numeric data available in the CSV.">
      <g font-size="14" fill="#49606b">${grid}<text x="300" y="194" text-anchor="middle">Distance from butt line (mm)</text></g>
      ${curves}
    </svg></figure>`;
}

let lastRun;
function calculate() {
  const input = Object.fromEntries(fields.map(([key]) => [key, form.elements.namedItem(key).valueAsNumber]));
  try {
    const result = solve(input);
    get("metrics").innerHTML = [
      ["Peak bond shear", `${format(result.peak, 3)} MPa`, result.peakPosition],
      ["Mean bond shear", `${format(result.average, 3)} MPa`, "Per bondline"],
      ["Transfer length", `${format(result.transferLength, 3)} mm`, "1 / β"],
    ].map(([label, value, caption]) => `<div class="metric">${label}<strong>${value}</strong>${caption}</div>`).join("");
    get("plots").innerHTML = chart("Axial force (kN)", result.points, [
      { color: "#233a4b", value: p => p.parent / 1000, style: "parent", name: "Parent" },
      { color: "#007f73", value: p => p.patches / 1000, style: "patch", name: "Patches combined" },
    ], input.load) + chart("Adhesive shear (MPa)", result.points, [
      { color: "#ad611c", value: p => p.shear },
    ], result.peak);
    get("checks").innerHTML = result.checks.map(check => `<tr><th scope="row">${check.name}</th>
      <td>${format(check.stress, 3)}</td><td>${format(check.threshold, 3)}</td>
      <td class="${check.ratio > 1 ? "exceeds" : ""}">${format(check.ratio, 3)}×</td></tr>`).join("");
    const exceeded = result.checks.filter(check => check.ratio > 1).map(check => check.name);
    get("screen").textContent = exceeded.length
      ? `Threshold exceeded for ${exceeded.join(", ").toLowerCase()}.` : "All modeled stresses are at or below the entered thresholds.";
    get("status").textContent = "";
    lastRun = { input, result };
    download.disabled = false;
  } catch (error) {
    download.disabled = true;
    get("status").textContent = error.message;
  }
}
form.addEventListener("submit", event => {
  event.preventDefault();
  calculate();
});
form.addEventListener("input", () => {
  get("status").textContent = "Inputs changed. Calculate to update the displayed results.";
  download.disabled = true;
});
get("reset").addEventListener("click", () => {
  for (const [key, value] of Object.entries(defaults)) form.elements.namedItem(key).value = value;
  calculate();
});
download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toCsv(lastRun.input, lastRun.result)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "CompositeRepair_results.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
calculate();
