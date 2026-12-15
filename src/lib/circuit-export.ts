import type { NetworkAnalysis } from "./network";
import { orderedSections } from "./project";
import { initialComponentUnit, formatComponentValue } from "./component-units";
import type { ComponentPrecision, Project, Section } from "./types";
import type { CircuitSymbols, Language } from "./preference-storage";
import { sheet, grid, escapeLatexText, precise, tablePages, type Sheet } from "./export-sheet";
import { wdfPages } from "./wdf-export";
import { exportPlots, plotLatex, plotPicture, frequencyLatex, type ExportPlotContext, type ExportPlotSelection } from "./export-plots";

export type CircuitExportOptions = {
  symbols: CircuitSymbols;
  matrices: "none" | "typeset" | "source";
  includeSourceAndLoad?: boolean;
  plots?: ExportPlotSelection;
  wdf?: boolean;
  reference?: { family: string; title: string; order: number; matches: boolean; formulas: string[] };
  language?: Language;
};
export type Point = { x: number; y: number };
export type DrawingItem =
  | { type: "wire"; points: Point[]; muted?: boolean }
  | { type: "element"; kind: "R" | "L" | "C" | "sV"; from: Point; to: Point; muted?: boolean }
  | { type: "terminal"; at: Point }
  | { type: "junction"; at: Point }
  | { type: "label"; at: Point; latex: string; anchor: "center" | "west" | "east"; muted?: boolean; maxWidth?: number };
export type CircuitDrawing = { items: DrawingItem[]; width: number; bottom: number; top: number };
export type MatrixExportBlock = { title: string; formulas: string[]; count?: number; index?: number };
export type ComponentListEntry = { reference: string; description: string; value: string };

export { escapeLatexText } from "./export-sheet";

function valueLatex(value: number, kind: "R" | "L" | "C", precision: ComponentPrecision): string {
  const unit = initialComponentUnit(kind, value);
  const [mantissa, exponent] = formatComponentValue(value, unit.scale, "en", precision).split(/e/i);
  const numeric = exponent === undefined ? mantissa : `${mantissa}\\cdot 10^{${Number(exponent)}}`;
  const symbol = unit.symbol.replace("µ", "\\mu ").replace("Ω", "\\Omega ");
  return `${numeric}\\,\\mathrm{${symbol}}`;
}

const sectionName = (section: Section, index: number) => section.label
  ? `\\text{${escapeLatexText(section.label)}}` : `${section.kind}_{${index + 1}}`;

/** References match the drawing; LC blocks contribute one row for each physical component. */
export function componentListEntries(project: Project, { includeSourceAndLoad = true, language = "en" }: Pick<CircuitExportOptions, "includeSourceAndLoad" | "language"> = {}): ComponentListEntry[] {
  const precision = project.componentPrecision ?? 4;
  const entries: ComponentListEntry[] = [];
  if (includeSourceAndLoad) entries.push({ reference: "R_1", description: language === "de" ? "\\text{Quelle}" : "\\text{Source}", value: valueLatex(project.settings.impedance, "R", precision) });
  orderedSections(project.nodes, project.wires).forEach((section, index) => {
    const name = sectionName(section, index);
    const branch = section.connection === "series"
      ? (language === "de" ? "Serienzweig" : "Series branch")
      : (language === "de" ? "Querzweig" : "Shunt branch");
    if (section.kind === "LC") {
      const description = `${name}\\; (\\text{${branch}})`;
      entries.push({ reference: `L_{${index + 1}}`, description, value: valueLatex(section.value, "L", precision) });
      entries.push({ reference: `C_{${index + 1}}`, description, value: valueLatex(section.value2!, "C", precision) });
    } else entries.push({ reference: name, description: `\\text{${branch}}`, value: valueLatex(section.value, section.kind, precision) });
  });
  if (includeSourceAndLoad) entries.push({ reference: "R_2", description: language === "de" ? "\\text{Last}" : "\\text{Load}", value: valueLatex(project.z2, "R", precision) });
  return entries;
}

