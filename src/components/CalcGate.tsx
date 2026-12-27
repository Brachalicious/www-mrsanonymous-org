import { useEffect, useState, useCallback } from "react";
import { clearExitLock } from "./QuickExit";
import { watchCalculatorDeparture } from "@/lib/calculator-relock";
import { subscribeCalculatorNativeDeparture } from "@/lib/calculator-native";

const LS_ENABLED = "calc_disguise_enabled";
const LS_PASSCODE = "calc_disguise_passcode";
const SS_UNLOCKED = "calc_disguise_unlocked";

// Public helpers so other screens (e.g. /download) can toggle the gate.
export function isDisguiseEnabled() {
  if (typeof window === "undefined") return false;
  try {
    return document.documentElement.dataset.calcLaunch === "1" || window.localStorage.getItem(LS_ENABLED) === "1";
  } catch { return true; }
}
export function setDisguiseEnabled(on: boolean) {
  if (typeof window === "undefined") return;
  if (on) {
    window.localStorage.setItem(LS_ENABLED, "1");
  } else {
    delete document.documentElement.dataset.calcLaunch;
    window.localStorage.removeItem(LS_ENABLED);
    window.localStorage.removeItem(LS_PASSCODE);
    window.sessionStorage.removeItem(SS_UNLOCKED);
  }
  window.dispatchEvent(new Event("calc-disguise-changed"));
}

/** True when the calculator disguise is currently covering the app. */
export function isDisguiseLocked() {
  if (typeof window === "undefined") return false;
  if (!isDisguiseEnabled()) return false;
  try { return window.sessionStorage.getItem(SS_UNLOCKED) !== "1"; } catch { return true; }
}


type Mode = "locked" | "setup";

