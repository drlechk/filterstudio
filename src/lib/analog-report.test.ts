import { describe, expect, it } from 'vitest';
import { circuitLatex, circuitSheet, reportPages, type CircuitExportOptions } from './circuit-export';
import { plotSvg } from './circuit-export-svg';
import { defaultSettings, createCircuit } from './project';
import { analyzeNetwork } from './network';
import { buildWdf } from './wdf';
import { adaptorCoefficientPorts } from './wdf-signal-flow';
import { precise } from './export-sheet';
import { wdfPages } from './wdf-export';
import { exportPlots, type ExportPlot } from './export-plots';
import type { Project, Section } from './types';

const sections: Section[] = [
  { id: 'a', kind: 'L', connection: 'series', value: 1e-3, label: 'L_A & 5%' },
  { id: 'b', kind: 'LC', connection: 'shunt', resonator: 'series', value: 2e-3, value2: 1e-6 },
];
const project: Project = {
  version: 1, name: 'Report', settings: defaultSettings, ...createCircuit(sections), z2: 50,
  sweep: {min: 100, max: 1e5, points: 101},
  wdf: {sampleRate: 48000, rootId: 'resonator:b', prewarpFrequency: 2200},
};
const options: CircuitExportOptions = {
  symbols: 'european', matrices: 'typeset', language:'de', wdf: true,
  reference: {family:'Butterworth',title:'Butterworth-Tiefpass',order:5,matches:false,formulas:['F(x)=x^5']},
  plots: {sMagnitude:true, sPhase:true, wdfMagnitude:true, wdfPhase:true},
};
const network = analyzeNetwork(sections,{z1:50,z2:50,fRef:1000});
const labels = (page: ExportPlot) => page.decorations.filter(s => s.type === 'label').map(s => s.latex);

describe('Analog and WDF reports', () => {
  it('uses matching vector pages, highlights the active two-port and preserves the network and reference formulas', () => {
    const {page,top,unit,drawing} = circuitSheet(project,options);
    expect(top-drawing.bottom*unit).toBeLessThan(312);
    expect(top-drawing.top*unit).toBeGreaterThan(80);
    expect(labels(page).join('')).not.toContain('Butterworth-Tiefpass');
    const pages = reportPages(project,options,network);
    const tex = circuitLatex(project,options,network);
    expect(tex.match(/\\begin\{(?:circuitikz|tikzpicture)\}/g)).toHaveLength(pages.length+1);
    expect(tex).toContain(network.latex.s);
    expect(tex).toContain(network.latex.characteristic);
    expect(tex).toContain('F(x)=x^5');
    expect(tex).toContain('L\\_A \\& 5\\%');
    expect(tex).not.toMatch(/NaN|Infinity|undefined|includegraphics/);
    const section = pages.find(p => labels(p)[0].includes('Zweitor 2 / 2'))!;
    expect(section.decorations.filter(s => s.type === 'rect' && s.color === '#fce4dd')).toHaveLength(1);
    for (const p of pages) {
      expect(p.decorations).toContainEqual(expect.objectContaining({type:'line',color:'#167d65',width:1.2}));
      expect(plotSvg(p).source).not.toMatch(/NaN|Infinity|undefined|merror|<image/);
    }
  });

  it('uses the selected root, scaled components and just the implemented multipliers', () => {
    const model = buildWdf(project,48000,project.wdf!.rootId);
    const pages = wdfPages(project,'de');
    const text = pages.flatMap(labels);
    const root = model.adaptors.find(a => a.id === model.rootId)!;
    expect(text.some(s => s.includes('Wurzel') && s.includes(root.label.replace(/(\d+)$/, '_{$1}')))).toBe(true);
    expect(text.join('')).toContain(precise(model.elements.find(e => e.kind === 'C')!.value));
    const gains = model.adaptors.flatMap(a => adaptorCoefficientPorts(a).independent.map((port,i) =>
      `\\gamma_{${i+1}}=${precise(a.ports[port].coefficient)}`));
    expect(text.filter(s => s.startsWith('\\gamma'))).toEqual(gains);
    expect(text.filter(s => s === '\\rho=0\\quad\\text{reflexionsfrei}')).toHaveLength(model.adaptors.length-1);
  });

  it.each(['adaptor:a', 'adaptor:b', 'resonator:b'])('marks the correct adapted ports with root %s in both renderers', rootId => {
    const p = {...project,wdf:{...project.wdf!,rootId}};
    const model = buildWdf(p,48000,rootId);
    const [page] = wdfPages(p,'de');
    const boxes = page.decorations.filter(shape => shape.type === 'rect');
    expect(boxes).toHaveLength(model.elements.length + model.adaptors.length);
    expect(boxes.every(box => box.radius === 7 && box.stroke)).toBe(true);
    const text = page.decorations.filter(shape => shape.type === 'label');
    for (const a of model.adaptors) {
      const name = a.label.replace(/(\d+)$/, '_{$1}');
      const title = text.find(label => label.latex === name)!;
      const block = text.filter(label => label.x === title.x && Math.abs(label.y-title.y) < 40).map(label => label.latex);
      if (a.id === rootId) {
        expect(block).toContain('\\text{Wurzel}');
        expect(block.join('')).not.toMatch(/reflexionsfrei|\\rho/);
      } else {
        expect(block).toContain('\\text{reflexionsfrei}');
        expect(block).toContain(`\\rho_{${a.adaptedPort!+1}}=0`);
      }
    }
    expect(plotSvg(page).source.match(/rx="7" ry="7"/g)).toHaveLength(boxes.length);
    expect(circuitLatex(p,options,network).match(/rounded corners=7pt/g)).toHaveLength(boxes.length);
  });

  it('clips the WDF range to Nyquist and samples the prewarp match exactly', () => {
    const [page,phase] = exportPlots(project,{wdfMagnitude:true,wdfPhase:true},network,
      {frequencyScale:'linear',wdfRange:{min:0,max:50000},magnitudeScale:'linear'});
    const x = page.frame.x+2200/24000*page.frame.width;
    const series = page.curves.filter(s => s.type === 'line' && s.width === 1.4);
    expect(series).toHaveLength(2);
    const atMatch = series.map(s => s.type === 'line' && s.points.find(p => Math.abs(p.x-x)<1e-8)?.y);
    expect(atMatch[0]).toBeDefined();
    expect(atMatch[0]).toBe(atMatch[1]);
    expect(phase.key).toBe('wdfPhase');
    expect(labels(page).join(' ')).toContain('Analog');
  });

  it('preserves both directions across a resonator branch and paginates by complete branches', () => {
    const lc = Array.from({length: 8},(_,i) => ({...sections[1],id:'lc'+i}));
    const pages = wdfPages({...project,...createCircuit(lc)},'en');
    const diagrams = pages.filter(p => labels(p)[0].includes('Adaptor network'));
    expect(diagrams.length).toBeGreaterThan(1);
    expect(diagrams[0].decorations.filter(s => s.type === 'line' && s.width === 1 &&
      s.points.length === 2 && Math.abs(s.points[0].x-s.points[1].x) > 100).length).toBeGreaterThanOrEqual(2);
    for (let i=1;i<=lc.length;i++) {
      const branch = diagrams.find(p => labels(p).includes(`L_{${i}}`))!;
      expect(labels(branch)).toContain(`C_{${i}}`);
    }
  });
});
