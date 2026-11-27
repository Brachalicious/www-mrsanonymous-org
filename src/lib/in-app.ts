/** True inside the installed app: the Android (Capacitor) app or a home-screen install. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (/\bwv\b/.test(navigator.userAgent) && /Android/.test(navigator.userAgent)) return true;
  if (document.referrer.startsWith("android-app://")) return true;
  return window.matchMedia?.("(display-mode: standalone)").matches ?? false;
}
