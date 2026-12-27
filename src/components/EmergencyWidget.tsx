import { useEffect, useRef, useState } from "react";
import { ArrowRight, Phone, X, MapPin, MessageSquare, Settings, Home, Plus, Trash2 } from "lucide-react";
import {
  loadAddresses,
  saveAddresses,
  loadDefaultAddressId,
  saveDefaultAddressId,
  newAddressId,
  type SavedAddress,
} from "@/lib/saved-addresses";
import { useLanguage } from "@/contexts/LanguageContext";
import { LANGUAGES, translateToEnglish, type LangCode } from "@/lib/translations";
import { getEmergency, COUNTRY_OPTIONS, countryName } from "@/lib/emergency-numbers";
import { getTest911Number, resolveSmsNumber } from "@/lib/test-911";
import { useRegion } from "@/hooks/use-region";
import helpSignalButton from "@/assets/help-signal-button.png.asset.json";
import { SafeExternalButton } from "@/components/SafeExternalButton";
import { useAuth } from "@/contexts/AuthContext";
import { listJournalEntries } from "@/lib/journal.functions";
import { buildReportText } from "@/lib/incident-report";
import {
  canApplyEmergencyAddress,
  shouldKeepEmergencyAddress,
  shouldRegeocode,
  type Fix,
} from "@/lib/emergency-location";

const STORY_KEY = "mrsanon:panic-story";

const REPORT_LABELS: Record<string, string> = {
  realName: "Real name",
  incidentType: "Type of incident",
  day: "Day",
  date: "Date",
  time: "Time",
  location: "Location",
  involved: "Person(s) involved",
  happened: "What happened",
  injuries: "Injuries / physical effects",
  feel: "Emotional impact",
  witnesses: "Witnesses",
  evidence: "Evidence saved",
  reported: "Reported to",
  chatLog: "Saved conversations",
};


const MSG_KEY = "mrsanon:panic-message";
const MSG_LANG_KEY = "mrsanon:panic-msg-lang";
const DEFAULT_MSG =
  "Emergency. I need help. Please send police to my location.";

// Text-to-emergency lines that are NOT a general public service: the wording
// people see must say who they are for and what to do instead.
const SMS_NOTES: Record<string, { en: string; he?: string }> = {
  "israel-accessibility": {
    en: "The 052-2020100 text line is Israel Police's emergency desk for people who are deaf, hard of hearing, or cannot speak on the phone. If you can call, call 100 — it is faster.",
    he: "קו הסלולרי 052-2020100 של משטרת ישראל הוא מוקד חירום לאנשים עם מוגבלות בשמיעה או בדיבור. אם אפשר להתקשר — עדיף להתקשר 100.",
  },
  "uk-registration": {
    en: "Texting 999 only works if your phone was registered in advance: text REGISTER to 999, then reply YES. It is for people who are deaf, hard of hearing or cannot speak. Do the registering now, not during an emergency — if you can call, call 999.",
  },
  "ca-registration": {
    en: "Texting 911 in Canada (Text with 9-1-1) is for people who are deaf, hard of hearing or cannot speak, your phone must be registered with your carrier first, and it is not offered everywhere. If you can call, call 911.",
  },
  "au-tty": {
    en: "Australia has no text-message emergency number. 106 only works on a TTY/textphone for people who are deaf or have a hearing or speech impairment. A normal text message will not reach 000 — call 000, or 112 from a mobile.",
  },
  "nz-registration": {
    en: "Texting 111 in New Zealand only works if you are deaf, hard of hearing or cannot speak and you registered your phone with NZ Police in advance. Texts from phones that are not registered do not go through. If you can call, call 111.",
  },
  "fr-accessibility": {
    en: "The 114 text line is France's emergency service for people who are deaf, hard of hearing, or cannot speak — including when someone is in the room and you cannot talk. It is not for people who can call: if you can, call 17 or 112.",
  },
};

function smsNote(key: string | undefined, lang: LangCode): string | null {
  if (!key) return null;
  const note = SMS_NOTES[key];
  if (!note) return null;
  return lang === "he" && note.he ? note.he : note.en;
}

type Loc = {
  lat: number;
  lon: number;
  accuracy: number;
  address?: string;
  // The exact fix the address was looked up for — an address is only ever
  // shown or sent together with the coordinates that produced it.
  addressLat?: number;
  addressLon?: number;
  addressAccuracy?: number;
  country?: string;
  at: number;
};