/** A tidy ladder layout follows electrical connection order, independently of canvas positions. */
export function circuitDrawing(project: Project, { includeSourceAndLoad = true, includeValues = true }: Pick<CircuitExportOptions, "includeSourceAndLoad"> & { includeValues?: boolean } = {}): CircuitDrawing {
  const sections = orderedSections(project.nodes, project.wires);
  const precision = project.componentPrecision ?? 4;
  const items: DrawingItem[] = [];
  const at = (x: number, y: number): Point => ({ x, y });
  const wire = (points: Point[], muted = false) => items.push({ type: "wire", points, muted });
  const element = (kind: "R" | "L" | "C" | "sV", from: Point, to: Point, muted = false) => items.push({ type: "element", kind, from, to, muted });
  const label = (x: number, y: number, latex: string, anchor: "center" | "west" | "east" = "center", muted = false, maxWidth?: number) =>
    items.push({ type: "label", at: at(x, y), latex, anchor, muted, maxWidth });
  const componentLabel = (name: string, value: number, kind: "R" | "L" | "C") =>
    includeValues ? `${name}=${valueLatex(value, kind, precision)}` : name;
  const bottom = -4;
  // Reference-only schematics share a compact grid with a separate value list.
  const spacing = includeValues ? 1 : .5;
  const input = includeSourceAndLoad ? 3 * spacing : 0;
  if (includeSourceAndLoad) {
    element("sV", at(0, bottom), at(0, 0), true);
    label(-.65, -2, "V_s", "east", true);
    element("R", at(0, 0), at(input, 0), true);
    label(input / 2, .65, componentLabel("R_1", project.settings.impedance, "R"), "center", true);
  }
  items.push({ type: "terminal", at: at(input, 0) }, { type: "terminal", at: at(input, bottom) });
  label(input, 1.25, "\\text{Port 1}");
  let x = input + spacing;
  wire([at(input, 0), at(x, 0)]);
  sections.forEach((section, index) => {
    const i = index + 1;
    const name = sectionName(section, index);
    const value = (kind: "R" | "L" | "C", number: number) => componentLabel(`${kind}_{${i}}`, number, kind);
    // Extra room for resonator branches and full-precision labels.
    const baseWidth = (section.kind === "LC" ? 7 : 4.5) * spacing;
    const width = Math.max(baseWidth, (section.label?.length ?? 0) * .17 + 1, includeValues && (precision === "full" || precision > 8) ? 7 : 0);
    const end = x + width, center = (x + end) / 2;
    const shunt = section.connection === "shunt";
    if (shunt) {
      wire([at(x, 0), at(end, 0)]);
      items.push({ type: "junction", at: at(center, 0) }, { type: "junction", at: at(center, bottom) });
    }
    if (section.kind !== "LC") {
      element(section.kind, shunt ? at(center, 0) : at(x, 0), shunt ? at(center, bottom) : at(end, 0));
      label(shunt ? center + .65 : center, shunt ? -2 : .65,
        componentLabel(name, section.value, section.kind), shunt ? "west" : "center", false,
        shunt ? width / 2 - .65 : width - .15);
    } else {
      label(center, 1.65, name, "center", false, width - .15);
      if (section.resonator === "series") {
        element("L", shunt ? at(center, 0) : at(x, 0), shunt ? at(center, -2) : at(center, 0));
        element("C", shunt ? at(center, -2) : at(center, 0), shunt ? at(center, bottom) : at(end, 0));
        label(shunt ? center + .65 : (x + center) / 2, shunt ? -1 : .65, value("L", section.value), shunt ? "west" : "center");
        label(shunt ? center + .65 : (center + end) / 2, shunt ? -3 : .65, value("C", section.value2!), shunt ? "west" : "center");
      } else if (shunt) {
        wire([at(center, 0), at(center, -.6), at(center - .65, -.6)]);
        wire([at(center, -.6), at(center + .65, -.6)]);
        wire([at(center - .65, -3.4), at(center + .65, -3.4)]);
        wire([at(center, -3.4), at(center, bottom)]);
        element("L", at(center - .65, -.6), at(center - .65, -3.4));
        element("C", at(center + .65, -.6), at(center + .65, -3.4));
        label(center - 1.1, -2, value("L", section.value), "east");
        label(center + 1.1, -2, value("C", section.value2!), "west");
      } else {
        wire([at(x, 0), at(x + .5, 0)]);
        wire([at(x + .5, -.6), at(x + .5, .6)]);
        wire([at(end - .5, -.6), at(end - .5, .6)]);
        wire([at(end - .5, 0), at(end, 0)]);
        element("L", at(x + .5, .6), at(end - .5, .6));
        element("C", at(x + .5, -.6), at(end - .5, -.6));
        label(center, 1.1, value("L", section.value));
        label(center, -1.15, value("C", section.value2!));
      }
    }
    x = end;
  });
  const output = x + spacing, load = output + 2 * spacing;
  wire([at(x, 0), at(output, 0)]);
  wire([at(input, bottom), at(output, bottom)]);
  if (includeSourceAndLoad) {
    wire([at(0, bottom), at(input, bottom)], true);
    wire([at(output, 0), at(load, 0)], true);
    wire([at(output, bottom), at(load, bottom)], true);
    element("R", at(load, 0), at(load, bottom), true);
    label(load + .65, -2, componentLabel("R_2", project.z2, "R"), "west", true);
  }
  items.push({ type: "terminal", at: at(output, 0) }, { type: "terminal", at: at(output, bottom) });
  label(output, 1.25, "\\text{Port 2}");
  return { items, width: includeSourceAndLoad ? load : output, bottom, top: 2.1 };
}

