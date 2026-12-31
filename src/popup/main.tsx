import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./popup.css";
import App from "./App";

// The same page is the popup and the side panel (manifest side_panel.default_path). Inside a
// side panel it should fill the panel's width, so mark the root and let popup.css relax the
// popup's fixed 380px body. chrome.runtime.getContexts exists in Chrome/Edge 116+.
try {
  const c = (globalThis as unknown as { chrome?: { runtime?: { getContexts?: (f: { contextTypes: string[] }) => Promise<unknown[]> } } }).chrome;
  const getContexts = c?.runtime?.getContexts;
  if (getContexts) {
    getContexts.call(c!.runtime, { contextTypes: ["SIDE_PANEL"] }).then((contexts) => {
      if (Array.isArray(contexts) && contexts.length) document.documentElement.classList.add("tm-sidepanel");
    }).catch(() => { /* not in a side panel or API unavailable: keep the popup width */ });
  }
} catch { /* ignore */ }

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
