interface DepartureTarget {
  window: EventTarget;
  document: EventTarget & {
    visibilityState: string;
    hasFocus?(): boolean;
    activeElement?: { tagName: string } | null;
    title: string;
    documentElement: { classList: { add(name: string): void }; dataset: Record<string, string | undefined> };
  };
  isEnabled(): boolean;
  clearUnlock(): void;
  coverTheme(): void;
  onLock(): void;
  subscribeNativeDeparture?(lock: () => void): () => void;
}

/** Cover synchronously, before React renders or the browser suspends the page. */
export function watchCalculatorDeparture(target: DepartureTarget) {
  const lock = () => {
    if (!target.isEnabled()) return;
    const root = target.document.documentElement;
    root.classList.add("calc-locked");
    if (target.document.title !== "Calculator") root.dataset["realTitle"] = target.document.title;
    target.document.title = "Calculator";
    target.coverTheme();
    try { target.clearUnlock(); } catch { /* Cover even if device storage is unavailable. */ }
    target.onLock();
  };
  const visibility = () => {
    if (target.document.visibilityState !== "visible") lock();
  };
  const blur = () => {
    // A frame inside the safety viewer can take focus without leaving the app.
    if (target.document.activeElement?.tagName === "IFRAME") return;
    if (target.document.hasFocus?.() === false) lock();
  };
  const stopNative = target.subscribeNativeDeparture?.(lock);
  target.document.addEventListener("visibilitychange", visibility);
  target.window.addEventListener("blur", blur);
  target.window.addEventListener("calculator-sign-out", lock);
  target.window.addEventListener("pagehide", lock);
  return () => {
    target.document.removeEventListener("visibilitychange", visibility);
    target.window.removeEventListener("blur", blur);
    target.window.removeEventListener("calculator-sign-out", lock);
    target.window.removeEventListener("pagehide", lock);
    stopNative?.();
  };
}