const tex = String.raw;

function matrixStrip(s: Sheet, count: number, y: number, selected?: number) {
  if (!count) return;
  const mid = selected ?? Math.floor(count / 2);
  const indices = Array.from({length: count}, (_, i) => i)
    .filter(i => count <= 10 || i < 2 || i >= count-2 || Math.abs(i-mid) <= 1);
  const slots = indices.flatMap((v,i) => i && v > indices[i-1]+1 ? [-1,v] : [v]);
  const step = Math.min(87, 600/slots.length);
  const start = (s.page.width-step*(slots.length-1))/2;
  s.label(start-51,y,'1');
  slots.forEach((v,i) => {
    const x = start + step*i;
    s.arrow([x-(i ? step-20 : 42),y],[x-20,y]);
    if (v === -1) s.label(x,y,'\\cdots');
    else s.box(x,y,`M_{${v+1}}`,40,v===selected);
  });
  const last = start + step*(slots.length-1);
  s.arrow([last+20,y],[last+42,y]);
  s.label(last+51,y,'2');
}

/** Coordinates are shared by native CircuiTikZ elements and SVG symbols. */
export function circuitSheet(project: Project, options: CircuitExportOptions) {
  const drawing = circuitDrawing(project, {...options, includeValues:false});
  const count = orderedSections(project.nodes,project.wires).length;
  const de = options.language === 'de';
  const span = drawing.width + 4;
  const width = Math.max(720, Math.min(13000, Math.ceil(span*25)));
  const unit = Math.min(34,(width-48)/span);
  const reference = options.reference?.matches ? options.reference : undefined;
  const title = reference ? escapeLatexText(reference.title) : de ? 'Schaltung' : 'Circuit';
  const matrices = options.matrices === 'typeset';
  const s = sheet('Analog  —  '+title,matrices ? 400 : 320,'analog',width);
  const center = width/2;
  s.label(width-22,23,tex`${count}\;\text{${de ? count === 1 ? 'Zweitor' : 'Zweitore' : count === 1 ? 'Two-port' : 'Two-ports'}}`,11,'east');
  const parameters = reference ? [tex`N=${reference.order}`,tex`f_0=${frequencyLatex(project.settings.cutoff)}`] : [];
  if (options.includeSourceAndLoad !== false) {
    const precision = project.componentPrecision ?? 4;
    parameters.push(tex`R_1=${valueLatex(project.settings.impedance,'R',precision)}`,tex`R_2=${valueLatex(project.z2,'R',precision)}`);
  }
  if (parameters.length) s.label(center,68,parameters.join('\\qquad '),12,undefined,width-48);
  if (matrices) {
    matrixStrip(s,count,324);
    s.label(center,367,count ? tex`\mathbf M(p)=\prod_{k=1}^{${count}}\mathbf M_k(p)` : '\\mathbf M(p)=\\mathbf I',14);
  }
  // The return wire lies four units below the upper rail, labels up to 1.65 above.
  return { page:s.page, drawing, unit, left:center-drawing.width*unit/2, top:190-unit };
}

