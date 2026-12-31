import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const root = import.meta.dirname;

// Three small builds make up the extension (run by `npm run build`):
//   popup    React page            -> dist/popup.html + dist/assets/*
//   content  classic IIFE script   -> dist/content.js   (the React UI lives in a shadow root)
//   boot     classic IIFE script   -> dist/boot.js      (document_start no-flash guard)
// scripts/postbuild.mjs copies the manifest and the hand-written host CSS into dist/.
export default defineConfig(({ mode }) => {
  if (mode === "content" || mode === "boot") {
    const boot = mode === "boot";
    return {
      publicDir: false,
      plugins: [react(), tailwindcss()],
      resolve: { alias: { "@": path.resolve(root, "src") } },
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      build: {
        outDir: "dist",
        emptyOutDir: false,
        copyPublicDir: false,
        cssCodeSplit: false,
        lib: {
          entry: path.resolve(root, boot ? "src/content/boot.ts" : "src/content/index.tsx"),
          name: boot ? "TasteMatchBootBundle" : "TasteMatchContent",
          formats: ["iife"],
          fileName: () => (boot ? "boot.js" : "content.js"),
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
