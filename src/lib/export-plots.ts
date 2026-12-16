import { validPhase, phaseValues, phaseAxis, type PhaseMode } from "./phase";
import { decibels, magnitude, sweepNetwork, type NetworkAnalysis } from "./network";
import { bandEdges, isBandResponse } from "./frequency";
import { attenuationPosition, attenuationValue, frequencyAt, frequencyPosition, frequencyTicks, linearTicks, lossRange, type FrequencyScale, type MagnitudeScale } from "./plot-scales";
import { toleranceEdges, toleranceFrequencySpan, toleranceRegions } from "./tolerance";
import type { Project, ToleranceSpec } from "./types";
import { sheet, green, blue, grid } from "./export-sheet";
import { defaultWdfSampleRate } from "./wdf";
import { sweepWdfComparison, wdfLandmarks, wdfPlotRange } from "./wdf-response";

export type ExportPlotSelection = Partial<Record<"sMagnitude" | "sPhase" | "attenuation" | "transmissionPhase" | "wdfMagnitude" | "wdfPhase", boolean>>;
export type ExportPlotContext = {
  language?: "de" | "en";
  frequencyScale?: FrequencyScale;
  magnitudeScale?: MagnitudeScale;
  phaseMode?: PhaseMode;
  dbRange?: number;
  wdfRange?: { min: number; max: number };
  tolerance?: {
    spec: ToleranceSpec; preview: NetworkAnalysis | null; showActual: boolean; normalized: boolean;
    liveBand?: { lower: number; upper: number };
  };
};
type Point = { x: number; y: number };
export type PlotShape =
  | { type: "line"; points: Point[]; color: string; dashed?: boolean; width?: number }
  | { type: "rect"; x: number; y: number; width: number; height: number; color: string; radius?: number; stroke?: string }
  | { type: "label"; x: number; y: number; latex: string; anchor?: "west" | "east"; size?: number; maxWidth?: number };
export type ExportPlot = {
  key: keyof ExportPlotSelection | "digital" | "analog" | "components" | "wdf";
  width: number; height: number;
  frame: { x: number; y: number; width: number; height: number };
  decorations: PlotShape[];
  curves: PlotShape[];
};
const colors = [green, blue, "#c07819", "#a64e85"];
const keys = ["s21", "s11", "s12", "s22"] as const;
const labels = ["S_{21}", "S_{11}", "S_{12}", "S_{22}"];
const round = (value: number) => Number(value.toFixed(3));
const point = (p: Point) => `(${round(p.x)},${round(p.y)})`;
const numericLatex = (value: number) => {
  const [base, exponent] = Number(value.toPrecision(4)).toString().split("e");
  return exponent ? `${base}\\cdot 10^{${Number(exponent)}}` : base;
};
export const frequencyLatex = (value: number) => {
  const unit = [[1e12, "THz"], [1e9, "GHz"], [1e6, "MHz"], [1e3, "kHz"], [1, "Hz"]] as const;
  const [scale, symbol] = unit.find(([scale]) => value >= scale) ?? unit[unit.length - 1];
  return `${numericLatex(value / scale)}\\,\\mathrm{${symbol}}`;
};

