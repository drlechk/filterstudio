import { sheet, precise, ink, green, red, blue, grid, type Point, type Sheet } from './export-sheet';
import { bandDesign, designDigital, digitalReference, digitalResponse, firKernel, type DigitalModel } from './digital';
import { difference, transfer } from './digital-formulas';
import { texNumber as num } from './digital-format';
import { biquadRoots } from './biquad';
import { frequencyLatex, plotLatex, type ExportPlot } from './export-plots';
import { frequencyAt, frequencyPosition, frequencyTicks, linearTicks, type FrequencyScale, type MagnitudeScale } from './plot-scales';
import { phaseValues, validPhase, phaseAxis, type PhaseMode } from './phase';
import { toleranceRegions } from './tolerance';
import type { Complex } from './network';
import type { DigitalDesign } from './types';

export type DigitalExport = {
  design: DigitalDesign;
  min?: number; max?: number; frequencyScale?: FrequencyScale;
  magnitudeScale?: MagnitudeScale; phaseMode?: PhaseMode; status?: string;
};
type Translate = (de: string, en: string) => string;
const tex = String.raw;
function cascade({ label, arrow, box }: Sheet, count: number, y: number, selected?: number) {
  const step = Math.min(92, 580 / count);
  let x = 360 - (count - 1) * step / 2;
  label(x - 70, y, 'x[n]');
  for (let k = 0; k < count; k++, x += step) {
    arrow([x - (k ? step - 18 : 54), y], [x - 18, y]);
    box(x, y, `H_{${k + 1}}`, 36, k === selected);
  }
  arrow([x-step+18,y],[x-step+54,y]);
  label(x-step+70,y,'y[n]');
}

function section(row: number[], index: number, count: number, t: Translate) {
  const s = sheet(`Biquad ${index+1} / ${count}  —  ${t('Direktform II, transponiert','Transposed direct form II')}`, 456);
  const { box, path, arrow, label } = s;
  cascade(s, count, 73, index);
  label(36, 124, index ? `v_{${index}}[n]` : 'x[n]');
  label(408, 124, index+1 === count ? 'y[n]' : `v_{${index+1}}[n]`);
  path([[56,124],[74,124],[74,284]]);
  arrow([232,124],[389,124]);
  path([[366,124],[366,284]]);
  for (let j = 0; j < 3; j++) {
    const y = 124 + j*80;
    box(140,y,`b_{${j}}`);
    arrow([74,y],[118,y]);
    arrow([162,y],[208,y]);
    box(220,y,'+',24);
    if (j) {
      box(300,y,`-a_{${j}}`);
      arrow([366,y],[322,y]);
      arrow([278,y],[232,y]);
      box(220,y-40,'z^{-1}');
      arrow([220,y-12],[220,y-28]);
      arrow([220,y-52],[220,y-68]);
    }
  }
  const { poles, zeros } = biquadRoots(row);
  const circle = (x: number, y: number, r: number, color: string) =>
    path(Array.from({ length: 81 }, (_, i) => [x+r*Math.cos(i*Math.PI/40), y+r*Math.sin(i*Math.PI/40)]), color, 1.2);
  path([[464,184],[668,184]], grid);
  path([[566,82],[566,286]], grid);
  const scale = 80 / Math.max(1, ...[...poles,...zeros].map(p => Math.hypot(p.re,p.im)));
  circle(566,184,scale,ink);
  label(680,184,'\\Re',10);
  label(579,90,'\\Im',9);
  for (const [j, roots] of [poles, zeros].entries()) {
    for (const { re, im } of roots) {
      const x = 566+scale*re, y = 184-scale*im;
      if (j) circle(x,y,4,blue);
      else {
        path([[x-4,y-4],[x+4,y+4]],red,1.8);
        path([[x-4,y+4],[x+4,y-4]],red,1.8);
      }
    }
    const coords = roots.map(({ re, im }) => num(re) + (im ? (im > 0 ? '+' : '') + num(im) + 'j' : ''));
    if (roots.length) label(566, 289+j*16, (j ? roots.length === 1 ? 'z' : '\\circ\\;z_{1,2}' : '\\times\\;p_{1,2}') + '\\approx ' + coords.join(',\\;'), 9);
  }
  label(360,340,transfer(row,index),13);
  label(360,384,difference(row,index,count).replace('&',''),10);
  row.forEach((v,i) => label(128 + (i % 3)*232,416 + Math.floor(i/3)*18,
    `${i < 3 ? 'b' : 'a'}_{${i < 3 ? i : i-2}}=${precise(v)}`,10));
  return s.page;
}

