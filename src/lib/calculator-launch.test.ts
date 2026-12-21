import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";
import { CALCULATOR_LAUNCH_SCRIPT } from "./calculator-launch";

function launch(search: string, ua = "Chrome", stored = false, broken = false) {
  const classes = new Set(["calc-boot"]);
  const root = { classList: { add: (s: string) => classes.add(s), remove: (s: string) => classes.delete(s) }, dataset: {} };
  const document = { documentElement: root, title: "MrsAnonymous", querySelectorAll: () => [] };
  const storage = { getItem: (key: string) => { if (broken) throw new Error(); return key === "calc_disguise_enabled" && stored ? "1" : null; }, setItem: () => {}, removeItem: () => {} };
  runInNewContext(CALCULATOR_LAUNCH_SCRIPT, { document, location: { search }, navigator: { userAgent: ua }, window: { matchMedia: () => ({ matches: false }) }, localStorage: storage, sessionStorage: storage, URLSearchParams });
  return { classes, document };
}
test("calculator URL, saved disguise and Android WebView protect the document immediately", () => {
  for (const args of [["?m=calc", "Chrome", false], ["", "Android; wv)", false], ["", "Chrome", true]] as const) {
    const state = launch(args[0], args[1], args[2]);
    assert.ok(state.classes.has("calc-locked"));
    assert.equal(state.document.title, "Calculator");
  }
});
test("storage failure stays covered and ordinary browser visits remain accessible", () => {
  assert.ok(launch("?m=calc", "Chrome", false, true).classes.has("calc-locked"));
  const ordinary = launch("");
  assert.equal(ordinary.classes.size, 0);
  assert.equal(ordinary.document.title, "MrsAnonymous");
});