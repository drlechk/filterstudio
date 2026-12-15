import { texNumber as num } from './digital-format';
import { graphTransfer } from './digital-formulas';
import { responseSheets } from './digital-export';
import { sheet, precise, blue, green, red, grid, ink, type Point } from './export-sheet';
import type { ExportPlotContext } from './export-plots';
import { magnitude, decibels, type Complex } from './network';
import { frequencyAt, lossRange, signalLimits } from './plot-scales';
import type { Graph } from './playground';
import { analyzeGraph, graphError } from './playground-analysis';
import { blockHeight, blockWidth, routeGraph, straightenGraph } from './playground-layout';
import { signalWireGeometry } from './signal-routing';

export type PlaygroundScales = Pick<ExportPlotContext, 'frequencyScale' | 'magnitudeScale' | 'phaseMode' | 'dbRange'>;
type Analysis = ReturnType<typeof analyzeGraph>;
type Translate = (de: string, en: string) => string;
const tex = String.raw;

function graphSheet(graph: Graph, t: Translate, data?: Analysis, error?: string) {
  // Preserve manual positions whenever possible. Older projects can be off-grid.
  const route = (g: Graph) => {
    try { return routeGraph(g); } catch { return []; }
  };
  let routes = route(graph);
  if (routes.length !== graph.links.length || (!graph.links.length && graph.blocks.some(b => Math.abs(b.x) + Math.abs(b.y) > 20000))) {
    graph = straightenGraph(graph);
    routes = route(graph);
    if (routes.length !== graph.links.length)
      throw Error(t('Leitungen konnten nicht verlegt werden.', 'Could not route all wires.'));
  }
  const { segments, junctions } = signalWireGeometry(routes);
  const corners = graph.blocks.flatMap(b => [b, { x: b.x + blockWidth, y: b.y + blockHeight }])
    .concat(segments.flatMap(s => [s.start, s.end]));
  const left = Math.min(...corners.map(p => p.x)), top = Math.min(...corners.map(p => p.y));
  const scale = .6;
  const w = scale * (Math.max(...corners.map(p => p.x)) - left);
  const h = scale * (Math.max(...corners.map(p => p.y)) - top);
  const width = Math.max(720, w + 64), height = Math.max(304, h + 196);
  const { page, label, path, arrow } = sheet('Digital Playground  —  ' + t('Signalflussgraph', 'Signal-flow graph'), height, 'digital', width);
  const x = (v: number) => (width - w) / 2 + scale * (v - left);
  const y = (v: number) => (height - h) / 2 + scale * (v - top);
  label(22, 65, tex`f_s=${precise(graph.rate)}\,\mathrm{Hz}`, 12, 'west');
  if (data?.unused) label(width - 22, 65, tex`\text{${data.unused} ${t('Blöcke außerhalb des Ausgangspfads', 'blocks outside the output path')}}`, 10, 'east');

  for (const { start, end, gaps, bridges } of segments) {
    let points: Point[] = [[x(start.x), y(start.y)]];
    for (const p of bridges.sort((a,b) => a.x-b.x)) {
      points.push([x(p.x)-3, y(p.y)], [x(p.x)-2, y(p.y)-2.5], [x(p.x)+2, y(p.y)-2.5], [x(p.x)+3, y(p.y)]);
    }
    for (const p of gaps.sort((a,b) => a.y-b.y)) {
      points.push([x(p.x), y(p.y)-4]);
      path(points);
      points = [[x(p.x), y(p.y)+4]];
    }
    path([...points, [x(end.x), y(end.y)]]);
  }
  for (const p of junctions) page.decorations.push({ type: 'rect', x: x(p.x)-2.4, y: y(p.y)-2.4,
    width: 4.8, height: 4.8, radius: 2.4, color: ink });
  for (const { points } of routes) {
    const end = points.at(-1)!;
    arrow([x(end.x)-6, y(end.y)], [x(end.x), y(end.y)]);
  }
  const symbols = { in: 'x[n]', out: 'y[n]', delay: 'z^{-1}', add: '+', subtract: '-', multiply: '\\times', divide: '\\div' };
  for (const b of graph.blocks) {
    const bx = x(b.x), by = y(b.y), bw = blockWidth * scale, bh = blockHeight * scale;
    page.decorations.push({ type: 'rect', x: bx, y: by, width: bw, height: bh, radius: 4, color: '#e4f3ef', stroke: green });
    const factor = b.type === 'multiply' || b.type === 'divide' ? '\\;' + precise(b.factor) : '';
    label(bx+bw/2, by+bh/2, symbols[b.type] + factor, 13, undefined, bw-8);
    if (b.type === 'add' || b.type === 'subtract') {
      label(bx+8, by+bh/2, '+', 9);
      label(bx+8, by+bh*5/6, symbols[b.type], 9);
    }
  }
  let formula = data && graphTransfer(data);
  if (data && formula && formula.length >= 170) formula = tex`H(z)=\frac{\sum_{k=0}^{${data.num.length-1}} b_k z^{-k}}{\sum_{k=0}^{${data.den.length-1}} a_k z^{-k}}`;
  label(width/2, height-48, formula ?? tex`\text{${error}}`, data ? 15 : 12, undefined, width-48);
  return page;
}