function overview({ design: d, status }: DigitalExport, model: DigitalModel, t: Translate) {
  const name = d.manual ? t('Manuell','Manual') : { lowpass: t('Tiefpass','Low-pass'), highpass: t('Hochpass','High-pass'),
    bandpass: t('Bandpass','Band-pass'), bandstop: t('Bandsperre','Band-stop') }[d.response];
  const s = sheet(`${d.kind}  —  ${name}  —  ${t('Signalflussgraph','Signal-flow graph')}${status ? '  (' + status + ')' : ''}`);
  const { label, arrow, box } = s;
  const order = 'sections' in model ? 2 * model.sections.length : model.taps.length-1;
  if (d.manual) label(360,67,tex`K=${d.manual.length}\qquad f_s=${num(d.sampleRate)}\,\mathrm{Hz}`,13);
  else label(360,67,tex`N=${order}\qquad f_s=${num(d.sampleRate)}\,\mathrm{Hz}\qquad f_c=${num(d.cutoff)}${bandDesign(d) ? ',\\;' + num(d.upper) : ''}\,\mathrm{Hz}`,13);
  if ('sections' in model) {
    const k = model.sections.length;
    cascade(s,k,132);
    const method = bandDesign(d) && d.bandMethod !== 'butterworth' ? t('Gleiche Bandstufen','Repeated band sections') : 'Butterworth';
    if (!d.manual) label(360,192,tex`\text{${method}}\qquad K=N/2=${k}\quad\text{${t('Stufen zweiter Ordnung','second-order sections')}}`,13);
    label(360,250,tex`H(z)=\prod_{k=1}^{${k}}H_k(z)=\prod_{k=1}^{${k}}\frac{b_{0,k}+b_{1,k}z^{-1}+b_{2,k}z^{-2}}{1+a_{1,k}z^{-1}+a_{2,k}z^{-2}}`,16);
    label(360,310,tex`v_0[n]=x[n]\qquad v_{${k}}[n]=y[n]`);
  } else {
    const indices = order <= 4 ? model.taps.map((_,i) => i) : [0,1,Math.floor(order/2),order-1,order];
    const step = 550 / Math.max(1,indices.length-1);
    label(32,119,'x[n]');
    arrow([50,119],[85,119]);
    indices.forEach((tap,i) => {
      const x = 85 + step*i;
      if (i) {
        const mid = x-step/2, gap = tap-indices[i-1];
        arrow([x-step,119],[mid-22,119]);
        box(mid,119,`z^{-${gap}}`);
        arrow([mid+22,119],[x,119]);
        box(x,221,'+',24);
        if (gap > 1) label(mid,207,'\\cdots');
        arrow([x-step+(i===1 ? 0 : 12),221],[x-12,221]);
      }
      arrow([x,119],[x,157]);
      box(x,169,`h[${tap}]`,64);
      arrow([x,181],[x,i ? 209 : 221]);
    });
    arrow([order ? 647 : 85,221],[668,221]);
    label(687,221,'y[n]');
    label(360,270,tex`H(z)=\sum_{n=0}^{${order}} h[n]z^{-n}\qquad y[n]=\sum_{k=0}^{${order}}h[k]x[n-k]`,14);
    if (d.manual) cascade(s,d.manual.length,322);
    else label(360,315,tex`\text{${d.window}}\qquad L=${order+1}\qquad \tau_g=N/2=${order/2}\;\text{Samples}`,12);
  }
  if (d.tolerance) {
    const spec = d.tolerance;
    const freqs = (a: number[]) => a.map(v => num(v)).join(',\\;');
    label(360,354,tex`f_p=${freqs(spec.passband)}\,\mathrm{Hz}\quad A_p=${num(spec.passbandLoss)}\,\mathrm{dB}\qquad f_s^{\mathrm{stop}}=${freqs(spec.stopband)}\,\mathrm{Hz}\quad A_s=${num(spec.stopbandLoss)}\,\mathrm{dB}`);
  }
  return s.page;
}

