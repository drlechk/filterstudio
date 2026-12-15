import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { PreferencesProvider } from "../lib/preferences";
import { LandingPage } from "./LandingPage";

afterEach(() => vi.unstubAllGlobals());

it.each(["en", "de"])("offers both study downloads and themed previews in %s", (language) => {
  for (const theme of ["dark", "light"]) {
    vi.stubGlobal("location", new URL(`https://example.test/filterstudio/?lang=${language}&theme=${theme}`));
    const html = renderToStaticMarkup(
      <PreferencesProvider>
        <LandingPage />
      </PreferencesProvider>,
    );
    expect(html).toContain('href="?studio"');
    expect(html).toContain('href="?manual"');
    expect(html).toContain('href="https://buymeacoffee.com/drlechk"');
    expect(html).toContain(language === "de" ? "Spendier mir einen Kaffee" : "Buy me a coffee");
    expect(html).toContain(language === "de" ? "Wellendigitalfilter" : "wave digital filter");
    const shots = Array.from(html.matchAll(/<img [^>]+>/g), (match) => match[0]);
    expect(shots.length).toBeGreaterThan(5);
    for (const img of shots) {
      const prefix = theme === "dark" && !img.includes("report.webp") ? "dark-" : "";
      expect(img).toContain(`src="/src/landing/screens/${language}-${prefix}`);
    }
    for (const ext of ["pdf", "tex"]) {
      const path = `examples/reports/Butterworth-5kHz-${language}.${ext}`;
      expect(html).toContain(`href="./${path}"`);
      const file = readFileSync(new URL("../../public/" + path, import.meta.url));
      if (ext === "pdf") expect(file.subarray(0, 4).toString()).toBe("%PDF");
      else expect(file.toString()).toContain("\\begin{tikzpicture}");
    }
  }
});
