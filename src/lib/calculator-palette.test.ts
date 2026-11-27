import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const gate = readFileSync(new URL("../components/CalcGate.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const manifest = JSON.parse(
  readFileSync(new URL("../../public/manifest-calc.webmanifest", import.meta.url), "utf8"),
);

test("calculator disguise uses only the theme red / black / white tokens", () => {
  assert.ok(gate.includes("bg-calc-shell"), "calculator shell must use the calc black token");
  assert.ok(gate.includes("bg-calc-red"), "operator keys must use the calc red token");
  assert.ok(gate.includes("bg-calc-white"), "top-row keys must use the calc white token");
  // No off-theme greys or raw palette colours in the calculator.
  for (const banned of ["bg-neutral-", "bg-red-", "text-neutral-", "text-red-", "bg-black", "bg-white"]) {
    assert.ok(!gate.includes(banned), `calculator must not use ${banned}`);
  }
});

test("calculator theme tokens are defined from the site theme", () => {
  assert.ok(/--calc-red:\s*var\(--primary\)/.test(css), "calc red must come from the theme primary");
  assert.ok(/--calc-shell:\s*#000000/.test(css), "calc shell must be black");
  assert.ok(/--calc-white:\s*#FFFFFF/.test(css), "calc white must be white");
  assert.ok(css.includes("--color-calc-red:"), "calc tokens must be exposed as theme colors");
});

test("installed calculator launches on black, not grey", () => {
  assert.equal(manifest.theme_color, "#000000");
  assert.equal(manifest.background_color, "#000000");
});