function firPages(d: DigitalDesign, taps: number[], t: Translate) {
  const { page, label, path } = d.manual
    ? sheet(t('FIR  —  Impulsantwort','FIR  —  Impulse response'),240)
    : sheet(t('FIR  —  Fenster und Impulsantwort','FIR  —  Window and impulse response'),502);
  const plots = [taps];
  if (d.manual) {
    label(360,64,tex`H(z)=\prod_{k=1}^{${d.manual.length}}H_k(z)`);
  } else {
    const kernel = firKernel(d);
    const ideal = taps.map((_,i) => kernel.ideal(i)), window = taps.map((_,i) => kernel.window(i));
    const norm = kernel.norm(ideal.map((v,i) => v * window[i]));
    label(360,64,tex`h[n]=h_{\mathrm{id}}[n]\,w[n]/G\qquad G\approx ${num(norm)}\qquad f_{\mathrm{ref}}=${frequencyLatex(kernel.reference)}`);
    plots.unshift(ideal,window);
  }
  plots.forEach((values,j) => {
    const top = 96+j*134;
    const min = Math.min(0,...values), max = Math.max(0,...values);
    const y = (v: number) => top + 92 * (max-v)/(max-min || 1);
    label(22,top+42,d.manual ? 'h[n]' : ['h_{\\mathrm{id}}[n]', 'w[n]', 'h[n]'][j],11,'west');
    label(87,top,num(max),9,'east');
    label(87,top+92,num(min),9,'east');
    path([[96,top],[96,top+92]],ink);
    path([[96,y(0)],[690,y(0)]],grid);
    values.forEach((v,i) => {
      const x = 96+594*i/Math.max(1,taps.length-1);
      const color = [blue,red,green][j];
      path([[x,y(0)],[x,y(v)]],color,Math.min(1.3,475/taps.length));
      if (taps.length < 190) path([[x-1.3,y(v)],[x+1.3,y(v)]],color,2.4);
      if (!i || i === taps.length-1 || i === Math.floor((taps.length-1)/2)) label(x,top+106,`n=${i}`,9);
    });
  });
  const result = [page];
  if (d.manual && d.manual.length > 1)
    d.manual.forEach((row,i) => result.push(...coefficientPages(row, t('Stufe ', 'Stage ') + (i+1))));
  return [...result, ...coefficientPages(taps, t('Koeffizienten','Coefficients'))];
}

function coefficientPages(taps: number[], title: string) {
  const result = [];
  const rows = 22;
  for (let first = 0; first < taps.length; first += rows*3) {
    const block = taps.slice(first,first+rows*3);
    const s = sheet(`FIR  —  ${title}  (${first} – ${first+block.length-1})`,468);
    block.forEach((v,i) => s.label(20+232*Math.floor(i/rows),63+18*(i%rows),`h[${first+i}]=${precise(v)}`,10,'west'));
    result.push(s.page);
  }
  return result;
}

function responsePages(source: DigitalExport, model: DigitalModel, t: Translate) {
  const { design: d, frequencyScale = 'linear', phaseMode = 'unwrapped', magnitudeScale = 'db',
    max = d.sampleRate/2, min = frequencyScale === 'linear' ? 0 : max/10000 } = source;
  const spec = d.tolerance;
  const markers = d.manual ? [] : spec ? [...spec.passband,...spec.stopband] : bandDesign(d) ? [d.cutoff,d.upper] : [d.cutoff];
  const extras = d.manual ? [] : [...markers,digitalReference(d)].filter(f => f >= min && f <= max);
  const count = 'taps' in model ? Math.max(900,4*model.taps.length) : 900;
  const frequencies = Array.from({length: count+1},(_,i) => frequencyAt(i/count,min,max,frequencyScale));
  // Include a uniform frequency grid for long FIR phase traces on log axes.
  if (frequencyScale === 'log' && 'taps' in model)
    for (let i=1;i<count;i++) frequencies.push(min + i*(max-min)/count);
  const samples = [...new Set([...frequencies,...extras])].sort((a,b) => a-b);
  const response = samples.map(f => digitalResponse(model, 2*Math.PI*f/d.sampleRate));
  if (!d.manual && response.some(v => !Number.isFinite(v.re) || !Number.isFinite(v.im))) throw Error('Invalid digital response');
  return responseSheets({ samples, response, min, max, frequencyScale, phaseMode, magnitudeScale,
    markers, design: d }, t);
}

type ResponseOptions = {
  samples: number[]; response: Complex[]; min: number; max: number;
  frequencyScale: FrequencyScale; magnitudeScale: MagnitudeScale; phaseMode: PhaseMode;
  markers?: number[]; design?: DigitalDesign; bounds?: { lower: number; upper: number };
};

