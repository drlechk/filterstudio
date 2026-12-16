import { describe, it, expect } from 'vitest';
import { defaultDigital, designDigital } from './digital';
import { designDigitalTolerance, defaultDigitalTolerance } from './digital-tolerance';
import { digitalPages, digitalLatex } from './digital-export';
import { plotSvg } from './circuit-export-svg';

describe('digital vector export', () => {
  it('uses the actual cascade and includes the tolerance regions and all per-stage equations', () => {
    const design = designDigitalTolerance(defaultDigital, defaultDigitalTolerance(defaultDigital));
    const pages = digitalPages({ design, status:'Vorschau' }, 'de');
    expect(pages).toHaveLength(3 + design.order/2);
    const tex = digitalLatex(pages);
    expect(tex).toContain('Vorschau');
    expect(tex).toContain('H_{4}(z)\\approx');
    expect(tex).toContain('y[n]\\approx');
    expect(tex).toContain('p_{1,2}');
    expect(tex).not.toMatch(/NaN|Infinity|undefined|includegraphics|&/);
    expect(pages[1].decorations.filter(shape => shape.type === 'rect')).toHaveLength(2);
    expect(pages[1].decorations.some(s => s.type === 'label' && Number(s.latex) < -120)).toBe(true);
    for (const page of pages) expect(plotSvg(page).source).not.toMatch(/merror|NaN|Infinity|<image/);
  });

  it('exports all FIR taps across pages with the selected window, sample rate and zoom', () => {
    const design = { ...defaultDigital, kind:'FIR' as const, taps:129, window:'Blackman' as const, sampleRate:44100 };
    const pages = digitalPages({design,frequencyScale:'log',min:100,max:10000,magnitudeScale:'linear',phaseMode:'wrapped'}, 'en');
    const tex = digitalLatex(pages);
    expect(pages).toHaveLength(6);
    expect(tex).toContain('44100');
    expect(tex).toContain('Blackman');
    expect(tex).toContain('Window and impulse response');
    expect(tex).toContain('100\\,\\mathrm{Hz}');
    expect(tex).not.toMatch(/NaN|Infinity|undefined|includegraphics/);
    const model = designDigital(design);
    if (!('taps' in model)) throw Error('Missing FIR taps');
    expect(tex).toContain('h[64]=' + model.taps[64]);
    expect(tex.match(/h\[\d+\]=/g)).toHaveLength(129);
    for (const page of pages) expect(plotSvg(page).source).not.toMatch(/merror|NaN|Infinity|<image/);
  });
});

it('exports the actual manual stages without generated design claims', () => {
  for (const design of [
    { ...defaultDigital, kind: 'FIR' as const, manual: [[0]] },
    { ...defaultDigital, kind: 'FIR' as const, manual: [[1, 0, -.1, 0, .2, 0], [2]] },
    { ...defaultDigital, manual: [[0, 1, 0, -.5, 0], [1, 0, 0, -1, 0]] },
  ]) {
    const pages = digitalPages({ design }, 'en');
    const latex = digitalLatex(pages);
    expect(latex).toContain('Manual');
    expect(latex).not.toMatch(/Butterworth|Hamming|f_c=|NaN|Infinity|undefined/);
    for (const page of pages) expect(plotSvg(page).source).not.toMatch(/merror|NaN|Infinity/);
  }
});