/** One geometry model feeds both vector PDF and editable TikZ; no screenshots or remote services. */
export function exportPlots(project: Project, selection: ExportPlotSelection = {}, analysis?: NetworkAnalysis | null, context: ExportPlotContext = {}): ExportPlot[] {
  if (!Object.values(selection).some(Boolean)) return [];
  if (!analysis) throw new Error("Network analysis is required to export plots.");
  const { frequencyScale = "log", magnitudeScale = "db", phaseMode = "unwrapped", dbRange = 100, tolerance } = context;
  const t = (de: string, en: string) => context.language === "de" ? de : en;
  const band = isBandResponse(project.settings.response) ? bandEdges(project.settings) : null;
  const circuitMarkers = band ? [band.lower, project.settings.cutoff, band.upper] : [project.settings.cutoff];
  const pages: ExportPlot[] = [];
  for (const key of ["sMagnitude", "sPhase", "attenuation", "transmissionPhase", "wdfMagnitude", "wdfPhase"] as const) {
    if (!selection[key]) continue;
    const transmission = key === "attenuation" || key === "transmissionPhase";
    const wdf = key === "wdfMagnitude" || key === "wdfPhase";
    const phase = key === "sPhase" || key === "transmissionPhase" || key === "wdfPhase";
    const mask = transmission ? tolerance : undefined;
    const liveBand = mask?.showActual ? mask.liveBand : undefined;
    const edges = mask ? toleranceEdges(mask.spec) : [];
    const rate = project.wdf?.sampleRate ?? defaultWdfSampleRate(project.settings);
    const { min, max } = wdf ? wdfPlotRange(context.wdfRange ?? project.sweep,rate,frequencyScale)
      : mask ? toleranceFrequencySpan(edges, liveBand) : project.sweep;
    const reference = mask?.normalized ? isBandResponse(mask.spec.response)
      ? Math.sqrt(mask.spec.passband[0] * mask.spec.passband[1]) : mask.spec.passband[0] : 1;
    const title = wdf ? phase ? "WDF  —  Phase" : t("WDF  —  Betrag", "WDF  —  Magnitude")
      : key === "sMagnitude" ? t("S-Parameter — Betrag", "S-parameters — Magnitude")
      : key === "sPhase" ? t("S-Parameter — Phase", "S-parameters — Phase")
      : key === "attenuation" ? t("Dämpfungsverlauf", "Attenuation response") : t("Phasenverlauf", "Phase response");
    const { page } = sheet(title, 400, key);
    page.frame = { x: 78, y: 96, width: 608, height: 244 };
    const { frame, decorations, curves } = page;
    const line = (target: PlotShape[], x1: number, y1: number, x2: number, y2: number, color: string, dashed = false, width = .6) =>
      target.push({ type: "line", points: [{ x: x1, y: y1 }, { x: x2, y: y2 }], color, dashed, width });
    const label = (x: number, y: number, latex: string, anchor?: "west" | "east", size = 10) =>
      decorations.push({ type: "label", x, y, latex, anchor, size });
    const x = (f: number) => frame.x + frequencyPosition(f, min, max, frequencyScale) * frame.width;
    // Exact reference and mask/band edges retain ideal notches between sweep samples.
    const comparison = wdf ? sweepWdfComparison(analysis, rate, {min,max,points:project.sweep.points}, frequencyScale,
      wdfLandmarks(project), project.wdf?.prewarpFrequency) : undefined;
    const frequencies = comparison ? comparison.map(p => p.frequency)
      : mask ? Array.from({ length: 701 }, (_, i) => frequencyAt(i / 700, min, max, frequencyScale))
      : sweepNetwork(analysis, min, max, project.sweep.points, frequencyScale).map(sample => sample.frequency);
    const extras = [...(mask ? edges.map(edge => edge.frequency) : circuitMarkers), ...(mask?.preview ? [mask.preview.fRef] : []), ...(mask?.showActual ? [analysis.fRef] : [])];
    if (liveBand) extras.push(liveBand.lower, liveBand.upper);
    const comparisonLabel = liveBand ? t("Live-Abstimmung", "Live tuning") : t("Aktuelle Schaltung", "Current circuit");
    const samples = comparison ? frequencies : [...new Set([...frequencies, ...extras.filter(f => f >= min && f <= max)])].sort((a, b) => a - b);
    const sources = comparison ? [
      {analysis,key:"s21" as const,label:"\\mathrm{WDF}",color:green,dashed:false},
      {analysis,key:"s21" as const,label:"\\text{Analog}",color:blue,dashed:true}
    ] : !transmission ? keys.map((key, i) => ({ analysis, key, label: labels[i], color: colors[i], dashed: i >= 2 }))
      : mask ? [
        ...(mask.preview ? [{ analysis: mask.preview, key: "s21" as const, label: `\\text{${t("Entwurfsvorschau", "Design preview")}}`, color: colors[0], dashed: false }] : []),
        ...(mask.showActual ? [{ analysis, key: "s21" as const, label: `\\text{${comparisonLabel}}`, color: colors[1], dashed: true }] : []),
      ] : [{ analysis, key: "s21" as const, label: `S_{21}\\quad\\text{${t("Aktuelle Schaltung", "Current circuit")}}`, color: colors[0], dashed: false }];
    if (!sources.length) throw new Error("No response is available for the selected tolerance plots.");
    const evaluated = new Map([...new Set(comparison ? [] : sources.map(source => source.analysis))].map(network => [network, new Map(samples.map(f => [f, network.evaluate(f)]))]));
    const series = sources.map((source,i) => {
      const values = samples.map((f,j) => {
        const complex = comparison ? comparison[j][i === 0 ? 'wdf' : 'analog'] : evaluated.get(source.analysis)!.get(f)![source.key];
        if (!Number.isFinite(complex.re) || !Number.isFinite(complex.im)) throw new Error("The frequency response exceeds numeric precision.");
        return phase ? validPhase(complex) : transmission ? -decibels(complex, mask && magnitudeScale === "db" ? -Infinity : undefined) : magnitudeScale === "db" ? decibels(complex) : magnitude(complex);
      });
      return phase ? phaseValues(values, phaseMode) : values;
    });
    const values = series.flat();
    const range = mask && !phase ? lossRange(magnitudeScale === "db" ? values : [], mask.spec.stopbandLoss + 20) : { maximum: dbRange, minimum: 0 };
    const maxLoss = range.maximum;
    const axis = phaseAxis(phase ? values : [], phaseMode);
    const y = (value: number) => frame.y + frame.height * (phase ? (axis.upper - value) / (axis.upper - axis.lower)
      : transmission ? (1 - attenuationPosition(value, maxLoss, magnitudeScale)) / (1 - range.minimum / maxLoss)
        : magnitudeScale === "db" ? -value / dbRange : 1 - value);
    label(frame.x, 80, phase ? "\\varphi\\,/\\,{}^\\circ" : transmission
      ? magnitudeScale === "db" ? "A=-20\\log_{10}|S_{21}|\\;/\\;\\mathrm{dB}" : "A=1/|S_{21}|"
      : (magnitudeScale === "db" ? "20\\log_{10}|S_{ij}|\\;/\\;\\mathrm{dB}" : "|S_{ij}|").replace("ij", wdf ? "21" : "ij"), "west", 9);
    if (wdf) label(686,59,`f_s=${frequencyLatex(rate)}`,"east");
    const xCaption = `${mask?.normalized ? `\\Omega=f/f_{\\mathrm{ref}},\\quad f_{\\mathrm{ref}}=${frequencyLatex(reference)}` : "f\\,/\\,\\mathrm{Hz}"}\\quad\\text{${frequencyScale === "log" ? t("logarithmisch", "logarithmic") : "linear"}}`;
    label(frame.x + frame.width / 2, 381, xCaption);
    const ticks = phase ? axis.ticks
      : transmission ? magnitudeScale === "db" ? linearTicks(0, maxLoss) : [1, ...linearTicks(1, attenuationValue(maxLoss, "linear"))].filter((v, i, a) => a.indexOf(v) === i)
        : magnitudeScale === "db" ? Array.from({ length: 6 }, (_, i) => -dbRange * i / 5) : [0, .2, .4, .6, .8, 1];
    for (const tick of ticks) {
      const ordinate = transmission && !phase && magnitudeScale === "linear" ? 20 * Math.log10(tick) : tick;
      line(decorations, frame.x, y(ordinate), frame.x + frame.width, y(ordinate), grid, true);
      label(frame.x - 10, y(ordinate), numericLatex(tick), "east", 9);
    }
    for (const tick of frequencyTicks(min / reference, max / reference, frequencyScale)) {
      line(decorations, x(tick * reference), frame.y, x(tick * reference), frame.y + frame.height, "#e6e9ed");
      label(x(tick * reference), 356, mask?.normalized ? numericLatex(tick) : frequencyLatex(tick), undefined, 9);
    }
    if (mask && !phase) {
      const regions = toleranceRegions(mask.spec, min, max);
      for (const [kind, ranges] of Object.entries(regions)) for (const [start, end] of ranges) {
        const pass = kind === "passband", boundary = y(pass ? mask.spec.passbandLoss : mask.spec.stopbandLoss);
        const upper = pass ? frame.y : boundary, lower = pass ? boundary : frame.y + frame.height;
        curves.push({ type: "rect", x: x(start), y: upper, width: x(end) - x(start), height: lower - upper, color: pass ? "#edf5ee" : "#faedf0" });
        line(curves, x(start), boundary, x(end), boundary, pass ? "#38824d" : "#ae4666", true);
      }
      label(page.width - 34, 80, `\\text{${t("Schattiert ist der unzulässige Bereich", "Shading marks the forbidden region")}}`, "east", 9);
    }
    const markers = mask ? edges.map(edge => edge.frequency) : circuitMarkers;
    for (const f of markers.filter(f => f >= min && f <= max)) line(curves, x(f), frame.y, x(f), frame.y + frame.height, "#a6adb7", true);
    sources.forEach((source, i) => {
      const legendX = frame.x + i * (transmission ? 240 : 130);
      line(decorations, legendX, 59, legendX + 23, 59, source.color, source.dashed, 1.6);
      label(legendX + 30, 59, source.label, "west");
      let segment: Point[] = [], previous: number | null = null;
      const finish = () => { if (segment.length > 1) curves.push({ type: "line", points: segment, color: source.color, dashed: source.dashed, width: 1.4 }); segment = []; };
      for (let j = 0; j < samples.length; j++) {
        const f = samples[j], value = mask && !phase && series[i][j] === Infinity ? maxLoss : series[i][j];
        if (value === null || !Number.isFinite(value)) { finish(); previous = null; continue; }
        if (phase && phaseMode === "wrapped" && previous !== null && Math.abs(value - previous) > 180) finish();
        // Bound off-page coordinates before the renderer clips them (TeX has a finite dimension range).
        segment.push({ x: x(f), y: Math.max(frame.y - 500, Math.min(frame.y + frame.height + 500, y(value))) });
        previous = value;
      }
      finish();
    });
    pages.push(page);
  }
  return pages;
}