export function responseSheets({ samples, response, min, max, frequencyScale, phaseMode, magnitudeScale,
  markers = [], design, bounds }: ResponseOptions, t: Translate) {
  const spec = design?.tolerance;
  const db = magnitudeScale === 'db';
  const gain = response.map(v => Math.hypot(v.re,v.im)).map(v => db ? 20*Math.log10(v) : v);
  const phases = phaseValues(response.map(validPhase),phaseMode);
  const x = (f: number) => 76+610*frequencyPosition(f,min,max,frequencyScale);
  return [false,true].map(phase => {
    const { page, label, path } = sheet(phase ? t('Phasengang','Phase response') : t('Betragsfrequenzgang','Magnitude response'));
    const lower = bounds?.lower ?? (db ? Math.floor(Math.min(...gain.filter(Number.isFinite),-20,-(spec?.stopbandLoss ?? 0)-10)/10)*10 : 0);
    const upper = bounds?.upper ?? (Math.max(...gain.filter(Number.isFinite),db ? 0 : 1)+(db ? 3 : .04));
    const axis = phase ? phaseAxis(phases,phaseMode) : { lower,upper,ticks:linearTicks(lower,upper,6) };
    const y = (v: number) => 80+260*(axis.upper-v)/(axis.upper-axis.lower);
    label(76,60,phase ? '\\arg H(e^{j\\omega})\\,/\\,{}^\\circ' : db ? '20\\log_{10}|H(e^{j\\omega})|\\,/\\,\\mathrm{dB}' : '|H(e^{j\\omega})|',10,'west');
    if (design && spec && !phase) {
      label(685,60,tex`\text{${t('Schattiert ist der unzulässige Bereich','Shading marks the forbidden region')}}`,10,'east');
      for (const [key,ranges] of Object.entries(toleranceRegions(spec,0,design.sampleRate/2))) {
        const pass = key === 'passband', loss = pass ? spec.passbandLoss : spec.stopbandLoss;
        const edge = y(db ? -loss : 10**(-loss/20));
        for (const [a,b] of ranges) {
          const start = Math.max(min,a), end = Math.min(max,b);
          if (start >= end) continue;
          page.decorations.push({ type:'rect', x:x(start), y:pass ? edge : 80, width:x(end)-x(start),
            height:pass ? 340-edge : edge-80, color:pass ? '#e5f3ed' : '#fbe7df' });
          path([[x(start),edge],[x(end),edge]],pass ? green : red,1,true);
        }
      }
    }
    for (const tick of axis.ticks) {
      path([[76,y(tick)],[686,y(tick)]],grid,.6,true);
      label(67,y(tick),num(tick),9,'east');
    }
    for (const f of frequencyTicks(min,max,frequencyScale)) {
      path([[x(f),80],[x(f),340]],grid,.6);
      label(x(f),356,frequencyLatex(f),9);
    }
    label(380,381,tex`f\quad\text{(${frequencyScale === 'linear' ? 'linear' : 'log'})}\qquad\omega=2\pi f/f_s`);
    for (const f of markers) if (f >= min && f <= max) path([[x(f),80],[x(f),340]],ink,.6,true);
    const values = phase ? phases : gain;
    let segment: Point[] = [];
    function flush() {
      if (segment.length > 1) path(segment,phase ? blue : green,1.3);
      segment = [];
    }
    values.forEach((v,i) => {
      if (v === null || Number.isNaN(v) || v === Infinity) return flush();
      const last = values[i-1];
      if (phase && phaseMode === 'wrapped' && last != null && Math.abs(last-v)>180) flush();
      segment.push([x(samples[i]),y(Math.max(axis.lower, Math.min(axis.upper, v)))]);
      if (segment.length === 400) {
        const end = segment[399];
        flush();
        segment.push(end);
      }
    });
    flush();
    return page;
  });
}

export function digitalPages(source: DigitalExport, language: 'de' | 'en') {
  const t: Translate = (de,en) => language === 'de' ? de : en;
  const model = designDigital(source.design);
  return [overview(source,model,t), ...responsePages(source,model,t),
    ...('sections' in model ? model.sections.map((row,i) => section(row,i,model.sections.length,t))
      : firPages(source.design,model.taps,t))];
}

export function digitalLatex(pages: ExportPlot[]) {
  return [tex`% Filterstudio | pdflatex
\documentclass[border=8pt,multi={tikzpicture}]{standalone}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{amsmath,amssymb,tikz}
\begin{document}`, ...pages.map(plotLatex), '\\end{document}', ''].join('\n');
}
