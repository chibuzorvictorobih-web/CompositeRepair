import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../model.js";

test("app renders, recalculates, resets, and exports the current case", async () => {
  const elements = new Map();
  const inputs = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, {
    value,
    get valueAsNumber() { return Number(this.value); },
  }]));
  const element = id => {
    if (!elements.has(id)) {
      elements.set(id, {
        events: new Map(),
        addEventListener(name, callback) { this.events.set(name, callback); },
      });
    }
    return elements.get(id);
  };
  element("inputs").elements = { namedItem: key => inputs[key] };
  let exported;
  globalThis.document = {
    getElementById: element,
    createElement: () => ({
      click() { exported = fetch(this.href).then(response => response.text()); },
    }),
  };
  try {
    await import("../app.js");
    assert.match(element("metrics").innerHTML, /15\.136 MPa/);
    assert.match(element("plots").innerHTML, /Axial force/);
    inputs.load.value = 30;
    element("inputs").events.get("input")();
    assert.equal(element("download").disabled, true);
    element("inputs").events.get("submit")({ preventDefault() {} });
    assert.match(element("metrics").innerHTML, /30\.272 MPa/);
    assert.match(element("screen").textContent, /Threshold exceeded/);
    element("download").events.get("click")();
    assert.match(await exported, /Tensile load,30,kN/);
    element("reset").events.get("click")();
    assert.equal(inputs.load.value, 15);
    assert.match(element("metrics").innerHTML, /15\.136 MPa/);
  } finally {
    delete globalThis.document;
  }
});
