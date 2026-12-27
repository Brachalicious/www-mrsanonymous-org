import { test } from "node:test";
import { strict as assert } from "node:assert";
import { watchCalculatorDeparture } from "./calculator-relock";

function setup(enabled = true, brokenStorage = false, focused = true, tagName = "BODY") {
  const window = new EventTarget();
  const classes = new Set<string>();
  const document = Object.assign(new EventTarget(), {
    visibilityState: "visible", title: "MrsAnonymous",
    hasFocus: () => focused, activeElement: { tagName },
    documentElement: { classList: { add: (name: string) => { classes.add(name); } }, dataset: {} as Record<string, string | undefined> },
  });
  let unlocked = true;
  let locks = 0;
  let black = false;
  const stop = watchCalculatorDeparture({
    window, document, isEnabled: () => enabled,
    clearUnlock: () => { if (brokenStorage) throw new Error("blocked"); unlocked = false; },
    coverTheme: () => { black = true; }, onLock: () => { locks++; },
  });
  return { window, document, classes, stop, state: () => ({ unlocked, locks, black }) };
}

test("screen hiding, page departure and sign-out immediately cover the app", () => {
  for (const event of ["visibilitychange", "pagehide", "calculator-sign-out"]) {
    const app = setup();
    app.document.visibilityState = "hidden";
    (event === "visibilitychange" ? app.document : app.window).dispatchEvent(new Event(event));
    assert.equal(app.document.title, "Calculator");
    assert.equal(app.document.documentElement.dataset["realTitle"], "MrsAnonymous");
    assert.ok(app.classes.has("calc-locked"));
    assert.deepEqual(app.state(), { unlocked: false, locks: 1, black: true });
    app.document.visibilityState = "visible";
    app.document.dispatchEvent(new Event("visibilitychange"));
    app.window.dispatchEvent(new Event("focus"));
    assert.equal(app.state().unlocked, false);
    app.stop();
  }
});
test("internal navigation and visible events do not relock; ordinary non-disguised visits stay open", () => {
  const app = setup();
  app.window.dispatchEvent(new Event("popstate"));
  app.window.dispatchEvent(new Event("blur"));
  app.window.dispatchEvent(new Event("mrsanon:internal-navigation"));
  app.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(app.state().locks, 0);
  const ordinary = setup(false);
  ordinary.window.dispatchEvent(new Event("calculator-sign-out"));
  assert.equal(ordinary.state().locks, 0);
  assert.equal(ordinary.document.title, "MrsAnonymous");
});
test("storage failure cannot prevent covering, and cleanup removes departure listeners", () => {
  const app = setup(true, true);
  app.window.dispatchEvent(new Event("pagehide"));
  assert.ok(app.classes.has("calc-locked"));
  assert.equal(app.state().locks, 1);
  app.stop();
  app.window.dispatchEvent(new Event("calculator-sign-out"));
  assert.equal(app.state().locks, 1);
});
test("switching away from a focused computer page relocks, but an internal frame does not", () => {
  const departed = setup(true, false, false);
  departed.window.dispatchEvent(new Event("blur"));
  assert.equal(departed.state().unlocked, false);
  assert.equal(departed.document.title, "Calculator");
  const frame = setup(true, false, false, "IFRAME");
  frame.window.dispatchEvent(new Event("blur"));
  assert.equal(frame.state().locks, 0);
});
