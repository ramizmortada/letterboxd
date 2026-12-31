/* Content script entry (document_idle, classic script; built to dist/content.js).
   Letterboxd's own page keeps its plain CSS (host/layout.css, host/theme.css, host/match.css);
   everything the extension renders itself - the Match tab view - is React + Tailwind + shadcn
   primitives on the shared tokens, mounted in a shadow root inside the view section that
   match.ts puts on the page, so Tailwind's reset and utilities never reach the host page. */
import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import appCss from "@/styles/app.css?inline";
import { getState, startStore, subscribe } from "./store";
import { MatchView } from "./ui/MatchView";

/* Tailwind v4 utilities lean on registered custom properties (@property): `border` reads
   --tw-border-style, for one. Browsers ignore @property rules inside a shadow root, so the
   registrations in the compiled sheet are hoisted once into the page's head; the shadow sheet
   keeps the utilities themselves. Names are Tailwind's own (--tw-*), which the page never uses. */
const PROP_RULES = appCss.match(/@property\s+--[\w-]+\s*\{[^}]*\}/g) || [];
function hoistPropertyRules() {
  if (!PROP_RULES.length || document.querySelector("style[data-tm-props]")) return;
  try {
    const style = document.createElement("style");
    style.setAttribute("data-tm-props", "");
    style.textContent = PROP_RULES.join("\n");
    (document.head || document.documentElement).append(style);
  } catch { /* the page refused the style: the view still renders, only Tailwind's registered defaults are missing */ }
}

let root: Root | null = null;
let mountedHost: HTMLElement | null = null;

function unmount() {
  if (root) {
    root.unmount();
    root = null;
  }
  mountedHost = null;
}

/** Mount the React view into the Match tab's shadow host while that tab is showing; unmount it otherwise. */
function syncView() {
  const s = getState();
  const host = s.tab && s.canTab ? document.querySelector<HTMLElement>("#tm-match-view .tm-match-host") : null;
  if (!host) {
    unmount();
    return;
  }
  if (root && mountedHost === host) return;
  unmount();
  mountedHost = host;
  hoistPropertyRules();
  const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
  if (!shadow.querySelector("style[data-tm-ui]")) {
    const style = document.createElement("style");
    style.setAttribute("data-tm-ui", "");
    style.textContent = appCss;
    shadow.append(style);
  }
  let mount = shadow.querySelector<HTMLElement>("[data-tm-root]");
  if (!mount) {
    mount = document.createElement("div");
    mount.setAttribute("data-tm-root", "");
    shadow.append(mount);
  }
  root = createRoot(mount);
  root.render(
    <StrictMode>
      <MatchView />
    </StrictMode>
  );
}

subscribe(syncView);
startStore();
