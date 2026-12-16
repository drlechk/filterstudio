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
import { adjustBlock, previousBlockKeys, tuneFilter, tuningTargets } from './tuning';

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
      const stage = shifted.paths[0].chain[0];
      if (stage.digital) throw Error('Missing live ladder');
      const live = stage.liveCircuit;
      expect(live.model).toBe(model);
      expect(live.settings.cutoff).toBe(3500);
      if (target.band) expect(live.settings.bandwidth).toBe(1750);
      expect(live.wdf.prewarpFrequency).toBe(3500);
      const displayed = compileFilter({ ...project, nodes: live.nodes, wdf: live.wdf, settings: live.settings }, false, rate);
      expect(displayed.model).toEqual(model);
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
        expect(displayed.transfer(f).re).toBeCloseTo(h.re, 10);
        expect(displayed.transfer(f).im).toBeCloseTo(h.im, 10);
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

  it('keeps the actual clock fixed when a tuned cutoff would change the default WDF rate', () => {
    const project = { ...ladder('lowpass'), wdf: undefined };
    const base = compileFilter(project, false, rate);
    const block = tuneFilter(base, tuningTargets(base)[0], 12000).paths[0].chain[0];
    if (block.digital) throw Error();
    expect(block.liveCircuit.wdf).toEqual({ sampleRate: rate });
    expect(project.wdf).toBeUndefined();
  });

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

  it('tracks moved instances across gain and branch edits without assigning live values to copies', () => {
    const first = ladder('lowpass');
    const second = structuredClone(first);
    const previous = { sampleRate: rate, branches: [
      { gain: 1, blocks: [ladder('highpass')] },
      { gain: 1, blocks: [first, second] },
    ] };
    const next = { sampleRate: rate, branches: [
      { gain: -0.5, blocks: [second, structuredClone(second), { ...first, bypassed: true }] },
    ] };
    expect(previousBlockKeys(previous, next)).toEqual(new Map([['0:0', '1:1'], ['0:2', '1:0']]));
  });

  it('keeps independent frequencies for identical stages in series and parallel', () => {
    const first = ladder('lowpass', 1000);
    const bank = { sampleRate: rate, branches: [{ gain: 1, blocks: [first, first] }, { gain: -0.5, blocks: [first] }] };
    const project = { ...first, bank };
    const original = structuredClone(project);
    const base = compileFilter(project, true, rate);
    const [a, b, c] = tuningTargets(base);
    const one = adjustBlock(base, a, 1500)!;
    const two = adjustBlock(base, b, 3200, one)!;
    const three = adjustBlock(base, c, 700, two)!;
    expect(three.compiled.paths[0]).toBe(two.compiled.paths[0]);
    expect(three.compiled.paths[0].chain[0]).toBe(one.compiled.paths[0].chain[0]);
    const changed = adjustBlock(base, b, 4000, three)!;
    expect(Array.from(changed.frequencies.values())).toEqual([1500, 4000, 700]);
    expect(three.frequencies.get(b.key)).toBe(3200);
    const expected = compileFilter({ ...first, bank: { sampleRate: rate, branches: [
      { gain: 1, blocks: [ladder('lowpass', 1500), ladder('lowpass', 4000)] },
      { gain: -0.5, blocks: [ladder('lowpass', 700)] },
    ] } }, true, rate);
    for (const f of [100, 700, 1500, 4000, 8000]) {
      expect(changed.compiled.transfer(f).re).toBeCloseTo(expected.transfer(f).re, 10);
      expect(changed.compiled.transfer(f).im).toBeCloseTo(expected.transfer(f).im, 10);
    }
    const audio = processor(changed.compiled.model);
    const reference = processor(expected.model);
    for (let i = 0; i < 128; i++) expect(audio(+(i === 0))).toBeCloseTo(reference(+(i === 0)), 10);
    const resetB = adjustBlock(base, b, b.reference, changed)!;
    expect(resetB.compiled.paths[0].chain[1]).toBe(base.paths[0].chain[1]);
    expect(Array.from(resetB.frequencies.values())).toEqual([1500, 700]);
    expect(adjustBlock(base, a, a.reference, adjustBlock(base, c, c.reference, resetB))).toBeUndefined();
    expect(project).toEqual(original);
  });

  it('preserves digital center frequencies alongside a WDF and rejects invalid changes atomically', () => {
    const first = ladder('highpass');
    const digital = { ...defaultDigital, response: 'bandpass' as const };
    const blocks = [first, { ...first, digital }, { ...first, digital: { ...digital, kind: 'FIR' as const } }];
    const project = { ...first, bank: { sampleRate: rate, branches: [{ gain: 1, blocks }] } };
    const base = compileFilter(project, true, rate);
    const [wdf, iir, fir] = tuningTargets(base);
    const tuned = adjustBlock(base, fir, 6000, adjustBlock(base, iir, 4500, adjustBlock(base, wdf, 800)))!;
    expect(() => adjustBlock(base, fir, rate / 2, tuned)).toThrow();
    expect(digitalReference(tuned.compiled.paths[0].chain[1].digital!)).toBeCloseTo(4500, 8);
    expect(digitalReference(tuned.compiled.paths[0].chain[2].digital!)).toBeCloseTo(6000, 8);
    const edited = compileFilter(project, true, rate);
    const next = adjustBlock(edited, tuningTargets(edited)[0], 500, tuned)!;
    expect(next.frequencies.size).toBe(1);
    expect(next.compiled.paths[0].chain[1]).toBe(edited.paths[0].chain[1]);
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
