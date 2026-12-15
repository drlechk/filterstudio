import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import { biquadRoots } from '../lib/biquad';
import { defaultDigital, designDigital, firKernel } from '../lib/digital';
import { defaultDigitalTolerance, designDigitalTolerance } from '../lib/digital-tolerance';
import type { DigitalDesign } from '../lib/types';
import { BiquadTable, DigitalDetails } from './DigitalDetails';

function render(d: DigitalDesign, stage = 0) {
  const html = renderToStaticMarkup(<PreferencesProvider>
    <DigitalDetails design={d} model={designDigital(d)} stage={stage} onStage={() => {}} />
  </PreferencesProvider>);
  expect(html).not.toMatch(/katex-error|NaN|Infinity|undefined/);
  return html;
}

const responses = ['lowpass', 'highpass', 'bandpass', 'bandstop'] as const;
describe('IIR factorization', () => {
  it.each(responses)('reconstructs both polynomials of every %s section', response => {
    for (const bandMethod of ['butterworth', 'cascade'] as const) {
      for (const order of [2, 6, 20]) {
        const model = designDigital({ ...defaultDigital, response, bandMethod, order });
        if (!('sections' in model)) throw Error();
        expect(model.sections).toHaveLength(order / 2);
        for (const row of model.sections) {
          const { poles, zeros } = biquadRoots(row);
          for (const [a, b, c, pair] of [[1, row[3], row[4], poles], [row[0], row[1], row[2], zeros]] as const) {
            const [p, q] = pair;
            expect(-a * (p.re + q.re)).toBeCloseTo(b, 12);
            expect(p.im + q.im).toBeCloseTo(0, 12);
            expect(a * (p.re * q.re - p.im * q.im)).toBeCloseTo(c, 12);
          }
          for (const p of poles) expect(Math.hypot(p.re, p.im)).toBeLessThan(1);
          for (const z of zeros) expect(Math.hypot(z.re, z.im)).toBeCloseTo(1, 12);
        }
      }
    }
  });

  it('shows unrounded numerator and denominator values with both pairs of roots', () => {
    const model = designDigital(defaultDigital);
    if (!('sections' in model)) throw Error();
    const html = renderToStaticMarkup(<PreferencesProvider>
      <BiquadTable sections={model.sections} stage={1} onStage={() => {}} />
    </PreferencesProvider>);
    expect(html).toContain('Poles');
    expect(html).toContain('Zeros');
    expect(html).toContain('class="selected"');
    for (const value of model.sections.flat()) expect(html).toContain(String(value));
  });

  it('distinguishes real poles, including one at zero, from a repeated zero', () => {
    const { poles, zeros } = biquadRoots([1e-14, -2e-14, 1e-14, -0.5, 0]);
    expect(poles.map(p => p.re)).toEqual([0.5, 0]);
    expect(zeros.map(z => z.re)).toEqual([1, 1]);
  });

  it.each(responses)('explains the %s mask order and shows the selected stage', response => {
    const d = { ...defaultDigital, response };
    const candidate = designDigitalTolerance(d, defaultDigitalTolerance(d));
    const count = candidate.order / 2;
    const html = render(candidate, count - 1);
    expect(html.match(/aria-label="Select biquad/g)).toHaveLength(count);
    expect(html).toContain('Difference equation · H' + count);
    expect(html).toContain('z-plane with unit circle');
    expect(html).toContain('Save screenshot as PNG');
    expect(html).toContain(response.startsWith('band') ? 'prototype order' : 'smallest supported even order');
  });
});

describe('FIR construction', () => {
  it.each(responses)('illustrates the same %s coefficients as the processor for every window', response => {
    for (const window of ['Blackman', 'Hann', 'Hamming'] as const) {
      const d: DigitalDesign = { ...defaultDigital, kind: 'FIR', response, window, taps: 73 };
      const model = designDigital(d);
      if (!('taps' in model)) throw Error();
      const kernel = firKernel(d);
      const weighted = model.taps.map((_, n) => kernel.ideal(n) * kernel.window(n));
      const norm = kernel.norm(weighted);
      expect(kernel.window(36)).toBeCloseTo(1, 14);
      expect(kernel.ideal(36)).toBeCloseTo(({ lowpass: 1/12, highpass: 11/12, bandpass: 1/6, bandstop: 5/6 })[response], 14);
      expect(weighted.map(v => v / norm)).toEqual(model.taps);
      const html = render(d);
      expect(html).toContain(window + ' window');
      expect(html.match(/aria-label="Save screenshot as PNG/g)).toHaveLength(3);
      expect(html).toContain('h[36]');
    }
  });
});