export function plotLatex(plot: ExportPlot): string {
  return plotPicture(plot, "tikzpicture");
}

export function plotPicture(plot: ExportPlot, environment: "tikzpicture" | "circuitikz", drawing = ""): string {
  const rgb = (hex: string) => `{rgb,255:red,${parseInt(hex.slice(1, 3), 16)};green,${parseInt(hex.slice(3, 5), 16)};blue,${parseInt(hex.slice(5, 7), 16)}}`;
  const render = (shape: PlotShape) => {
    if (shape.type === "label") {
      const content = shape.maxWidth ? `\\FSfit{${shape.maxWidth}pt}{$\\displaystyle ${shape.latex}$}` : `$${shape.latex}$`;
      return `\\node[anchor=${shape.anchor ?? "center"},inner sep=0pt,font=\\fontsize{${shape.size ?? 10}}{12}\\selectfont] at ${point(shape)} {${content}};`;
    }
    const color = rgb(shape.color);
    if (shape.type === "rect") {
      const style = [`fill=${color}`];
      if (shape.stroke) style.push(`draw=${rgb(shape.stroke)}`, 'line width=1pt');
      if (shape.radius) style.push(`rounded corners=${shape.radius}pt`);
      return `\\path[${style.join(',')}] ${point(shape)} rectangle ${point({ x: shape.x + shape.width, y: shape.y + shape.height })};`;
    }
    // Keep dense sweeps below TeX's input buffer limit and share the boundary point.
    const lines: string[] = [];
    for (let i=0; i<shape.points.length-1; i+=400) {
      const points = shape.points.slice(i,i+401).map(point).join(" -- ");
      lines.push(`\\draw[color=${color},line width=${shape.width ?? .6}pt${shape.dashed ? ",dash pattern=on 4pt off 3pt" : ""}] ${points};`);
    }
    return lines.join("\n");
  };
  const f = plot.frame;
  return [`% Plot: ${plot.key}`, `\\begin{${environment}}[x=1pt,y=-1pt]`,
    `\\path[use as bounding box] (0,0) rectangle (${plot.width},${plot.height});`,
    ...plot.decorations.map(render), "\\begin{scope}",
    `\\clip ${point(f)} rectangle ${point({ x: f.x + f.width, y: f.y + f.height })};`,
    ...plot.curves.map(render), "\\end{scope}", drawing, `\\end{${environment}}`].join("\n");
}
