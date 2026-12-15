import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import type { DigitalModel } from '../lib/digital';
import { DigitalFlow } from './DigitalFlow';

const render = (model: DigitalModel) => renderToStaticMarkup(
  <PreferencesProvider><DigitalFlow model={model} /></PreferencesProvider>,
);

describe('digital signal flow', () => {
  it('shows both delays and the signed feedback gains of the selected biquad', () => {
    const row = [1, 2, 1, -0.25, 0.125];
    const svg = render({ sections: [row, row, row] });
    expect(svg.match(/z⁻¹/g)).toHaveLength(2);
    expect(svg).toContain('−a₁ = 0.25');
    expect(svg).toContain('−a₂ = -0.125');
    expect(svg.match(/<option/g)).toHaveLength(3);
    expect(svg).toContain('Complete biquad cascade');
    expect(svg.match(/aria-pressed=/g)).toHaveLength(3);
    expect(svg).toContain('H<sub>3</sub>');
  });

  it('draws every short FIR tap and abbreviates longer delay lines around the center', () => {
    const short = render({ taps: [0.25, 0.5, 0.25] });
    expect(short).not.toContain('⋯');
    expect(short.match(/z⁻¹/g)).toHaveLength(2);
    const long = render({ taps: Array.from({ length: 1025 }, (_, i) => i / 1024) });
    expect(long.match(/class="flow-gain"/g)).toHaveLength(5);
    expect(long).toContain('h[512] = 0.5');
    expect(long).toContain('h[1024] = 1');
    expect(long).toContain('⋯');
    expect(long).not.toMatch(/NaN|undefined/);
  });
});
