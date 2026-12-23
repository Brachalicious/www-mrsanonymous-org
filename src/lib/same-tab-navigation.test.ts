import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runInNewContext } from "node:vm";
import { SAME_TAB_NAVIGATION_SCRIPT } from "./same-tab-navigation";

function clickLink(href: string, hidden = true) {
  let onClick: ((event: Event) => void) | undefined;
  const document = { addEventListener: (name: string, handler: (event: Event) => void) => {
    if (name === "click") onClick = handler;
  } };
  const window = new EventTarget();
  const routed: string[] = [];
  const replaced: string[] = [];
  const assigned: string[] = [];
  window.addEventListener("mrsanon:internal-navigation", (event) => {
    routed.push((event as CustomEvent<string>).detail);
    event.preventDefault();
  });
  runInNewContext(SAME_TAB_NAVIGATION_SCRIPT, {
    document, window, URL, CustomEvent, Math,
    localStorage: { getItem: () => hidden ? null : "0" },
    sessionStorage: { setItem: () => {} },
    location: { href: "https://mrsanonymous.org/", origin: "https://mrsanonymous.org",
      replace: (url: string) => replaced.push(url), assign: (url: string) => assigned.push(url) },
  });
  const event = new Event("click", { cancelable: true });
  const anchor = { hasAttribute: () => false, getAttribute: (name: string) => name === "href" ? href : null, target: "" };
  // The capture listener receives the clicked DOM element in the browser.
  Object.defineProperty(event, "target", { value: { closest: () => anchor } });
  Object.defineProperty(event, "button", { value: 0 });
  assert.ok(onClick);
  onClick(event);
  return { routed, replaced, assigned, prevented: event.defaultPrevented };
}

test("privacy-mode tabs use router navigation without unloading or adding history", () => {
  for (const href of ["/resources", "/tools", "/resources?country=IL&region=IL-TA#help"]) {
    assert.deepEqual(clickLink(href), { routed: [href], replaced: [], assigned: [], prevented: true });
  }
});

test("history-enabled internal links remain ordinary router links", () => {
  assert.deepEqual(clickLink("/resources", false), { routed: [], replaced: [], assigned: [], prevented: false });
});

test("outside links open the safety viewer through the router, without a reload that would relock", () => {
  for (const hidden of [true, false]) {
    const result = clickLink("https://example.org/help", hidden);
    assert.equal(result.routed.length, 1);
    assert.ok(result.routed[0]?.startsWith("/go?r="));
    assert.deepEqual(result.replaced, []);
    assert.deepEqual(result.assigned, []);
    assert.equal(result.prevented, true);
  }
});
