import "@xyflow/react/dist/style.css";
import "katex/dist/katex.min.css";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/manrope/wght.css";
import "./styles.css";
import workletUrl from "./simulator/wdf.worklet.ts?worker&url";
import { prepareWorkspace, type StartupProgress } from "./lib/startup-progress";
import { studioModules } from "./studio-modules";

const splash = document.getElementById("splash")!;
const root = document.getElementById("root")!;
const status = document.getElementById("splash-status")!;
const detail = document.getElementById("splash-detail")!;
const percent = document.getElementById("splash-percent")!;
const progress = document.getElementById("splash-progress")!;
const retry = document.getElementById("splash-retry")!;
const t = (de: string, en: string) => document.documentElement.lang === "de" ? de : en;

async function preloadAudio() {
  // Warm the cache without starting an AudioContext or asking for permissions.
  const response = await fetch(workletUrl);
  if (!response.ok) throw new Error(`Audio worklet: ${response.status}`);
  await response.arrayBuffer();
}

async function preloadFonts() {
  // Keep the system font fallback available if a web font is blocked.
  await Promise.allSettled(Array.from(document.fonts, font => font.load()));
}

function showProgress({ current, completed, percent: value }: StartupProgress) {
  status.textContent = current
    ? t(`Lade ${current} …`, `Loading ${current} …`)
    : t("Studio bereit", "Studio ready");
  if (completed) detail.textContent = t(`${completed} geladen`, `Loaded ${completed}`);
  progress.setAttribute("aria-valuenow", String(value));
  progress.style.setProperty("--progress", String(value / 100));
  percent.textContent = `${value}%`;
}

const nextFrame = () => new Promise(requestAnimationFrame);

async function start() {
  const started = performance.now();
  const manual = new URLSearchParams(location.search).has("manual");
  const analyzer = /^#analyzer\/[a-f0-9-]+$/.test(location.hash);
  const detached = /^[\w-]{1,128}$/.test(new URLSearchParams(location.hash.slice(1)).get("canvas") ?? "");
  const fullStudio = !manual && !analyzer && !detached;

  const app = import("./main");
  const tasks = new Map<string, Promise<unknown>>([
    [t("Schaltungseditor", "circuit editor"), app],
    [t("Schriften", "fonts"), preloadFonts()],
  ]);
  if (fullStudio) {
    tasks.set(t("Filterbank", "filter bank"), studioModules.designer());
    tasks.set(t("Simulator", "simulator"), studioModules.simulator());
    tasks.set(t("Audioverarbeitung", "audio processor"), preloadAudio());
    tasks.set(t("Schaltungsexport", "circuit export"), studioModules.exportDialog());
    tasks.set(t("PDF-Export", "PDF export"), studioModules.pdf());
    tasks.set(t("Credits", "credits"), studioModules.credits());
  }
  if (fullStudio || manual) tasks.set(t("Handbuch", "manual"), studioModules.manual());
  if (fullStudio || analyzer) tasks.set(t("Signalanalyse", "signal analyzer"), studioModules.analyzer());

  await prepareWorkspace(tasks, t("Arbeitsbereich", "workspace"), async () => {
    const { mount } = await app;
    await mount(root);
    await nextFrame();
    await document.fonts.ready;
    await nextFrame();
  }, showProgress);

  if (fullStudio && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // Let the bar finish even on a warm cache.
    await new Promise(resolve => setTimeout(resolve, Math.max(200, 850 - (performance.now() - started))));
    await splash.animate({ opacity: [1, 0] }, 180).finished;
  }
  splash.remove();
  root.inert = false;
}

start().catch(error => {
  console.error(error);
  status.setAttribute("role", "alert");
  status.textContent = t("Studio konnte nicht geladen werden.", "Unable to load studio.");
  detail.textContent = "";
  retry.hidden = false;
  retry.onclick = () => location.reload();
});