export function CalcGate() {
  const [hydrated, setHydrated] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [mode, setMode] = useState<Mode>("locked");
  const [sequence, setSequence] = useState<string>("");
  const [display, setDisplay] = useState<string>("0");
  const [shake, setShake] = useState(false);

  const refresh = useCallback(() => {
    const on = isDisguiseEnabled();
    setEnabled(on);
    try {
      setUnlocked(window.sessionStorage.getItem(SS_UNLOCKED) === "1");
      setMode(on && !window.localStorage.getItem(LS_PASSCODE) ? "setup" : "locked");
    } catch { setUnlocked(false); setMode("locked"); }
    setSequence("");
    setDisplay("0");
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("m") === "calc") {
      try { window.localStorage.setItem(LS_ENABLED, "1");
      // An installed Calculator launch always starts covered, even in a reused session.
      window.sessionStorage.removeItem(SS_UNLOCKED);
      } catch { /* The document-head guard stays covered if storage is blocked. */ }
    }
    setHydrated(true);
    refresh();
    const handler = () => refresh();
    window.addEventListener("calc-disguise-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("calc-disguise-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, [refresh]);

  useEffect(() => watchCalculatorDeparture({
    window,
    document,
    isEnabled: isDisguiseEnabled,
    subscribeNativeDeparture: subscribeCalculatorNativeDeparture,
    clearUnlock: () => window.sessionStorage.removeItem(SS_UNLOCKED),
    coverTheme: () => {
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        const current = meta.getAttribute("content");
        if (current && current.toLowerCase() !== "#000000" && !meta.dataset.origContent) {
          meta.dataset.origContent = current;
        }
        meta.setAttribute("content", "#000000");
      });
    },
    onLock: () => {
      setEnabled(true);
      setUnlocked(false);
      setSequence("");
      setDisplay("0");
      setShake(false);
    },
  }), []);

  const covering = !hydrated || (enabled && !unlocked);

  // While covered, the page must reveal nothing: no site title in the tab or
  // recent-apps list, and no site content behind the calculator.
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const restoreThemeColor = () => {
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
        const orig = m.dataset.origContent;
        if (orig) {
          m.setAttribute("content", orig);
          delete m.dataset.origContent;
        }
      });
    };
    if (!(enabled && !unlocked)) {
      root.classList.remove("calc-locked");
      restoreThemeColor();
      const original = root.dataset.realTitle;
      if (original) {
        document.title = original;
        delete root.dataset.realTitle;
      }
      return;
    }
    root.classList.add("calc-locked");
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      const current = m.getAttribute("content");
      if (current && current.toLowerCase() !== "#000000" && !m.dataset.origContent) {
        m.dataset.origContent = current;
      }
      m.setAttribute("content", "#000000");
    });
    const keepTitle = () => {
      if (document.title !== "Calculator") {
        root.dataset.realTitle = document.title;
        document.title = "Calculator";
      }
    };
    keepTitle();
    const observer = new MutationObserver(keepTitle);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [hydrated, enabled, unlocked]);

  if (!covering || !hydrated) return null;

  function press(key: string) {
    if (key === "AC") {
      setSequence("");
      setDisplay("0");
      return;
    }
    if (key === "=") {
      if (!sequence) return;
      const stored = window.localStorage.getItem(LS_PASSCODE);
      if (mode === "setup" || !stored) {
        window.localStorage.setItem(LS_PASSCODE, sequence);
        window.sessionStorage.setItem(SS_UNLOCKED, "1");
        clearExitLock();
        window.dispatchEvent(new Event("calc-disguise-changed"));
        setUnlocked(true);
        return;
      }
      if (sequence === stored) {
        window.sessionStorage.setItem(SS_UNLOCKED, "1");
        clearExitLock();
        window.dispatchEvent(new Event("calc-disguise-changed"));
        setUnlocked(true);
        return;
      }
      // Wrong: compute a normal-looking result so it feels like a real calculator.
      try {
        // eslint-disable-next-line no-new-func
        const val = Function(`"use strict"; return (${sequence.replace(/×/g, "*").replace(/÷/g, "/")})`)();
        setDisplay(String(val));
      } catch {
        setDisplay("Error");
      }
      setSequence("");
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    const next = sequence + key;
    setSequence(next);
    setDisplay(next);
  }

  const keys: { label: string; cls: string }[] = [
    { label: "AC", cls: "bg-calc-shell text-calc-white border border-calc-line" },
    { label: "(", cls: "bg-calc-shell text-calc-white border border-calc-line" },
    { label: ")", cls: "bg-calc-shell text-calc-white border border-calc-line" },
    { label: "÷", cls: "bg-calc-red text-calc-white" },
    { label: "7", cls: "bg-calc-white text-calc-ink" },
    { label: "8", cls: "bg-calc-white text-calc-ink" },
    { label: "9", cls: "bg-calc-white text-calc-ink" },
    { label: "×", cls: "bg-calc-red text-calc-white" },
    { label: "4", cls: "bg-calc-white text-calc-ink" },
    { label: "5", cls: "bg-calc-white text-calc-ink" },
    { label: "6", cls: "bg-calc-white text-calc-ink" },
    { label: "-", cls: "bg-calc-red text-calc-white" },
    { label: "1", cls: "bg-calc-white text-calc-ink" },
    { label: "2", cls: "bg-calc-white text-calc-ink" },
    { label: "3", cls: "bg-calc-white text-calc-ink" },
    { label: "+", cls: "bg-calc-red text-calc-white" },
    { label: "0", cls: "bg-calc-white text-calc-ink col-span-2" },
    { label: ".", cls: "bg-calc-white text-calc-ink" },
    { label: "=", cls: "bg-calc-red text-calc-white" },
  ];

  return (
    <div className="calc-gate fixed inset-0 z-[9999] flex flex-col bg-calc-shell text-calc-white">
      <div className="flex items-center justify-between px-5 pt-6 text-xs text-calc-white/80">
        <span>Calculator</span>
        {mode === "setup" ? (
          <span className="text-calc-red">Set passcode → press =</span>
        ) : (
          <span>&nbsp;</span>
        )}
      </div>

      <div
        className={`flex-1 px-6 pb-4 pt-8 text-right font-mono text-6xl leading-none tracking-tight ${
          shake ? "animate-pulse" : ""
        }`}
        style={{ overflowWrap: "anywhere" }}
        onDoubleClick={() => {
          // Hidden escape hatch: double-tap the display to turn disguise off.
          if (confirm("Turn off Calculator disguise?")) setDisguiseEnabled(false);
        }}
        title="Double-tap to disable disguise"
      >
        {display || "0"}
      </div>

      <div className="grid grid-cols-4 gap-2 p-3 pb-6">
        {keys.map((k) => (
          <button
            key={k.label}
            onClick={() => press(k.label)}
            className={`${k.cls} h-16 rounded-full text-2xl font-semibold shadow active:scale-95 transition`}
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
