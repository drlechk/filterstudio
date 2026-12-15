import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { version } from "./package.json";
const mathjaxPackage = createRequire(import.meta.url)("mathjax-full/package.json") as { version: string };
export default defineConfig(({ mode }) => ({
  plugins: [react(), {
    name: "include-project-license",
    generateBundle() {
      for (const fileName of ["LICENSE", "NOTICE"]) {
        this.emitFile({ type: "asset", fileName, source: readFileSync(new URL(`./${fileName}`, import.meta.url), "utf8") });
      }
    },
  }],
  // MathJax's source modules otherwise try to discover their version via Node's require().
  define: {
    "import.meta.env.APP_VERSION": JSON.stringify(version),
    PACKAGE_VERSION: JSON.stringify(mathjaxPackage.version),
    __DEPLOY_TIME__: JSON.stringify(new Date(process.env.DEPLOY_TIME || Date.now()).toISOString()),
  },
  base: "./",
  server: {
    proxy: {
      "/api": "http://127.0.0.1:4310",
      "/bridge": { target: "ws://127.0.0.1:4310", ws: true },
    },
  },
  build: {
    rollupOptions: {
      output: mode === "standalone" ? { inlineDynamicImports: true } : { manualChunks: { math: ["katex"], react: ["react", "react-dom/client"] } },
    },
  },
}));
