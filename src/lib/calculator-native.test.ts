import { test } from "node:test";
import { strict as assert } from "node:assert";
import { subscribeCalculatorNativeDeparture, type NativeDepartureApp } from "./calculator-native";

test("Android Home/pause and inactive app signals relock, but foreground signals never unlock or relock", async () => {
  let stateListener: ((state: { isActive: boolean }) => void) | undefined;
  let pauseListener: (() => void) | undefined;
  let locks = 0;
  let removed = 0;
  let ready!: () => void;
  const subscribed = new Promise<void>((resolve) => { ready = resolve; });
  const app = {
    addListener: async (event: string, listener: unknown) => {
      if (event === "appStateChange") stateListener = listener as typeof stateListener;
      else { pauseListener = listener as typeof pauseListener; ready(); }
      return { remove: async () => { removed++; } };
    },
  } as NativeDepartureApp;
  const stop = subscribeCalculatorNativeDeparture(() => { locks++; }, async () => app);
  await subscribed;
  await Promise.resolve();
  stateListener?.({ isActive: true });
  assert.equal(locks, 0);
  pauseListener?.();
  assert.equal(locks, 1);
  stateListener?.({ isActive: false });
  assert.equal(locks, 2);
  stateListener?.({ isActive: true });
  assert.equal(locks, 2);
  stop();
  pauseListener?.();
  assert.equal(locks, 2);
  assert.equal(removed, 2);
});

test("a browser or Android shell without the native plugin remains usable", async () => {
  let locks = 0;
  const stop = subscribeCalculatorNativeDeparture(() => { locks++; }, async () => null);
  await Promise.resolve();
  stop();
  assert.equal(locks, 0);
});