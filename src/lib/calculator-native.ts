type ListenerHandle = { remove(): Promise<void> };
export interface NativeDepartureApp {
  addListener(event: "appStateChange", listener: (state: { isActive: boolean }) => void): Promise<ListenerHandle>;
  addListener(event: "pause", listener: () => void): Promise<ListenerHandle>;
}

/** Subscribe only to native backgrounding, never navigation or foregrounding. */
export function subscribeCalculatorNativeDeparture(
  lock: () => void,
  loadApp: () => Promise<NativeDepartureApp | null> = async () => {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("App")) return null;
    const { App } = await import("@capacitor/app");
    // Never return the Capacitor proxy from an async function: Promise resolution
    // probes its `then` property and attempts an unsupported native App.then call.
    return { addListener: App.addListener.bind(App) };
  },
) {
  let stopped = false;
  const handles: ListenerHandle[] = [];
  const retain = async (pending: Promise<ListenerHandle>) => {
    try {
      const handle = await pending;
      if (stopped) await handle.remove();
      else handles.push(handle);
    } catch { /* The browser visibility/focus guards remain active without native support. */ }
  };
  void loadApp().then(async (app) => {
    if (!app || stopped) return;
    await Promise.all([
      retain(app.addListener("appStateChange", ({ isActive }) => { if (!stopped && !isActive) lock(); })),
      retain(app.addListener("pause", () => { if (!stopped) lock(); })),
    ]);
  }).catch(() => { /* A shell without the App plugin still uses the browser guards. */ });
  return () => {
    stopped = true;
    for (const handle of handles) void handle.remove().catch(() => {});
    handles.length = 0;
  };
}