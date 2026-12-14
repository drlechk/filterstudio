import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import type { Pair } from './analysis';
import { MarkerComparison } from './MarkerComparison';
import { markerBand, type MarkerOperation } from './markers';
import type { Plot } from './plot';

const spectrum: Plot = {
  view: 'line', tap: 'both', min: 0, max: 4000, rate: 8000, step: 1000,
  markers: [0.25, 0.5], linear: false, log: false, horizontal: false, levels: { min: -180, max: 0 },
};
const signals: Pair = [Float32Array.of(0, 1, 0.5), Float32Array.of(0, 0.5, 0.5)];
const scope: Partial<Plot> = { view: 'scope', max: 0.004, step: 0.001, levels: { min: -1, max: 1 } };

function compare(operation: MarkerOperation, options: Partial<Plot> = {}, measured = signals) {
  return renderToStaticMarkup(
    <PreferencesProvider>
      <MarkerComparison plot={{ ...spectrum, ...options }} measured={measured} from={0} to={1}
        operation={operation} setPair={() => {}} setOperation={() => {}} zoom={() => {}} />
    </PreferencesProvider>,
  ).replaceAll('</span>', ' ').replace(/<[^>]*>/g, '');
}

describe('analyzer marker comparison', () => {
  it('distinguishes signed differences, distances and means in the displayed units', () => {
    expect(compare('difference')).toContain('Input -6.0206 dB');
    expect(compare('difference', { markers: [0.5, 0.25] })).toContain('Input 6.0206 dB');
    expect(compare('distance')).toContain('Input 6.0206 dB');
    expect(compare('mean')).toContain('Input -3.0103 dBFS');
    expect(compare('mean', { linear: true })).toContain('Input 0.75 FS');
  });

  it('uses linear amplitudes for ratios and computes the slope of each trace separately', () => {
    expect(compare('ratio')).toContain('Frequency 2 × · 1 oct Input 0.5 × Output 1 ×');
    expect(compare('ratio', { markers: [0.5, 0.25] })).toContain('Frequency 0.5 × · -1 oct Input 2 ×');
    expect(compare('slope', { linear: true })).toContain('Input -6.0206 dB/oct · -20 dB/dec Output 0 dB/oct');
    expect(compare('slope', { tap: 'in' })).not.toContain('Output');
  });

  it('uses the geometric center and positive width regardless of marker order', () => {
    expect(markerBand(4000, 1000)).toEqual({ width: 3000, center: 2000, quality: 2 / 3 });
    expect(compare('band')).toContain('Q 1.4142');
    expect(compare('band', { markers: [0.5, 0.5] })).toContain('Q —');
    expect(compare('band', { markers: [0, 0.5] })).toContain('Geometric center —');
  });

  it('handles coincident points, DC, silence and missing sweep samples', () => {
    expect(compare('ratio', { markers: [0, 0.5] })).toContain('Frequency — Input — Output —');
    expect(compare('slope', { markers: [0.25, 0.25] })).toContain('Input — Output —');
    const sweep: Pair = [Float32Array.of(0, 1, NaN), signals[1]];
    expect(compare('difference', { view: 'sweep' }, sweep)).toContain('Input — Output 0 dB');
  });

  it('uses time and signed samples for waveforms and only levels for horizontal cursors', () => {
    const samples: Pair = [Float32Array.of(0, -0.5, 0.5), signals[1]];
    expect(compare('difference', scope, samples)).toContain('1/|Δt|');
    expect(compare('slope', scope, samples)).toContain('Input 1,000 FS/s');
    const horizontal = compare('distance', { ...scope, horizontal: true });
    expect(horizontal).toContain('0.5 FS');
    expect(horizontal).not.toMatch(/Slope|Bandwidth|Input|Δt/);
  });
});