function rootsSheet({ poles, zeros, num: b, den: a }: Analysis, t: Translate) {
  const title = t('Pole, Nullstellen und Koeffizienten', 'Poles, zeros and coefficients');
  const { page, path, label } = sheet(title, Math.max(400, 114 + 18*b.length));
  const maxPole = Math.max(0, ...poles.map(magnitude));
  const scale = 84 / Math.max(1, maxPole, ...zeros.map(magnitude));
  const circle = (cx: number, cy: number, r: number, color: string) =>
    path(Array.from({ length: 81 }, (_, i) => [cx+r*Math.cos(i*Math.PI/40), cy+r*Math.sin(i*Math.PI/40)]), color, 1.2);
  path([[22,200],[220,200]], grid);
  path([[121,98],[121,302]], grid);
  label(220,188,'\\Re',10);
  label(136,98,'\\Im',10);
  circle(121,200,scale,ink);
  for (const z of zeros) circle(121+scale*z.re,200-scale*z.im,5,blue);
  for (const p of poles) {
    const x = 121+scale*p.re, y = 200-scale*p.im;
    path([[x-4,y-4],[x+4,y+4]],red,1.8);
    path([[x-4,y+4],[x+4,y-4]],red,1.8);
  }
  label(121,332,!poles.length ? '|z|=1' : tex`|z|=1\qquad\max |p|=${num(maxPole)}`);
  label(121,358,tex`\text{${maxPole < 1 ? t('Stabil','Stable') : t('Nicht BIBO-stabil','Not BIBO stable')}}`);
  const coordinate = ({ re, im }: Complex) => num(re) + (im ? (im > 0 ? '+' : '') + num(im) + 'j' : '');
  const columns = [313, 407, 515, 638];
  ['k', 'b_k', 'a_k', '\\times\\;p_{k+1}', '\\circ\\;z_{k+1}'].forEach((value,i) =>
    label(i ? columns[i-1] : 250, 65, value));
  path([[236,77],[698,77]],green);
  b.forEach((value,k) => {
    const y = 92 + k*18;
    label(250, y, String(k), 10);
    [precise(value), precise(a[k]), poles[k] && coordinate(poles[k]), zeros[k] && coordinate(zeros[k])]
      .forEach((v,i) => { if (v) label(columns[i], y, v, 10, undefined, i < 2 ? 88 : 118); });
  });
  return page;
}

function impulseSheet(values: number[], t: Translate) {
  const { page, label, path } = sheet(t('Impulsantwort', 'Impulse response'));
  const low = Math.min(0,...values), high = Math.max(0,...values);
  // Normalize before subtraction so divergent feedback cannot overflow the axis span.
  const scale = Math.max(-low, high);
  const y = (v: number) => scale ? 80 + 258 * (high/scale - v/scale) / (high/scale - low/scale) : 209;
  label(80,60,'h[n]');
  for (const value of new Set([low,0,high])) {
    path([[80,y(value)],[690,y(value)]], value ? grid : ink);
    if (!value || Math.abs(y(value)-y(0)) > 12) label(70,y(value),num(value),9,'east',58);
  }
  values.forEach((v,i) => {
    const x = 80 + 610*i / Math.max(1,values.length-1);
    path([[x,y(0)],[x,y(v)]],green,1.2);
    path([[x-1.4,y(v)],[x+1.4,y(v)]],green,2.6);
    if ((i % 16 === 0 && i < values.length-5) || i === values.length-1) label(x,355,String(i),9);
  });
  label(385,380,'n');
  return page;
}

export function playgroundPages(graph: Graph, language: 'de' | 'en', {
  frequencyScale = 'linear', magnitudeScale = 'db', phaseMode = 'unwrapped', dbRange,
}: PlaygroundScales = {}) {
  const t: Translate = (de,en) => language === 'de' ? de : en;
  let data: Analysis;
  try { data = analyzeGraph(graph); }
  catch (error) { return [graphSheet(graph, t, undefined, graphError((error as Error).message, t))]; }
  const min = frequencyScale === 'linear' ? 0 : graph.rate/20000, max = graph.rate/2;
  const samples = Array.from({ length: 1201 }, (_,i) => frequencyAt(i/1200,min,max,frequencyScale));
  const response = samples.map(data.transfer);
  const { top, linearTop } = signalLimits(response.map(magnitude));
  const bounds = magnitudeScale === 'db'
    ? { lower: -(dbRange || lossRange(response.map(v => -decibels(v, -Infinity))).maximum), upper: top }
    : { lower: 0, upper: linearTop };
  return [graphSheet(graph,t,data),
    ...responseSheets({ samples, response, min, max, frequencyScale, magnitudeScale, phaseMode, bounds }, t),
    impulseSheet(data.impulse,t), rootsSheet(data,t)];
}