// Only trust a reverse-geocoded street address when the GPS fix is tight.
const ADDRESS_ACCURACY_LIMIT_M = 75;
const GOOD_ACCURACY_M = 25;

export function EmergencyWidget() {
  const { t, lang: uiLang, hebrewAllowed, setDetectedCountry } = useLanguage();
  const { country: region, setCountry, isChosen } = useRegion();
  const emergency = getEmergency(uiLang, region);
  // Legacy translation keys mention 911; substitute the actual destination
  // everywhere, including custom-message controls and their placeholders.
  const emergencyText = (key: string) =>
    t(key).replaceAll("911", emergency.sms ?? emergency.police);
  const [open, setOpen] = useState(false);
  const [loc, setLoc] = useState<Loc | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [unit, setUnit] = useState("");
  const [editMsg, setEditMsg] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MSG);
  const [msgLang, setMsgLang] = useState<LangCode>("en");
  const [preparing, setPreparing] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [revealAddrs, setRevealAddrs] = useState(false);
  const [selectedAddrId, setSelectedAddrId] = useState<string | null>(null);
  const [editAddrs, setEditAddrs] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newAddr, setNewAddr] = useState("");
  const { user } = useAuth();
  const [story, setStory] = useState("");
  const [attachReport, setAttachReport] = useState(false);
  const [storyStatus, setStoryStatus] = useState("");
  const is988 = emergency.crisis === "988";
  // 988 works in the US and Canada, but the National Domestic Violence
  // Hotline (1-800-799-7233, text START to 88788) is a US-only service.
  const isUS = emergency.country === "US";

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORY_KEY);
      if (s) setStory(s);
    } catch {}
  }, []);

  function saveStory(next: string) {
    setStory(next);
    try {
      localStorage.setItem(STORY_KEY, next);
    } catch {}
  }


  useEffect(() => {
    const list = loadAddresses();
    setAddresses(list);
    const def = loadDefaultAddressId();
    setSelectedAddrId(def && list.some((a) => a.id === def) ? def : (list[0]?.id ?? null));
  }, []);

  const selectedAddress = addresses.find((a) => a.id === selectedAddrId) ?? null;

  function persist(list: SavedAddress[], defId: string | null) {
    setAddresses(list);
    saveAddresses(list);
    setSelectedAddrId(defId);
    saveDefaultAddressId(defId);
  }

  function addAddress() {
    const address = newAddr.trim();
    if (!address) return;
    const entry: SavedAddress = {
      id: newAddressId(),
      label: newLabel.trim() || "Address",
      address,
    };
    const list = [...addresses, entry];
    persist(list, selectedAddrId ?? entry.id);
    setNewLabel("");
    setNewAddr("");
  }

  function removeAddress(id: string) {
    const list = addresses.filter((a) => a.id !== id);
    const nextId = selectedAddrId === id ? (list[0]?.id ?? null) : selectedAddrId;
    persist(list, nextId);
  }

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("mrsanon:open-emergency", onOpen);
    return () => window.removeEventListener("mrsanon:open-emergency", onOpen);
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(MSG_KEY);
      if (stored) setMessage(stored);
      const storedLang = localStorage.getItem(MSG_LANG_KEY) as LangCode | null;
      if (storedLang && LANGUAGES.some((l) => l.code === storedLang)) {
        setMsgLang(storedLang);
      } else if (LANGUAGES.some((l) => l.code === uiLang)) {
        setMsgLang(uiLang);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function saveMessage(next: string) {
    setMessage(next);
    try {
      localStorage.setItem(MSG_KEY, next);
    } catch {}
  }

  function saveMsgLang(next: LangCode) {
    setMsgLang(next);
    try {
      localStorage.setItem(MSG_LANG_KEY, next);
    } catch {}
  }

  // Increments every time a new lookup starts; a late response from an older
  // lookup is discarded so a rough fix can never overwrite a precise address.
  const geoSeq = useRef(0);
  // The GPS reading the address currently on screen was looked up for.
  const addressFixRef = useRef<Fix | null>(null);
  const addressLanguage = hebrewAllowed ? "he" : "en";

  useEffect(() => {
    setDetectedCountry(loc?.country ?? null);
  }, [loc?.country, setDetectedCountry]);

  useEffect(() => {
    if (!loc) return;
    const seq = ++geoSeq.current;
    void reverseGeocode(loc.lat, loc.lon, loc.accuracy, seq);
    // Re-look-up the same fix only when the permitted address language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addressLanguage]);

  async function reverseGeocode(lat: number, lon: number, accuracy: number, seq: number): Promise<boolean> {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=${addressLanguage}`,
        { headers: { Accept: "application/json" } },
      );
      if (!res.ok) return false;
      const data = await res.json();
      const a = data?.address ?? {};
      const street = [a.house_number, a.road].filter(Boolean).join(" ");
      const city = a.city || a.town || a.village || a.suburb || a.hamlet || "";
      const line2 = [city, [a.state, a.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      const text = street && line2 ? `${street}, ${line2}` : data?.display_name;
      if (!text) return false;
      const fix: Fix = { lat, lon, accuracy };
      let applied = false;
      setLoc((prev) => {
        if (!prev || !canApplyEmergencyAddress(prev, fix, seq, geoSeq.current)) return prev;
        applied = true;
        addressFixRef.current = fix;
        return { ...prev, country: typeof a.country_code === "string" ? a.country_code.toUpperCase() : undefined, address: text, addressLat: lat, addressLon: lon, addressAccuracy: accuracy };
      });
      return applied;
    } catch {
      return false;
    }
  }

  async function getLocation() {
    if (!("geolocation" in navigator)) {
      setLocError("Location not supported on this device.");
      return;
    }
    setLocLoading(true);
    setLocError(null);
    // Clear any previous spot so an old address can never be sent for a new one.
    setLoc(null);
    addressFixRef.current = null;
    geoSeq.current += 1;

    let best: GeolocationPosition | null = null;
    let geocodedAcc = Infinity;
    let geocodedKey = "";
    let settled = false;

    const lookup = (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const next: Fix = { lat: latitude, lon: longitude, accuracy };
      const key = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
      if (key === geocodedKey) return;
      // Look up again only when there is no usable address, the reader moved to
      // a different place, or GPS got meaningfully tighter than the fix used.
      const addressStillValid = shouldKeepEmergencyAddress(addressFixRef.current, next);
      if (addressStillValid && !shouldRegeocode(geocodedAcc, next)) return;
      geocodedAcc = accuracy;
      geocodedKey = key;
      const seq = ++geoSeq.current;
      void reverseGeocode(latitude, longitude, accuracy, seq).then((ok) => {
        // Allow a later, better fix to retry if this lookup failed.
        if (!ok && seq === geoSeq.current) {
          geocodedAcc = Infinity;
          geocodedKey = "";
        }
      });
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      setLocLoading(false);
      if (!best) setLocError("Could not get GPS. Your saved address will be used.");
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (best && pos.coords.accuracy >= best.coords.accuracy) return;
        best = pos;
        const { latitude, longitude, accuracy } = pos.coords;
        setLoc((prev) => {
          // Keep the address while the reader is still inside the radius of the
          // fix it was looked up for; ordinary GPS jitter must not wipe it.
          const previousFix: Fix | null =
            prev?.address != null && prev.addressLat != null && prev.addressLon != null
              ? {
                  lat: prev.addressLat,
                  lon: prev.addressLon,
                  accuracy: prev.addressAccuracy ?? ADDRESS_ACCURACY_LIMIT_M,
                }
              : null;
          const keep = shouldKeepEmergencyAddress(previousFix, {
            lat: latitude,
            lon: longitude,
            accuracy,
          });
          if (!keep) addressFixRef.current = null;
          return {
            country: keep ? prev?.country : undefined,
            address: keep ? prev?.address : undefined,
            addressLat: keep ? prev?.addressLat : undefined,
            addressLon: keep ? prev?.addressLon : undefined,
            addressAccuracy: keep ? prev?.addressAccuracy : undefined,
            lat: latitude,
            lon: longitude,
            accuracy,
            at: Date.now(),
          };
        });
        setLocLoading(false);
        lookup(pos);
        if (accuracy <= GOOD_ACCURACY_M) finish();
      },
      (err) => {
        if (best) return;
        settled = true;
        navigator.geolocation.clearWatch(watchId);
        clearTimeout(timer);
        setLocError((err.message || "Could not get location.") + " Your saved address will be used.");
        setLocLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 },
    );

    const timer = setTimeout(finish, 20000);
  }

  // Start locating the moment the emergency panel opens.
  useEffect(() => {
    if (open && !loc && !locLoading) void getLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function buildSmsBody(englishMessage: string, original?: string) {
    const parts: string[] = ["EMERGENCY — SEND POLICE IMMEDIATELY", ""];
    const unitText = unit.trim() ? `Apt/Unit: ${unit.trim()}` : "";
    // Plain-text address first: many dispatch terminals cannot open links.
    parts.push("LOCATION / ADDRESS:");
    if (loc?.address) {
      parts.push(loc.address);
      if (unitText) parts.push(unitText);
      // Warn based on the accuracy of the fix that produced the address.
      const addrAcc = loc.addressAccuracy ?? loc.accuracy;
      if (addrAcc > ADDRESS_ACCURACY_LIMIT_M)
        parts.push(`(approximate — GPS accurate to ~${Math.round(addrAcc)}m)`);
    }
    if (selectedAddress) {
      parts.push(
        `${loc?.address ? "Saved address" : "Saved address" + (loc ? "" : " (GPS unavailable)")} — ${selectedAddress.label}: ${selectedAddress.address}`,
      );
      if (unitText && !loc?.address) parts.push(unitText);
    }
    if (!loc?.address && !selectedAddress) {
      parts.push(loc ? "Street address not found — see GPS below." : "GPS unavailable. No saved address.");
      if (unitText) parts.push(unitText);
    }
    if (loc) {
      parts.push("", "COORDINATES (BACKUP):");
      parts.push(
        `GPS: ${loc.lat.toFixed(6)}, ${loc.lon.toFixed(6)} (±${Math.round(loc.accuracy)}m)`,
      );
      parts.push(`Map: https://maps.google.com/?q=${loc.lat},${loc.lon}`);
      const ageMin = Math.round((Date.now() - loc.at) / 60000);
      if (ageMin >= 1) parts.push(`Location taken ${ageMin} min ago.`);
    }
    parts.push("", englishMessage.trim() || DEFAULT_MSG);
    if (original && original.trim() && original.trim() !== englishMessage.trim()) {
      const langLabel = LANGUAGES.find((l) => l.code === msgLang)?.label ?? msgLang;
      parts.push(`[Original (${langLabel}): ${original.trim()}]`);
    }
    return parts.join("\n");
  }


  // Fallback (English) href so the link is valid even before translation runs.
  const smsNumber = resolveSmsNumber(emergency.sms ?? emergency.police);
  const testMode = getTest911Number() !== null;
  const fallbackHref = `sms:${smsNumber}?&body=${encodeURIComponent(buildSmsBody(message))}`;

  async function handleTextClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (msgLang === "en") return; // fallbackHref already correct
    e.preventDefault();
    setPreparing(true);
    try {
      const original = message.trim() || DEFAULT_MSG;
      const english = await translateToEnglish(original, msgLang);
      const body = buildSmsBody(english, original);
      window.location.href = `sms:${smsNumber}?&body=${encodeURIComponent(body)}`;
    } finally {
      setPreparing(false);
    }
  }

  async function latestReportText() {
    try {
      const entries = await listJournalEntries();
      const e = entries?.[0];
      if (!e) return null;
      const fields = Object.fromEntries(Object.entries(e.fields ?? {}).filter((pair): pair is [string, string] => typeof pair[1] === "string"));
      const attachments = Array.isArray(e.attachments) ? e.attachments.flatMap((attachment) => {
        if (!attachment || typeof attachment !== "object" || Array.isArray(attachment) || typeof attachment["name"] !== "string") return [];
        return [{ name: attachment["name"], ...(typeof attachment["type"] === "string" ? { type: attachment["type"] } : {}), ...(typeof attachment["size"] === "number" ? { size: attachment["size"] } : {}) }];
      }) : [];
      const fieldDefs = Object.keys(fields).map((k) => ({
        key: k,
        label: REPORT_LABELS[k] ?? k,
      }));
      return buildReportText({
        fields,
        fieldDefs,
        createdAt: e.created_at,
        attachments,
        hasAudio: Boolean(e.audio_path),
        includeEmptyFields: false,
      });
    } catch {
      return null;
    }
  }

  async function sendStory(number: string) {
    setStoryStatus("");
    const written = story.trim();
    if (!written && !attachReport) {
      setStoryStatus("Write a few words, or attach your incident report.");
      return;
    }
    setPreparing(true);
    try {
      let text = written;
      if (text && msgLang !== "en") {
        try {
          text = await translateToEnglish(text, msgLang);
        } catch {}
      }
      const parts: string[] = [];
      if (text) parts.push(text);
      if (attachReport) {
        if (!user) {
          setStoryStatus("Sign in to attach your incident report.");
        } else {
          const report = await latestReportText();
          if (report) parts.push("--- INCIDENT REPORT ---", report);
          else setStoryStatus("No saved incident report was found to attach.");
        }
      }
      const body = buildSmsBody(parts.join("\n\n"), written || undefined);
      const trimmed = body.length > 1400 ? `${body.slice(0, 1397)}...` : body;
      window.location.href = `sms:${number}?&body=${encodeURIComponent(trimmed)}`;
    } finally {
      setPreparing(false);
    }
  }


  const msgLangDir = LANGUAGES.find((l) => l.code === msgLang)?.dir ?? "ltr";

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] flex h-[var(--emergency-dock-height)] items-start justify-end border-t border-ink-300 bg-paper px-3 pt-3 sm:px-5 sm:pt-4">
      {open && (
        <div
          data-testid="emergency-options-panel"
          className="note-card fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain p-4 sm:right-5 sm:bottom-[calc(9rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg text-ink-900">{t("emg.title")}</h3>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close emergency widget"
              className="rounded p-1 text-ink-500 hover:bg-ink-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-ink-500">
            {t("emg.disclaimer")}
          </p>

          <div className="mt-2 rounded-lg border border-ink-300/60 bg-cream-100 p-2">
            <label
              htmlFor="emergency-country-select"
              className="text-[10px] font-bold uppercase tracking-widest text-ink-700"
            >
              My country
            </label>
            <select
              id="emergency-country-select"
              data-testid="emergency-country-select"
              value={region ?? ""}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-1 w-full rounded-md border border-ink-300 bg-white p-1 text-[11px] text-ink-900 focus:border-rose-500 focus:outline-none"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10px] leading-snug text-ink-500">
              {isChosen
                ? "The numbers below are for this country."
                : `We guessed ${countryName(region)} from your device. Change it if you are somewhere else.`}
            </p>
          </div>

          <a
            href={`tel:${emergency.police}`}
            className="btn-rose mt-2 w-full py-1.5 text-xs"
          >
            <Phone className="h-3.5 w-3.5" /> Call {emergency.policeLabel}
          </a>
          <div className="mt-3 flex flex-col gap-2">
            {is988 ? (
              <>
              <div className="rounded-lg border border-rose-300 bg-rose-50 p-2">
                <a
                  href="tel:988"
                  data-testid="emergency-call-crisis"
                  className="btn-rose w-full py-2 text-[11px] leading-tight"
                >
                  <Phone className="h-3.5 w-3.5" /> 988 Suicide &amp; Crisis Lifeline — Call 24/7
                </a>
                <a
                  href={`sms:988?&body=${encodeURIComponent("I need someone to talk to.")}`}
                  data-testid="emergency-text-988"
                  className="btn-ghost mt-1.5 w-full py-2 text-[11px]"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Text 988 — free, 24/7
                </a>
                <div className="mt-1.5">
                  <SafeExternalButton
                    url="https://988lifeline.org/chat/"
                    label="988 Lifeline chat"
                    className="btn-ghost w-full py-2 text-[11px]"
                  >
                    Chat with 988 online
                  </SafeExternalButton>
                </div>
              </div>
              {isUS && (
              <div
                className="rounded-lg border border-rose-300 bg-rose-50 p-2"
                data-testid="emergency-ndvh-box"
              >
                <a
                  href="tel:18007997233"
                  data-testid="emergency-call-ndvh"
                  className="btn-rose w-full py-2 text-[11px] leading-tight"
                >
                  <Phone className="h-3.5 w-3.5" /> National Domestic Violence Hotline — Call 24/7
                </a>
                <a
                  href={`sms:88788?&body=${encodeURIComponent("START")}`}
                  data-testid="emergency-text-ndvh"
                  className="btn-ghost mt-1.5 w-full py-2 text-[11px]"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Text START to 88788 — free, 24/7
                </a>
                <div className="mt-1.5">
                  <SafeExternalButton
                    url="https://www.thehotline.org/"
                    label="The Hotline chat"
                    className="btn-ghost w-full py-2 text-[11px]"
                  >
                    Chat with an advocate online
                  </SafeExternalButton>
                </div>
              </div>
              )}
              </>
            ) : (
              emergency.crisis && (
                <a
                  href={`tel:${emergency.crisis}`}
                  data-testid="emergency-call-crisis"
                  className="btn-rose w-full py-2 text-xs"
                >
                  <Phone className="h-3.5 w-3.5" /> {t("safety.callEmergency")} {emergency.crisisLabel ?? emergency.crisis}
                </a>
              )
            )}

            <a
              href={`tel:${emergency.police}`}
              data-testid="emergency-call-police"
              className="btn-ghost w-full py-2 text-xs"
            >
              <Phone className="h-3.5 w-3.5" /> {t("safety.callEmergency")} {emergency.policeLabel}
            </a>
            {emergency.medical && emergency.medical !== emergency.police && (
              <a
                href={`tel:${emergency.medical}`}
                data-testid="emergency-call-medical"
                className="btn-ghost w-full py-2 text-xs"
              >
                <Phone className="h-3.5 w-3.5" /> {t("safety.callEmergency")} {emergency.medicalLabel ?? emergency.medical}
              </a>
            )}
            {emergency.fire && emergency.fire !== emergency.police && emergency.fire !== emergency.medical && (
              <a
                href={`tel:${emergency.fire}`}
                data-testid="emergency-call-fire"
                className="btn-ghost w-full py-2 text-xs"
              >
                <Phone className="h-3.5 w-3.5" /> {t("safety.callEmergency")} {emergency.fireLabel ?? emergency.fire}
              </a>
            )}

            {emergency.smsSupported && (
              <a
                href={fallbackHref}
                onClick={handleTextClick}
                data-testid="emergency-text-emergency"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-red-600 py-2 text-xs font-extrabold uppercase tracking-widest text-white hover:bg-red-700"
              >
                <MessageSquare className="h-3.5 w-3.5" />{" "}
                {preparing ? t("emg.translating") : emergencyText("emg.text911")}
              </a>
            )}

            {emergency.smsSupported && !emergency.smsNoteKey ? (
              <p className="text-[10px] leading-snug text-ink-500">
                <span className="font-bold text-ink-700">No speaking needed.</span> Text{" "}
                {emergency.sms ?? emergency.police} opens your phone's Messages app with the
                message already written for you — and, if selected, your written street address,
                which stays hidden from this app and is only visible to {emergency.sms ?? emergency.police} and you.
              </p>
            ) : emergency.smsSupported ? (
              <p className="text-[10px] leading-snug text-ink-500">
                <span className="font-bold text-ink-700">Read the note below first.</span> Text{" "}
                {emergency.sms ?? emergency.police} is not a general text-to-police line — it is
                only for some people.
              </p>
            ) : (
              <p className="text-[10px] leading-snug text-ink-500">
                Texting emergency services is not available for everyone where you are — please
                call {emergency.policeLabel} instead.
              </p>
            )}

            {smsNote(emergency.smsNoteKey, uiLang) && (
              <p
                data-testid="emergency-sms-note"
                className="mt-1 rounded bg-amber-100 px-2 py-1 text-[10px] font-semibold leading-snug text-amber-900"
              >
                {smsNote(emergency.smsNoteKey, uiLang)}
              </p>
            )}

            <div className="rounded-lg border border-ink-300/60 bg-cream-100 p-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-700">
                Share my story by text
              </p>
              <p className="mt-0.5 text-[10px] text-ink-500">
                Sends what happened — and your latest incident report / evidence list if you
                choose — to a crisis line or the police.
              </p>
              <textarea
                value={story}
                onChange={(e) => saveStory(e.target.value)}
                rows={3}
                data-testid="emergency-story-text"
                placeholder="Tell them what is happening in your own words…"
                className="mt-1.5 w-full rounded-md border border-ink-300 bg-white p-2 text-xs text-ink-900 focus:border-rose-500 focus:outline-none"
              />
              <label className="mt-1.5 flex items-start gap-1.5 text-[10px] text-ink-700">
                <input
                  type="checkbox"
                  checked={attachReport}
                  data-testid="emergency-attach-report"
                  onChange={(e) => setAttachReport(e.target.checked)}
                  className="mt-0.5 accent-rose-600"
                />
                <span>
                  Attach my most recent incident report (details + list of saved evidence).
                  {!user && " Sign in to use this."}
                </span>
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {is988 && (
                  <button
                    type="button"
                    onClick={() => void sendStory("988")}
                    data-testid="emergency-story-988"
                    className={`btn-ghost py-2 text-[10px] ${emergency.smsSupported ? "" : "col-span-2"}`}
                  >
                    <MessageSquare className="h-3 w-3" /> Text 988
                  </button>
                )}
                {emergency.smsSupported ? (
                  <button
                    type="button"
                    onClick={() => void sendStory(smsNumber)}
                    data-testid="emergency-story-police"
                    className={`btn-rose py-2 text-[10px] ${is988 ? "" : "col-span-2"}`}
                  >
                    <MessageSquare className="h-3 w-3 shrink-0" /> <span className="whitespace-normal break-words leading-tight">{testMode ? "Text test #" : "Text police"}</span>
                  </button>
                ) : (
                  <p className={`text-[10px] text-ink-500 ${is988 ? "" : "col-span-2"}`}>
                    Text-to-police is not supported in your region — please call {emergency.policeLabel} instead.
                  </p>
                )}
              </div>
              {storyStatus && <p className="mt-1 text-[10px] text-ink-600">{storyStatus}</p>}
              {testMode && (
                <p className="mt-1 rounded bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">
                  TEST MODE — texts go to {getTest911Number()}, not {emergency.sms ?? emergency.police}. Open the app with ?test911=off to clear.
                </p>
              )}
            </div>


            {emergency.smsSupported && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-red-700">
                  Text will include this address
                </p>
                <p className="mt-0.5 break-words text-[11px] font-semibold text-ink-900">
                  {selectedAddress
                    ? `${selectedAddress.label} — ${revealAddrs ? selectedAddress.address : "•••• hidden ••••"}`
                    : addresses.length > 0
                      ? "No address selected"
                      : "No saved address yet — add one below"}
                </p>
                {addresses.length > 0 && (
                  <select
                    value={selectedAddrId ?? ""}
                    data-testid="emergency-address-select"
                    onChange={(e) => {
                      const v = e.target.value || null;
                      setSelectedAddrId(v);
                      saveDefaultAddressId(v);
                    }}
                    className="mt-1.5 w-full rounded-md border border-ink-300 bg-white p-1 text-[11px] text-ink-900 focus:border-rose-500 focus:outline-none"
                  >
                    <option value="">Don't send a saved address</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                        {a.id === selectedAddrId ? " (default)" : ""}
                      </option>
                    ))}
                  </select>
                )}
                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-red-200 pt-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] text-ink-600">
                    <MapPin className="h-3 w-3" />
                    {locLoading
                      ? t("emg.locating")
                      : loc
                        ? `GPS attached (±${Math.round(loc.accuracy)}m)`
                        : "GPS not attached"}
                  </span>
                  <button
                    onClick={getLocation}
                    disabled={locLoading}
                    className="rounded border border-ink-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-900 hover:bg-cream-200 disabled:opacity-50"
                  >
                    {loc ? t("emg.refresh") : t("emg.getLocation")}
                  </button>
                </div>
                {loc?.address && (
                  <p className="mt-1 text-[10px] font-semibold text-ink-900">
                    Address found: {loc.address}
                  </p>
                )}
                <label className="mt-1.5 block text-[10px] font-semibold text-ink-700">
                  Apt / Room / Floor # (optional)
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value.slice(0, 40))}
                    placeholder="e.g. 3B, Basement"
                    className="mt-0.5 w-full rounded border border-ink-300 bg-white px-2 py-1 text-[11px] font-normal text-ink-900"
                  />
                </label>
                {locError && <p className="mt-1 text-[10px] text-rose-600">{locError}</p>}
                <p className="mt-1 text-[10px] text-ink-500">
                  Change the address any time before sending.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 rounded-lg border border-ink-300/60 bg-cream-100 p-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-ink-700">
                <Home className="h-3 w-3" /> Saved addresses
              </span>
              <div className="flex items-center gap-1">
                {addresses.length > 0 && (
                  <button
                    onClick={() => setRevealAddrs((v) => !v)}
                    data-testid="saved-address-reveal"
                    className="rounded border border-ink-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-900 hover:bg-cream-200"
                  >
                    {revealAddrs ? "Hide" : "Show"}
                  </button>
                )}
                <button
                  onClick={() => setEditAddrs((v) => !v)}
                  data-testid="saved-address-toggle"
                  className="rounded border border-ink-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-ink-900 hover:bg-cream-200"
                >
                  {editAddrs ? "Done" : "Add / edit"}
                </button>
              </div>
            </div>
            <p className="mt-1 text-[10px] text-ink-500">
              Add an address in case GPS fails or the internet is down. The one you pick is
              sent automatically when you text emergency services.
            </p>
            <p className="mt-1 text-[10px] font-semibold text-ink-700">
              Private to you. Addresses stay on this device only — MrsANONymous never
              receives or stores them, and they are hidden on screen until you tap Show.
            </p>

            {addresses.length > 0 && (
              <div className="mt-2 space-y-1">
                {addresses.map((a) => (
                  <div key={a.id} className="flex items-start gap-1.5">
                    <label className="flex flex-1 cursor-pointer items-start gap-1.5 text-[10px] text-ink-700">
                      <input
                        type="radio"
                        name="mrsanon-saved-address"
                        checked={selectedAddrId === a.id}
                        onChange={() => {
                          setSelectedAddrId(a.id);
                          saveDefaultAddressId(a.id);
                        }}
                        className="mt-0.5 accent-rose-600"
                      />
                      <span className="break-words">
                        <span className="font-semibold text-ink-900">{a.label}</span>
                        {selectedAddrId === a.id && (
                          <span className="ml-1 rounded bg-rose-600 px-1 text-[9px] font-bold uppercase text-white">
                            default
                          </span>
                        )}
                        <br />
                        {revealAddrs || editAddrs ? a.address : "•••• hidden ••••"}
                      </span>
                    </label>
                    {editAddrs && (
                      <button
                        onClick={() => removeAddress(a.id)}
                        aria-label={`Delete ${a.label}`}
                        className="rounded p-0.5 text-ink-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {editAddrs && (
              <div className="mt-2 space-y-1.5">
                <input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (Home, Work, Mom's house)"
                  className="w-full rounded-md border border-ink-300 bg-white p-1.5 text-xs text-ink-900 focus:border-rose-500 focus:outline-none"
                />
                <textarea
                  value={newAddr}
                  onChange={(e) => setNewAddr(e.target.value)}
                  rows={2}
                  placeholder="Street address, apt, city, state, ZIP"
                  data-testid="saved-address-input"
                  className="w-full rounded-md border border-ink-300 bg-white p-1.5 text-xs text-ink-900 focus:border-rose-500 focus:outline-none"
                />
                <button
                  onClick={addAddress}
                  data-testid="saved-address-save"
                  className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white hover:bg-ink-700"
                >
                  <Plus className="h-3 w-3" /> Save address
                </button>
                <p className="text-[10px] text-ink-400">
                  Stored only on this device, never uploaded.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3">
            <button
              onClick={() => setEditMsg((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-700 hover:text-rose-600"
            >
              <Settings className="h-3 w-3" />
              {editMsg ? t("emg.hideMsg") : emergencyText("emg.editMsg")}
            </button>
            {editMsg && (
              <div className="mt-2 space-y-2">
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-700">
                    {t("emg.msgLang")}
                  </span>
                  <select
                    translate="no"
                    data-no-translate=""
                    data-testid="emergency-msg-lang"
                    value={msgLang}
                    onChange={(e) => saveMsgLang(e.target.value as LangCode)}
                    className="mt-1 w-full rounded-md border border-ink-300 bg-white p-1.5 text-xs text-ink-900 focus:border-rose-500 focus:outline-none"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.native} ({l.label})
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => saveMessage(e.target.value)}
                  rows={3}
                  lang={msgLang}
                  dir={msgLangDir}
                  inputMode="text"
                  className="w-full rounded-md border border-ink-300 bg-white p-2 text-xs text-ink-900 focus:border-rose-500 focus:outline-none"
                  placeholder={emergencyText("emg.msgPlaceholder")}
                />
                {msgLang !== "en" && (
                  <p className="text-[10px] text-ink-500">{emergencyText("emg.translateNote")}</p>
                )}
              </div>
            )}
          </div>

          {isUS && (
            <p className="mt-3 text-[10px] text-ink-400">
              {t("emg.textFooter")}
            </p>
          )}
        </div>
      )}
      <div className="flex items-center gap-3">
        <div className="hidden flex-col items-center text-center text-rose-600 sm:flex" aria-hidden="true">
          <span className="max-w-[6rem] text-xs font-extrabold uppercase leading-tight">
            Click for emergency options
          </span>
          <ArrowRight className="mt-1 h-8 w-8 animate-bounce" strokeWidth={3.5} />
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          data-testid="emergency-widget-toggle"
          aria-label="Open emergency help options"
          className="group h-20 w-20 overflow-hidden rounded-full shadow-lg ring-2 ring-rose-600/40 transition-transform duration-300 hover:scale-105 focus:outline-none sm:h-28 sm:w-28"
        >
          <img
            src={helpSignalButton.url}
            alt="Emergency help"
            className="h-full w-full object-cover"
          />
        </button>
      </div>

    </div>
  );
}
