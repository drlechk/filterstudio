import { describe, expect, it } from 'vitest';
import { plotSvg } from './circuit-export-svg';
import type { ExportPlot } from './export-plots';
import { example } from './playground';
import { playgroundPages } from './playground-export';

const labels = (page: ExportPlot) => page.decorations.flatMap(s => s.type === 'label' ? [s.latex] : []).join(' ');
function checkVectors(pages: ExportPlot[]) {
  for (const page of pages) expect(plotSvg(page).source).not.toMatch(/merror|NaN|Infinity|undefined|<image/);
}

describe('Playground PDF', () => {
  it('draws the complete graph, the current transfer and its analysis with selected scales', () => {
    const graph = example('fir', 44100);
    graph.blocks.find(b => b.id === 'sum')!.type = 'subtract';
    const pages = playgroundPages(graph, 'de', { frequencyScale: 'log', dbRange: 40, phaseMode: 'wrapped' });
    expect(pages).toHaveLength(5);
    const [drawing, gain, phase, impulse, roots] = pages.map(labels);
    expect(drawing).toContain('44100');
    expect(drawing).toContain('\\div\\;2');
    expect(drawing).toContain('H(z)=\\frac{0.5-0.5z^{-1}}{1}');
    expect(gain).toContain('(log)');
    expect(gain).toContain('-40');
    expect(phase).toContain('-180');
    expect(impulse).toContain('Impulsantwort');
    expect(impulse).toContain('127');
    expect(roots).toContain('Pole, Nullstellen und Koeffizienten');
    expect(pages[0].decorations.filter(s => s.type === 'rect' && s.stroke)).toHaveLength(graph.blocks.length);
    checkVectors(pages);
  });
  it('reroutes off-grid feedback without editing the project and skips singular samples', () => {
    const graph = example('iir');
    graph.blocks[0].x += 1;
    graph.blocks.find(b => b.id === 'feedback')!.factor = 1;
    const before = structuredClone(graph);
    const pages = playgroundPages(graph, 'en', { magnitudeScale: 'linear' });
    expect(graph).toEqual(before);
    expect(labels(pages[0])).toContain('H(z)=\\frac{0.25}{1-z^{-1}}');
    expect(labels(pages[1])).not.toContain('dB');
    expect(labels(pages[4])).toContain('Not BIBO stable');
    checkVectors(pages);
  });
  it('handles a zero transfer and a flat impulse without non-finite coordinates', () => {
    const graph = example('iir');
    graph.blocks.find(b => b.id === 'scale')!.factor = 0;
    const pages = playgroundPages(graph, 'de');
    expect(labels(pages[0])).toContain('H(z)=\\frac{0}{1}');
    checkVectors(pages);
  });
  it('reports an invalid graph without presenting stale analysis', () => {
    const graph = example('fir');
    graph.blocks.find(b => b.type === 'divide')!.factor = 0;
    const pages = playgroundPages(graph,'de');
    expect(pages).toHaveLength(1);
    expect(labels(pages[0])).toContain('Division durch null');
    expect(labels(pages[0])).not.toContain('H(z)');
    checkVectors(pages);
    expect(labels(playgroundPages(example('blank'),'en')[0])).toContain('Connect x[n]');
  });
});
