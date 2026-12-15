import { jsPDF } from "jspdf";
import "svg2pdf.js";
import type { Project } from "./types";
import type { NetworkAnalysis } from "./network";
import { reportPages, type CircuitExportOptions } from "./circuit-export";
import { circuitSvg, plotSvg } from "./circuit-export-svg";
import { type ExportPlot, type ExportPlotContext } from "./export-plots";

/** All drawing, formula layout and PDF serialization run locally; there is no compilation service. */
export async function circuitPdf(project: Project, options: CircuitExportOptions, analysis?: NetworkAnalysis | null, plotContext?: ExportPlotContext): Promise<Blob> {
  const pages = [circuitSvg(project, options), ...reportPages(project, options, analysis, plotContext).map(plotSvg)];
  return vectorPdf(project.name, pages, "Circuit, component list, matrices and selected response plots");
}

export function digitalPdf(name: string, plots: ExportPlot[]) {
  return vectorPdf(name, plots.map(plotSvg), "Digital filter, signal flow, frequency response and coefficients");
}

async function vectorPdf(title: string, pages: ReturnType<typeof plotSvg>[], subject: string) {
  const dimensions = (page: typeof pages[number]) => {
    const scale = Math.min(1, 14000 / Math.max(page.width, page.height));
    return { width: page.width * scale, height: page.height * scale };
  };
  const first = dimensions(pages[0]);
  const pdf = new jsPDF({ unit: "pt", format: [first.width, first.height], orientation: first.width > first.height ? "landscape" : "portrait", compress: true });
  pdf.setProperties({ title, creator: "Filterstudio", subject });
  for (const [i, page] of pages.entries()) {
    const { width, height } = dimensions(page);
    if (i) pdf.addPage([width, height], width > height ? "landscape" : "portrait");
    const svg = new DOMParser().parseFromString(page.source, "image/svg+xml").documentElement;
    if (svg.querySelector("parsererror")) throw new Error("Unable to render the diagram.");
    await pdf.svg(svg, { x: 0, y: 0, width, height });
  }
  return pdf.output("blob");
}
