import { describe, expect, it } from 'vitest';
import { defaultDigital, designDigital, digitalResponse } from './digital';
import { defaultDigitalTolerance, designDigitalTolerance, digitalMaskLimit, meetsDigitalMask } from './digital-tolerance';
import { blockEdge, compileFilter } from './filter-bank';
import { decibels, magnitude } from './network';
import { createCircuit, defaultSettings, parseProject } from './project';
import { defaultTolerance, moveToleranceEdge, toleranceRegions, validateTolerance } from './tolerance';
import type { DigitalDesign, Project, ToleranceSpec } from './types';

const rate = defaultDigital.sampleRate;
const masks: ToleranceSpec[] = [
  { response: 'lowpass', passband: [3000], stopband: [5200], passbandLoss: 0.1, stopbandLoss: 50 },
  { response: 'highpass', passband: [21000], stopband: [18000], passbandLoss: 1, stopbandLoss: 45 },
  { response: 'bandpass', passband: [3000, 6200], stopband: [1700, 9100], passbandLoss: 0.4, stopbandLoss: 42 },
  { response: 'bandstop', passband: [1200, 9200], stopband: [2100, 5100], passbandLoss: 0.5, stopbandLoss: 40 },
];

// Evaluate the actual complex transfer independently of the order search,
// including the exact mask boundaries, DC and Nyquist.
function checkBands(spec: ToleranceSpec, sampleRate: number, gain: (f: number) => number) {
  const regions = toleranceRegions(spec, 0, sampleRate / 2);
  function samples([a, b]: number[]) {
    return Array.from({ length: 4097 }, (_, i) => gain(a + (b - a) * i / 4096));
  }
  for (const band of regions.passband)
    expect(Math.min(...samples(band))).toBeGreaterThanOrEqual(10 ** (-spec.passbandLoss / 20) - 1e-10);
  for (const band of regions.stopband)
    expect(Math.max(...samples(band))).toBeLessThanOrEqual(10 ** (-spec.stopbandLoss / 20) + 1e-10);
}

function project(digital: DigitalDesign): Project {
  return {
    version: 1, name: 'mask', digital, settings: defaultSettings, z2: 50,
    tolerance: defaultTolerance(defaultSettings), ...createCircuit([]), sweep: { min: 1, max: 10000, points: 200 },
  };
}

describe('Digital tolerance designs', () => {
  for (const kind of ['IIR', 'FIR'] as const) {
    for (const spec of masks) {
      it(`meets both bands of the ${kind} ${spec.response} mask`, () => {
        const d = designDigitalTolerance({ ...defaultDigital, kind }, spec);
        const model = designDigital(d);
        const gain = (f: number) => magnitude(digitalResponse(model, 2 * Math.PI * f / rate));
        checkBands(spec, rate, gain);
        if ('sections' in model) {
          expect(d.order).toBe(2 * model.sections.length);
          for (const f of spec.passband.length === 2 ? [d.cutoff, d.upper] : [d.cutoff])
            expect(gain(f)).toBeCloseTo(Math.SQRT1_2, 9);
        } else {
          expect(model.taps).toEqual(model.taps.slice().reverse());
          expect(d.taps % 2).toBe(1);
        }
        const original = project(d);
        expect(parseProject(JSON.parse(JSON.stringify(original)))).toEqual(original);
      });
    }
    it(`redesigns a saved ${kind} block at the shared sample rate`, () => {
      const spec = masks[0];
      const block = project(designDigitalTolerance({ ...defaultDigital, kind }, spec));
      expect(blockEdge(block)).toBe(spec.stopband[0]);
      const bank = { sampleRate: 96000, branches: [{ gain: 1, blocks: [block] }] };
      const loaded = parseProject(JSON.parse(JSON.stringify({ ...block, bank })));
      expect(loaded.bank).toEqual(bank);
      const { transfer } = compileFilter(loaded, true, bank.sampleRate);
      checkBands(spec, bank.sampleRate, f => magnitude(transfer(f)));
      expect(() => compileFilter(loaded, true, spec.stopband[0] * 2)).toThrow('Abtastrate');
    });
    it(`rejects invalid and unreachable ${kind} masks`, () => {
      const d = { ...defaultDigital, kind };
      const spec = masks[0];
      for (const patch of [{ stopband: [rate / 2] }, { passband: [9000] }, { passbandLoss: 0 }, { stopbandLoss: 90 }])
        expect(() => designDigitalTolerance(d, { ...spec, ...patch })).toThrow();
      expect(() => designDigitalTolerance(d, { ...spec, stopband: [3001] })).toThrow(kind === 'IIR' ? '20' : '1025');
    });
  }

  it('uses the smallest supported even Butterworth order after prewarping', () => {
    const d = designDigitalTolerance(defaultDigital, defaultDigitalTolerance(defaultDigital));
    expect(d.order).toBe(8);
    // With Ap = 1 dB the 21/18 kHz high-pass reaches 45.1019 dB at n = 8.
    expect(designDigitalTolerance(defaultDigital, masks[1]).order).toBe(8);
    expect(designDigitalTolerance(defaultDigital, { ...masks[1], stopbandLoss: 45.2 }).order).toBe(10);
  });

  it.each(['Hamming', 'Blackman', 'Hann'] as const)('checks sidelobes for the %s FIR window', window => {
    const spec = { ...masks[0], stopbandLoss: 60 };
    const d = designDigitalTolerance({ ...defaultDigital, kind: 'FIR', window }, spec);
    const model = designDigital(d);
    checkBands(spec, rate, f => magnitude(digitalResponse(model, 2 * Math.PI * f / rate)));
    expect(meetsDigitalMask(designDigital({ ...d, taps: d.taps - 2 }), spec, rate)).toBe(false);
  });

  it('rejects a Hann sidelobe that violates the mask despite compliant band edges', () => {
    const spec = { ...masks[0], stopbandLoss: 60 };
    const d = { ...defaultDigital, kind: 'FIR' as const, window: 'Hann' as const, cutoff: 4100, taps: 75 };
    const model = designDigital(d);
    const loss = (f: number) => -decibels(digitalResponse(model, 2 * Math.PI * f / rate));
    expect(loss(3000)).toBeLessThan(0.1);
    expect(loss(5200)).toBeGreaterThan(60);
    expect(loss(5400)).toBeLessThan(44);
    expect(meetsDigitalMask(model, spec, rate)).toBe(false);
    expect(designDigitalTolerance(d, spec).taps).toBe(147);
  });

  it('keeps new masks and dragged outer edges strictly below Nyquist', () => {
    for (const sampleRate of [10, 8000, 44100, 96000]) {
      for (const { response } of masks) {
        const spec = defaultDigitalTolerance({ ...defaultDigital, sampleRate, response });
        expect(validateTolerance(spec)).toBeNull();
        expect(Math.max(...spec.stopband, ...spec.passband)).toBeLessThan(sampleRate / 2);
      }
      const spec = defaultDigitalTolerance({ ...defaultDigital, sampleRate });
      const moved = moveToleranceEdge(spec, 'stopband', 0, sampleRate, digitalMaskLimit(sampleRate));
      expect(moved.stopband[0]).toBeLessThan(sampleRate / 2);
      expect(moved.stopband[0]).toBeCloseTo(sampleRate / 2);
    }
  });

  it('rejects stale digital masks without changing the analog mask', () => {
    const d = designDigitalTolerance(defaultDigital, masks[0]);
    for (const patch of [{ cutoff: 400 }, { tolerance: masks[1] }, { bandMethod: 'other' }])
      expect(() => parseProject({ ...project(d), digital: { ...d, ...patch } })).toThrow();
  });
});
