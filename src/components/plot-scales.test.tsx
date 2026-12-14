import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PreferencesProvider } from "../lib/preferences";
import { analyzeNetwork } from "../lib/network";
import { designTolerance } from "../lib/tolerance";
import type { ToleranceSpec } from "../lib/types";
import { ResponsePlot } from "./ResponsePlot";
import { TolerancePlot } from "./TolerancePlot";
import type { PlotScaleProps } from "./PlotScaleControls";

// A 900-ohm series resistor between 50-ohm ports has S12=S21=0.1: -20 dB,
// or a linear attenuation factor of 10, at every frequency.
const analysis = analyzeNetwork([{ id: "R1", kind: "R", connection: "series", value: 900 }], { fRef: 1e6, z1: 50 });
const scales: PlotScaleProps = { frequencyScale: "linear", magnitudeScale: "linear", onFrequencyScaleChange: () => {}, onMagnitudeScaleChange: () => {} };
const spec: ToleranceSpec = { response: "lowpass", passband: [1e6], stopband: [2e6], passbandLoss: 1, stopbandLoss: 40 };
const traceY = (markup: string) => [...markup.match(/<path d="([^"]+)" stroke="var\(--trace-s12\)"/)![1].matchAll(/[ML][\d.-]+,([\d.-]+)/g)].map(match => Number(match[1]));

describe("plot scale rendering", () => {
  it("renders S-parameter magnitudes in linear units or dB with matching axis geometry", () => {
    for (const magnitudeScale of ["linear", "db"] as const) {
      const markup = renderToStaticMarkup(<PreferencesProvider><ResponsePlot dbRange={100} onDbRangeChange={() => {}} {...scales} magnitudeScale={magnitudeScale} analysis={analysis} min={1e5} max={1e7} points={51} cutoff={1e6} mode="magnitude" /></PreferencesProvider>);
      expect(markup).toContain(magnitudeScale === "linear" ? "linear magnitude versus linear frequency" : "magnitude in dB versus linear frequency");
      expect(new Set(traceY(markup))).toEqual(new Set([magnitudeScale === "linear" ? 220.2 : 67.6]));
      expect(markup).not.toMatch(/NaN|Infinity/);
    }
  });

  it("renders phase in degrees while allowing a linear frequency axis", () => {
    const markup = renderToStaticMarkup(<PreferencesProvider><ResponsePlot dbRange={100} onDbRangeChange={() => {}} {...scales} analysis={analysis} min={1e5} max={1e7} points={51} cutoff={1e6} mode="phase" /></PreferencesProvider>);
    expect(markup).toContain("phase versus linear frequency");
    expect(markup).toContain("Phase in degrees");
    expect(markup).not.toContain("Logarithmic · dB");
    expect(new Set(traceY(markup))).toEqual(new Set([133]));
  });

  it("fits deep digital mask traces, including the comparison and an ideal zero", () => {
    const response = (gain: number) => ({
      evaluate: (f: number) => ({ s21: { re: f === 0 ? 1.01 : f === 2e6 ? 0 : gain, im: 0 } }),
    });
    const markup = renderToStaticMarkup(<PreferencesProvider>
      <TolerancePlot {...scales} magnitudeScale="db" nyquist={4e6} spec={spec}
        preview={response(1e-10)} actual={response(1e-16)} previewError={null}
        normalized={false} showActual onNormalizedChange={() => {}} onShowActualChange={() => {}} onChange={() => {}} />
    </PreferencesProvider>);
    const curves = [...markup.matchAll(/<path d="([^"]+)" fill="none" stroke="var\(--trace-s(?:21|11)\)"/g)];
    const heights = curves.slice(0, 2).map(curve =>
      [...curve[1].matchAll(/[ML][\d.-]+,([\d.-]+)/g)].map(point => Number(point[1])));
    expect(heights).toHaveLength(2);
    expect(heights.flat().every(y => y > 42 && y < 290)).toBe(true);
    expect(heights[0][1]).toBeGreaterThan(heights[1][1]);
    expect(Math.min(...heights[1])).toBeLessThan(heights[1][1]);
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it.each([undefined, 4e6])("shows matching zoom controls below both mask plots at Nyquist %s", nyquist => {
    const markup = renderToStaticMarkup(<PreferencesProvider>
      <TolerancePlot {...scales} nyquist={nyquist} spec={spec} preview={analysis} actual={null} previewError={null}
        normalized={false} showActual={false} onNormalizedChange={() => {}} onShowActualChange={() => {}} onChange={() => {}} />
    </PreferencesProvider>);
    expect(markup.match(/class="frequency-zoom"/g)).toHaveLength(2);
    expect(markup.match(/aria-label="Lower zoom limit"/g)).toHaveLength(2);
    expect(markup.match(/aria-label="Upper zoom limit"/g)).toHaveLength(2);
    expect(markup.match(/type="range"/g)).toHaveLength(4);
    expect(markup.match(nyquist ? /aria-valuetext="0 Hz"/g : /aria-valuetext="500 kHz"/g)).toHaveLength(2);
    expect(markup.match(/aria-valuetext="4 MHz"/g)).toHaveLength(2);
  });

  it("renders attenuation factors and dB at their corresponding heights without changing the mask", () => {
    for (const magnitudeScale of ["linear", "db"] as const) {
      const markup = renderToStaticMarkup(<PreferencesProvider><TolerancePlot normalized={false} onNormalizedChange={() => {}} showActual={false} onShowActualChange={() => {}} {...scales} magnitudeScale={magnitudeScale} spec={spec} design={designTolerance(spec, "butterworth", 50)} preview={analysis} previewError={null} actual={null} onChange={() => {}} /></PreferencesProvider>);
      // Insertion loss 20 dB sits at 20/60 of the dB axis, but at
      // (10-1)/(1000-1) of the amplitude-loss-factor axis.
      const path = markup.match(/<path d="([^"]+)" fill="none" stroke="var\(--trace-s21\)"/)![1];
      const heights = [...path.matchAll(/[ML][\d.-]+,([\d.-]+)/g)].map(match => Number(match[1]));
      expect(new Set(heights)).toEqual(new Set([magnitudeScale === "linear" ? 287.77 : 207.33]));
      expect(markup).toContain('aria-valuenow="40"');
      expect(markup).toContain(magnitudeScale === "linear" ? "as a linear factor versus linear frequency" : "in dB versus linear frequency");
      expect(markup).not.toMatch(/NaN|Infinity/);
    }
  });
});
