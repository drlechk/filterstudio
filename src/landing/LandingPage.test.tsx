import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { PreferencesProvider } from "../lib/preferences";
import { LandingPage } from "./LandingPage";

afterEach(() => vi.unstubAllGlobals());

it.each(["en", "de"])("opens the IIR/FIR gallery with the matching %s screenshots", (language) => {
  for (const theme of ["dark", "light"]) {
    vi.stubGlobal("location", new URL(`https://example.test/?lang=${language}&theme=${theme}#iir-fir`));
    const html = renderToStaticMarkup(<PreferencesProvider><LandingPage /></PreferencesProvider>);
    expect(html).toContain('href="#iir-fir">IIR/FIR</a>');
    expect(html).toContain('id="iir-fir"');
    expect(html).toContain(language === "de" ? "IIR · Pole und Nullstellen" : "IIR · Poles and zeros");
    expect(html).toContain(language === "de" ? "FIR · Impulsantwort" : "FIR · Impulse response");
    const prefix = language + (theme === "dark" ? "-dark-" : "-");
    expect(html).toContain(`src="/src/landing/screens/${prefix}iir.webp"`);
    const fir = readFileSync(new URL(`./screens/${prefix}fir-impulse.webp`, import.meta.url));
    expect(fir.toString("ascii", 8, 12)).toBe("WEBP");
  }
});

it.each(["en", "de"])("uses the sitemap URL for the %s landing page", (language) => {
  const site = "https://drlechk.github.io/filterstudio/";
  vi.stubGlobal("location", new URL(site + "?theme=dark&lang=" + language + "#measure"));
  const html = renderToStaticMarkup(<PreferencesProvider><LandingPage /></PreferencesProvider>);
  const url = language === "de" ? site + "?lang=de" : site;
  expect(html).toContain(`rel="canonical" href="${url}"`);
  expect(html).toContain(`rel="alternate" hrefLang="en" href="${site}"`);
  expect(html).toContain(`rel="alternate" hrefLang="de" href="${site}?lang=de"`);
  expect(html).toContain(`rel="alternate" hrefLang="x-default" href="${site}"`);
  const sitemap = readFileSync(new URL("../../.github/pages/sitemap.xml", import.meta.url), "utf8");
  expect(sitemap).toContain(`<loc>${url}</loc>`);
  // XHTML elements disable the browser's built-in XML tree viewer.
  expect(sitemap).not.toContain("xmlns:xhtml");
});

it.each(["en", "de"])("offers both study downloads and themed previews in %s", (language) => {
  for (const theme of ["dark", "light"]) {
    vi.stubGlobal("location", new URL(`https://example.test/filterstudio/?lang=${language}&theme=${theme}`));
    const html = renderToStaticMarkup(
      <PreferencesProvider>
        <LandingPage />
      </PreferencesProvider>,
    );
    expect(html).toContain('href="?studio"');
    expect(html).not.toContain('rel="canonical"');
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
