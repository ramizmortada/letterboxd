import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const root = import.meta.dirname;

// Four small builds make up the extension (run by `npm run build`):
//   popup       React page            -> dist/popup.html + dist/assets/*  (also the side panel page)
//   content     classic IIFE script   -> dist/content.js   (the React UI lives in a shadow root)
//   boot        classic IIFE script   -> dist/boot.js      (document_start no-flash guard)
//   background  classic IIFE script   -> dist/background.js (service worker: side panel behaviour)
// scripts/postbuild.mjs copies the manifest and the hand-written host CSS into dist/.
export default defineConfig(({ mode }) => {
  if (mode === "content" || mode === "boot" || mode === "background") {
    const boot = mode === "boot";
    const background = mode === "background";
    return {
      publicDir: false,
      plugins: background ? [] : [react(), tailwindcss()],
      resolve: { alias: { "@": path.resolve(root, "src") } },
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      build: {
        outDir: "dist",
        emptyOutDir: false,
        copyPublicDir: false,
        cssCodeSplit: false,
        lib: {
          entry: path.resolve(root, background ? "src/background.ts" : boot ? "src/content/boot.ts" : "src/content/index.tsx"),
          name: background ? "TasteMatchBackground" : boot ? "TasteMatchBootBundle" : "TasteMatchContent",
          formats: ["iife"],
          fileName: () => (background ? "background.js" : boot ? "boot.js" : "content.js"),
        },
        rollupOptions: { output: { inlineDynamicImports: true } },
      },
    };
  }

  return {
    root: path.resolve(root, "src/popup"),
    base: "./",
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": path.resolve(root, "src") } },
    build: {
      outDir: path.resolve(root, "dist"),
      emptyOutDir: false,
      copyPublicDir: false,
      rollupOptions: { input: path.resolve(root, "src/popup/popup.html") },
    },
  };
});