export function componentPages(project: Project, options: CircuitExportOptions) {
  const de = options.language === 'de';
  return tablePages(de ? 'Analog  —  Bauteilliste' : 'Analog  —  Component list',
    de ? ['Bauteil','Zuordnung','Wert'] : ['Component','Location','Value'], [182,256,238],
    componentListEntries(project, options).map(e => [e.reference,e.description,e.value]), 'components',
    de ? 'Keine Bauteile.' : 'No components.');
}

export function matrixExportBlocks(analysis: NetworkAnalysis, sections: Section[], options?: CircuitExportOptions): MatrixExportBlock[] {
  const de = options?.language === 'de';
  const count = sections.length;
  const { latex, fRef } = analysis;
  const reference = options?.reference;
  const blocks: MatrixExportBlock[] = [
    { title: de ? 'Analog  —  Kettenmatrix' : 'Analog  —  Chain matrix', count,
      formulas: [tex`p=\frac{s}{2\pi f_0}\qquad f_0=${precise(fRef)}\,\mathrm{Hz}`,latex.abcd,latex.abcdDenominator,...Object.values(latex.abcdEntries)] },
    ...analysis.sectionDerivations.map((derivation,i) => ({
      title: `${de ? 'Zweitor' : 'Two-port'} ${i+1} / ${count}  —  ${sections[i].label || sections[i].kind+(i+1)}`,
      count, index:i, formulas:derivation.groups.flat(),
    })),
  ];
  if (reference) {
    blocks.push(
      { title: de ? 'Analog  —  Streumatrix' : 'Analog  —  Scattering matrix',
        formulas:[latex.s,...Object.values(latex.numerators),latex.denominator] },
      { title: de ? 'Analog  —  Charakteristische Funktion' : 'Analog  —  Characteristic function',
        formulas:[latex.characteristic,...(latex.characteristicResponse ? [latex.characteristicResponse] : [])] },
    );
    if (reference.formulas.length) blocks.push(
      { title: (de ? 'Entwurfsreferenz  —  ' : 'Design reference  —  ')+reference.family,
        formulas: [tex`\text{${reference.matches
          ? de ? 'Die Schaltung entspricht dem Prototyp.' : 'The circuit matches the prototype.'
          : de ? 'Schaltung oder Torimpedanzen weichen vom Prototyp ab.' : 'Circuit or port impedances differ from the prototype.'}}`,...reference.formulas] },
    );
  }
  return blocks;
}

export function matrixSheet(block: MatrixExportBlock) {
  const start = block.count ? 110 : 58;
  const heights = block.formulas.map(f => f.includes('\\begin{gathered}') ? (f.split('\\\\').length*20+33)
    : /\\frac|matrix\}/.test(f) ? 67 : 41);
  const content = heights.reduce((a,b) => a+b,0);
  const s = sheet(escapeLatexText(block.title),Math.max(300,start+content+20),'analog');
  if (block.count) matrixStrip(s,block.count,75,block.index);
  let y = start+(s.page.height-start-content-20)/2;
  block.formulas.forEach((formula,i) => {
    if (!i) s.page.decorations.push({type:'rect',x:22,y,width:676,height:heights[i],color:'#edf6f3'});
    s.label(360,y+heights[i]/2,formula,i ? 12 : 14,undefined,650);
    y += heights[i];
    if (i+1 < heights.length) s.path([[22,y],[698,y]],grid,.55);
  });
  return s.page;
}

