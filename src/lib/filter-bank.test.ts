import { describe, it, expect } from 'vitest';
import { defaultDigital, designDigital, digitalResponse } from './digital';
import { compileFilter, snapshotBlock } from './filter-bank';
import { createCircuit, defaultSettings, parseProject } from './project';
import { magnitude } from './network';
import { processor } from '../simulator/processor';
import type { Project } from './types';

const rate = 48000;
const analog: Project = {
  version: 1,
  name: 'L',
  settings: { ...defaultSettings, cutoff: 2000 },
  z2: 75,
  ...createCircuit([{ id: 'coil', kind: 'L', value: 0.002, connection: 'series' }]),
  wdf: { sampleRate: rate, prewarpFrequency: 3000 },
  sweep: { min: 100, max: 12000, points: 200 },
};
const iir: Project = { ...analog, digital: defaultDigital };
const fir: Project = { ...analog, digital: { ...defaultDigital, kind: 'FIR', response: 'bandpass' } };
const mixed: Project = {
  ...iir,
  bank: {
    sampleRate: rate,
    branches: [
      { gain: 0.5, blocks: [analog, iir] },
      { gain: -1, blocks: [fir] },
    ],
  },
};
describe('Digital designs and signal routing', () => {
  it('represents an empty bank as a direct path independent of the Composer design', () => {
    const direct = compileFilter(iir, true, rate);
    expect(direct.paths).toEqual([]);
    expect(direct.branchTransfers).toEqual([]);
    for (const hz of [0, 1000, rate / 2]) expect(direct.transfer(hz)).toEqual({ re: 1, im: 0 });
    const pass = processor(direct.model);
    expect([1, 0, -0.5, 0.125].map(pass)).toEqual([1, 0, -0.5, 0.125]);
    expect(magnitude(compileFilter(iir, false, rate).transfer(rate / 2))).toBeLessThan(0.01);
  });

  for (const response of ['lowpass', 'highpass', 'bandpass', 'bandstop'] as const) {
    it('sets the IIR half-power edges for ' + response, () => {
      for (const order of [2, 6, 20]) {
        const d = { ...defaultDigital, order, response };
        const model = designDigital(d);
        for (const edge of response.startsWith('band') ? [d.cutoff, d.upper] : [d.cutoff]) {
          expect(magnitude(digitalResponse(model, (2 * Math.PI * edge) / rate))).toBeCloseTo(Math.SQRT1_2, 10);
        }
      }
    });
    it('produces symmetric FIR coefficients for ' + response, () => {
      const d = { ...defaultDigital, kind: 'FIR' as const, response };
      const model = designDigital(d);
      if (!('taps' in model)) throw Error();
      expect(model.taps).toEqual(model.taps.slice().reverse());
      const pass = response === 'highpass' ? 24000 : response === 'bandpass' ? 4000 : 0;
      expect(magnitude(digitalResponse(model, (2 * Math.PI * pass) / rate))).toBeCloseTo(1, 10);
    });
  }
  it('agrees in magnitude and phase with the impulse response of a mixed cascade and difference', () => {
    for (const sampleRate of [44100, 48000, 96000]) {
      const { model, transfer } = compileFilter(mixed, true, sampleRate);
      const filter = processor(model);
      const h = Array.from({ length: 4096 }, (_, i) => filter(i === 0 ? 1 : 0));
      for (const f of [0, 500, 2200, 4000, 8000, sampleRate / 2]) {
        const w = (2 * Math.PI * f) / sampleRate;
        const expected = transfer(f);
        expect(h.reduce((sum, y, n) => sum + y * Math.cos(w * n), 0)).toBeCloseTo(expected.re, 9);
        expect(h.reduce((sum, y, n) => sum - y * Math.sin(w * n), 0)).toBeCloseTo(expected.im, 9);
      }
    }
  });
  it('cancels identical branches, preserving independent states', () => {
    const bank = { sampleRate: rate, branches: [1, -1].map((gain) => ({ gain, blocks: [analog, iir, fir] })) };
    const { model, transfer } = compileFilter({ ...analog, bank }, true, rate);
    expect(magnitude(transfer(1500))).toBe(0);
    const p = processor(model);
    for (let i = 0; i < 256; i++) expect(p(Math.sin(i))).toBe(0);
  });
  it('round-trips snapshots and rejects invalid or recursive designs', () => {
    expect(parseProject(JSON.parse(JSON.stringify(mixed)))).toEqual(mixed);
    expect(snapshotBlock(mixed)).toEqual(iir);
    expect(() =>
      parseProject({ ...analog, bank: { sampleRate: rate, branches: [{ gain: 1, blocks: [mixed] }] } }),
    ).toThrow();
    expect(() => parseProject({ ...analog, digital: { ...defaultDigital, taps: 32 } })).toThrow();
    expect(() => compileFilter(mixed, true, 8000)).toThrow();
  });
});

describe('filter bank bypass', () => {
  it('omits only disabled blocks from DSP and transfer while keeping the original tuning slots', () => {
    const bank = { sampleRate: rate, branches: [
      { gain: 0.5, blocks: [{ ...analog, bypassed: true }, iir] },
      { gain: -1, blocks: [{ ...fir, bypassed: true }] },
    ] };
    const project = parseProject(JSON.parse(JSON.stringify({ ...analog, bank })));
    expect(project.bank?.branches[0].blocks[0].bypassed).toBe(true);
    const compiled = compileFilter(project, true, rate);
    const reference = compileFilter(iir, false, rate);
    expect(compiled.paths[0].chain).toHaveLength(2);
    expect(compiled.branchTransfers[1](500)).toEqual({ re: -1, im: 0 });
    for (const f of [0, 1000, 8000]) {
      const expected = reference.transfer(f);
      expect(compiled.transfer(f)).toEqual({ re: 0.5 * expected.re - 1, im: 0.5 * expected.im });
    }
    const run = processor(compiled.model), filter = processor(reference.model);
    for (let n = 0; n < 128; n++) {
      const x = Math.sin(n);
      expect(run(x)).toBe(0.5 * filter(x) - x);
    }
  });

  it('rejects invalid switch values in imported blocks', () => {
    const bank = { sampleRate: rate, branches: [{ gain: 1, blocks: [{ ...analog, bypassed: 'false' }] }] };
    expect(() => parseProject({ ...analog, bank })).toThrow();
  });
});
