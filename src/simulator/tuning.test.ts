import { describe, expect, it } from 'vitest';
import { defaultDigital, digitalReference } from '../lib/digital';
import { defaultDigitalTolerance, designDigitalTolerance } from '../lib/digital-tolerance';
import { compileFilter } from '../lib/filter-bank';
import { magnitude } from '../lib/network';
import { createCircuit, defaultSettings } from '../lib/project';
import { synthesize } from '../lib/synthesis';
import type { FilterResponse, Project } from '../lib/types';
import { audioEngine, frame, type Signal } from './audio';
import { processor } from './processor';
import { tuneFilter, tuningTargets } from './tuning';

const rate = 48000;
function ladder(response: FilterResponse, cutoff = 2000): Project {
  const settings = { ...defaultSettings, response, cutoff, order: 3, bandwidth: cutoff / 2 };
  const { sections, z2 } = synthesize(settings);
  return {
    version: 1, name: 'WDF', settings, z2, ...createCircuit(sections),
    wdf: { sampleRate: rate, rootId: 'adaptor:' + sections[1].id, prewarpFrequency: cutoff },
    sweep: { min: 100, max: 16000, points: 400 },
  };
}

describe('Live frequency tuning', () => {
  for (const response of ['lowpass', 'highpass', 'bandpass', 'bandstop'] as const) {
    it('matches a newly synthesized WDF and its measured response for ' + response, () => {
      const project = ladder(response);
      const original = structuredClone(project);
      const base = compileFilter(project, false, rate);
      const [target] = tuningTargets(base);
      const shifted = tuneFilter(base, target, 3500);
      const expected = compileFilter(ladder(response, 3500), false, rate);
      const model = shifted.model;
      if (!('elements' in model && 'elements' in expected.model && 'elements' in base.model)) throw Error();
      expect(model.rootId).toBe(project.wdf!.rootId);
      expect(model.prewarpFrequency).toBe(3500);
      expect(model.adaptors).not.toEqual(base.model.adaptors);
      for (const [i, a] of expected.model.adaptors.entries()) {
        for (const [j, port] of a.ports.entries())
          expect(model.adaptors[i].ports[j].coefficient).toBeCloseTo(port.coefficient, 12);
      }
      const filter = processor(model);
      const impulse = Array.from({ length: 4096 }, (_, i) => filter(Number(i === 0)));
      for (const f of [0, 1000, 3500, 6300, rate / 2]) {
        const h = shifted.transfer(f);
        const w = 2 * Math.PI * f / rate;
        expect(h.re).toBeCloseTo(expected.transfer(f).re, 10);
        expect(h.im).toBeCloseTo(expected.transfer(f).im, 10);
        expect(impulse.reduce((y, x, i) => y + x * Math.cos(i * w), 0)).toBeCloseTo(h.re, 9);
        expect(impulse.reduce((y, x, i) => y - x * Math.sin(i * w), 0)).toBeCloseTo(h.im, 9);
      }
      expect(tuneFilter(base, target, 2000)).toBe(base);
      expect(project).toEqual(original);
    });

    for (const kind of ['IIR', 'FIR'] as const) {
      it('sets the actual ' + kind + ' reference for ' + response, () => {
        const d = { ...defaultDigital, kind, response };
        const digital = designDigitalTolerance(d, defaultDigitalTolerance(d));
        const base = compileFilter({ ...ladder('lowpass'), digital }, false, rate);
        const [target] = tuningTargets(base);
        const shifted = tuneFilter(base, target, 5300);
        const next = shifted.paths[0].chain[0].digital!;
        expect(digitalReference(next)).toBeCloseTo(5300, 8);
        expect(next.taps).toBe(digital.taps);
        expect(next.order).toBe(digital.order);
        expect(next.tolerance).toBeUndefined();
        expect(digital.tolerance).toBeDefined();
        if (kind === 'IIR') expect(magnitude(shifted.transfer(next.cutoff))).toBeCloseTo(Math.SQRT1_2, 9);
        if (target.band) {
          expect(magnitude(shifted.transfer(5300))).toBeCloseTo(response === 'bandpass' ? 1 : 0, 2);
        }
        expect(() => tuneFilter(base, target, rate / 2)).toThrow();
        expect(() => tuneFilter(base, target, NaN)).toThrow();
      });
    }
  }

  it('scales edited L and C values and preserves independent prewarp, R and other bank blocks', () => {
    const edited = ladder('lowpass');
    edited.wdf!.prewarpFrequency = 1200;
    Object.assign(edited.nodes[1].section!, { kind: 'LC', value: 0.003, value2: 2e-6, resonator: 'series' });
    Object.assign(edited.nodes[2].section!, { kind: 'R', value: 70 });
    const first = ladder('highpass');
    const bank = { sampleRate: rate, branches: [{ gain: -0.5, blocks: [first, edited] }, { gain: 1, blocks: [first] }] };
    const base = compileFilter({ ...first, bank }, true, rate);
    const result = tuneFilter(base, tuningTargets(base)[1], 4000);
    expect(result.paths[0].chain[0]).toBe(base.paths[0].chain[0]);
    expect(result.paths[1]).toBe(base.paths[1]);
    const model = result.paths[0].chain[1].model;
    if (!('elements' in model)) throw Error();
    expect(model.prewarpFrequency).toBe(1200);
    expect(model.elements.find(e => e.id.startsWith('inductor:'))?.analogValue).toBe(0.0015);
    expect(model.elements.find(e => e.id.startsWith('capacitor:'))?.analogValue).toBe(1e-6);
    expect(model.elements.find(e => e.kind === 'R' && e.sectionId)?.value).toBe(70);
    expect(result.transfer(1500)).not.toEqual(base.transfer(1500));
  });

  it('finishes each crossfade and keeps only the newest target during rapid slider input', () => {
    const gain = (value: number) => ({
      sampleRate: rate, branches: [{ gain: value, blocks: [{ taps: [1] }] }],
    });
    const source: Signal = { id: 1, enabled: true, layer: 1, op: '+', layerOp: '+', kind: 'mic',
      level: 1, frequency: 1000, end: 10000, seconds: 1 };
    const engine = audioEngine({ model: gain(1), signals: [source] });
    const data = frame(1024);
    const inputs = [[new Float32Array(1024).fill(1)]];
    engine.replaceFilter(gain(0));
    engine.render(data, 0, 120, inputs);
    engine.replaceFilter(gain(-1));
    engine.replaceFilter(gain(0.5));
    engine.render(data, 120, 904, inputs);
    expect(data[2][120]).toBeCloseTo(0.75);
    expect(data[2][480]).toBeCloseTo(0);
    expect(data[2][720]).toBeCloseTo(0.25);
    expect(data[2][960]).toBeCloseTo(0.5);
    expect(data[2]).toEqual(data[3]);
  });
});