export function reportPages(project: Project, options: CircuitExportOptions, analysis?: NetworkAnalysis | null, context?: ExportPlotContext) {
  const matrices = options.matrices === 'typeset';
  if (matrices && !analysis) throw Error('Matrix analysis is required for this export.');
  return [
    ...componentPages(project, options),
    ...(options.wdf ? wdfPages(project,options.language) : []),
    ...(matrices ? matrixExportBlocks(analysis!,orderedSections(project.nodes,project.wires),options).map(matrixSheet) : []),
    ...exportPlots(project,options.plots,analysis,{language:options.language,...context}),
  ];
}

export function circuitLatex(project: Project, options: CircuitExportOptions, analysis?: NetworkAnalysis | null, plotContext?: ExportPlotContext): string {
  if (options.matrices !== "none" && !analysis) throw new Error("Matrix analysis is required for this export.");
  const { drawing, page, unit, left, top } = circuitSheet(project,options);
  const point = ({ x, y }: Point) => `(${Number((left+x*unit).toFixed(4))},${Number((top-y*unit).toFixed(4))})`;
  const circuit = drawing.items.map(item => {
    const color = "muted" in item && item.muted ? "FSmuted" : "FSink";
    if (item.type === "wire") return `\\draw[${color}] ${item.points.map(point).join(" -- ")};`;
    if (item.type === "element") return `\\draw[${color}] ${point(item.from)} to[${item.kind}] ${point(item.to)};`;
    if (item.type === "terminal") return `\\draw[FSink,fill=white] ${point(item.at)} circle[radius=${.065*unit}pt];`;
    if (item.type === "junction") return `\\fill[FSink] ${point(item.at)} circle[radius=${.035*unit}pt];`;
    const text = item.maxWidth ? tex`\FSfit{${item.maxWidth*unit}pt}{$${item.latex}$}` : `$${item.latex}$`;
    return tex`\node[anchor=${item.anchor},inner sep=0pt,text=${color},font=\fontsize{${Math.min(11,unit*.36)}}{12}\selectfont] at ${point(item.at)} {${text}};`;
  });
  const appendix = options.matrices === 'source' ? matrixExportBlocks(analysis!, orderedSections(project.nodes,project.wires), options)
    .map(block => plotLatex(matrixSheet(block))).join('\n').split('\n').map(line => '% '+line) : [];
  return [
    "% Filterstudio - standalone circuit diagram; compile with pdfLaTeX or LuaLaTeX.",
    "% Source and load represent the port reference impedances, not extra filter sections.",
    tex`\documentclass[border=8pt,multi={circuitikz,tikzpicture}]{standalone}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{textcomp,amsmath,amssymb,graphicx}
\usepackage[${options.symbols}]{circuitikz}
\definecolor{FSink}{HTML}{334957}
\definecolor{FSmuted}{HTML}{73838C}
\newsavebox{\FSbox}
\newcommand{\FSfit}[2]{\sbox{\FSbox}{#2}\ifdim\wd\FSbox>#1\resizebox{#1}{!}{\usebox{\FSbox}}\else\usebox{\FSbox}\fi}
\begin{document}`,
    plotPicture(page,'circuitikz',[tex`\ctikzset{bipoles/length=${unit*1.35}pt}`,...circuit].join('\n')),
    ...reportPages(project,options,analysis,plotContext).map(p => p.key === 'components'
      ? plotPicture(p,'circuitikz') : plotLatex(p)),
    ...appendix,
    "\\end{document}", "",
  ].join("\n");
}
