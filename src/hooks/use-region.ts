import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { detectCountry } from "@/lib/emergency-numbers";
import { validResourceRegion } from "@/lib/resource-regions";

const KEY = "mrsanon:country";
const REGION_KEY = "mrsanon:resource-region";

/**
 * The visitor's country, used to route emergency numbers and local resources.
 * Prefers the country explicitly chosen on this device, then the country saved
 * on the signed-in profile, then a best-effort guess from the browser locale.
 */
export function useRegion() {
  const { profile } = useAuth();
  const [stored, setStored] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<string | null>(null);
  const [storedRegion, setStoredRegion] = useState("");

  useEffect(() => {
    const refresh = () => {
      try { setStored(localStorage.getItem(KEY)); } catch { /* ignore */ }
      try { setStoredRegion(sessionStorage.getItem(REGION_KEY) ?? ""); } catch { /* ignore */ }
    };
    refresh();
    setSuggested(detectCountry());
    window.addEventListener("mrsanon:country-changed", refresh);
    window.addEventListener("mrsanon:region-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("mrsanon:country-changed", refresh);
      window.removeEventListener("mrsanon:region-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const profileCountry = (profile as { country?: string | null } | null)?.country ?? null;

  const setCountry = useCallback((code: string) => {
    setStored(code);
    setStoredRegion("");
    try { sessionStorage.removeItem(REGION_KEY); } catch { /* ignore */ }
    try {
      localStorage.setItem(KEY, code);
      window.dispatchEvent(new Event("mrsanon:country-changed"));
    } catch {
      /* ignore */
    }
  }, []);

  const country = stored ?? profileCountry ?? suggested;
  const region = validResourceRegion(country ?? "", storedRegion);
  const setRegion = useCallback((value: string) => {
    const valid = validResourceRegion(country ?? "", value);
    setStoredRegion(valid);
    try {
      if (valid) sessionStorage.setItem(REGION_KEY, valid);
      else sessionStorage.removeItem(REGION_KEY);
      window.dispatchEvent(new Event("mrsanon:region-changed"));
    } catch { /* ignore */ }
  }, [country]);

  // True when the number came from a real choice (this device or the profile)
  // rather than from the browser-locale guess.
  const isChosen = Boolean(stored ?? profileCountry);

  return { country, setCountry, region, setRegion, isChosen };
}
