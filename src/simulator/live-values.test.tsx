import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import { createCircuit, defaultSettings } from '../lib/project';
import { buildWdf, type WdfModel } from '../lib/wdf';
import { compactAdaptor } from '../lib/wdf-signal-flow';
import { LiveValues } from './LiveTuning';

function coefficients(model: WdfModel) {
  const html = renderToStaticMarkup(<PreferencesProvider><LiveValues model={model} /></PreferencesProvider>);
  return html.split('class="live-coefficients"')[1];
}

it.each([.002, 1e-18])('shows the exact signal-flow multipliers for every root with L = %s H', inductance => {
  const project = { settings: defaultSettings, z2: 50, ...createCircuit([
    { id: 'l', kind: 'L', connection: 'series', value: inductance },
    { id: 'lc', kind: 'LC', connection: 'shunt', resonator: 'series', value: 0.002, value2: 2e-6 },
  ]) };
  for (const root of buildWdf(project, 48000).adaptors) {
    const model = buildWdf(project, 48000, root.id);
    const html = coefficients(model);
    expect(html).toContain('<th>γ₁</th><th>γ₂</th></tr>');
    expect(html).not.toContain('γ₃');
    const rows = html.split('<tbody>')[1].split('<tr>').slice(1);
    expect(rows).toHaveLength(model.adaptors.length);
    model.adaptors.forEach((adaptor, index) => {
      const row = rows[index];
      const isRoot = adaptor.id === root.id;
      expect(row).toContain(adaptor.label + (isRoot ? ' · Root' : '') + '</th>');
      const values = Array.from(row.matchAll(/<td title="Port \d+ · ([^"]+)">/g), match => Number(match[1]));
      const displayed = Array.from(row.matchAll(/<td[^>]*>([^<]+)<\/td>/g), match => Number(match[1]));
      expect(displayed).toEqual(values);
      expect(values).toHaveLength(isRoot ? 2 : 1);
      expect(values).toEqual(compactAdaptor(adaptor).multipliers.map(node => -node.coefficient!));
    });
  }
});

it('shows only one gamma for a two-port termination', () => {
  const html = coefficients(buildWdf({ settings: defaultSettings, z2: 50, ...createCircuit([]) }, 48000));
  expect(html).toContain('<th>γ₁</th></tr>');
  expect(html).not.toContain('γ₂');
});
