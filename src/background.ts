/* Side panel behaviour: clicking the toolbar icon opens the extension in the browser side panel
   instead of a popup. chrome.sidePanel exists in Chrome 114+ and Edge 114+. */
const api = (globalThis as unknown as { chrome?: { sidePanel?: { setPanelBehavior(o: { openPanelOnActionClick: boolean }): Promise<void> } } }).chrome?.sidePanel;
if (api && typeof api.setPanelBehavior === "function") {
  try {
    api.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => { /* older browser: the panel can still be opened from the side panel menu */ });
  } catch { /* ignore */ }
}
