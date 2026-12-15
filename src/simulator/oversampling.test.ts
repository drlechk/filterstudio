import { describe, expect, it } from 'vitest';
import { defaultDigital } from '../lib/digital';
import { compileFilter } from '../lib/filter-bank';
import { magnitude } from '../lib/network';
import { createCircuit, defaultSettings } from '../lib/project';
import type { Project } from '../lib/types';
import { audioEngine, frame, generator, type Signal } from './audio';
import { conversionDelay, factors, oversample } from './oversampling';
import { tuneFilter, tuningTargets } from './tuning';

const rate = 48000;
const tone: Signal = {
  id: 1, layer: 1, layerOp: '+', op: '+', enabled: true, kind: 'sine',
  level: 0.5, frequency: 1500, end: 10000, seconds: 1,
};
const identity = (sampleRate: number) => ({ sampleRate, branches: [{ gain: 1, blocks: [{ taps: [1] }] }] });

function amplitude(samples: ArrayLike<number>, cycles: number) {
  let re = 0, im = 0;
  for (let i = 0; i < samples.length; i++) {
    re += samples[i] * Math.cos(2 * Math.PI * cycles * i);
    im += samples[i] * Math.sin(2 * Math.PI * cycles * i);
  }
  return 2 * Math.hypot(re, im) / samples.length;
}

describe('global oversampling', () => {
  it.each(factors)('runs the complete path %i times per sample with unity DC gain and linear phase', factor => {
    let count = 0;
    const run = oversample(x => { count++; return x; }, factor);
    const h = Array.from({ length: 256 }, (_, n) => run(Number(!n)));
    expect(count).toBe(factor * h.length);
    expect(h.reduce((a, b) => a + b)).toBeCloseTo(1, 12);
    const delay = conversionDelay(factor);
    expect(h.indexOf(Math.max(...h))).toBe(delay);
    for (let i = 0; i < delay; i++) expect(h[i]).toBeCloseTo(h[2 * delay - i], 12);
    expect(amplitude(h, .45) * h.length / 2).toBeCloseTo(1, 4);
  });

  it.each([2, 4, 8, 16] as const)('rejects both interpolation images and output aliases at %i×', factor => {
    const internal = new Float64Array(2048 * factor);
    let pos = 0;
    const run = oversample(x => {
      internal[pos] = x;
      // Replace the signal with an out-of-band tone that would fold to 6 kHz.
      return Math.sin(2 * Math.PI * .875 * pos++ / factor);
    }, factor);
    const output = Float64Array.from({ length: 2048 }, (_, i) => run(Math.sin(2 * Math.PI * .125 * i)));
    const settled = internal.subarray(1024 * factor);
    expect(amplitude(settled, .125 / factor)).toBeCloseTo(1, 4);
    expect(amplitude(settled, .875 / factor)).toBeLessThan(1e-5);
    expect(amplitude(output.subarray(1024), .125)).toBeLessThan(1e-5);
  });

  it('filters a mixed WDF/IIR/FIR bank at the internal rate while keeping the tone and frames at source rate', () => {
    const project: Project = {
      version: 1, name: 'WDF', settings: defaultSettings, z2: 50, sweep: { min: 10, max: 20000, points: 400 },
      ...createCircuit([{ id: 'l', kind: 'L', connection: 'series', value: .002 }]),
    };
    const bank = { sampleRate: rate, branches: [
      { gain: .6, blocks: [project, { ...project, digital: defaultDigital }] },
      { gain: .4, blocks: [{ ...project, digital: { ...defaultDigital, kind: 'FIR' as const } }] },
    ] };
    const base = compileFilter({ ...project, bank }, true, rate * 4);
    const target = tuningTargets(base)[1];
    const tuned = tuneFilter(base, target, 3900);
    const engine = audioEngine({ model: base.model, factor: 4, signals: [tone] });
    const data = frame(4096);
    for (let i = 0; i < 4096; i += 128) {
      if (i === 2048) engine.replaceFilter(tuned.model);
      engine.render(data, i, 128, []);
    }
    const frequency = tone.frequency / rate;
    expect(amplitude(data[0], frequency)).toBeCloseTo(tone.level, 6);
    expect(data[2]).toEqual(data[3]);
    for (const [i, filter] of [base, tuned].entries()) {
      const measured = amplitude(data[2].subarray(i * 2048 + 1024, i * 2048 + 2048), frequency);
      expect(measured / tone.level).toBeCloseTo(magnitude(filter.transfer(tone.frequency)), 5);
    }
  });

  it('converts the stereo mix after layer operations and preserves channel state between worklet blocks', () => {
    const mic = { ...tone, kind: 'mic' as const, level: 1 };
    const engine = audioEngine({ model: identity(44100 * 8), factor: 8,
      signals: [mic, { ...mic, id: 2, layer: 2, layerOp: '×' }] });
    const data = frame(1024);
    for (let i = 0; i < 1024; i += 128) {
      const samples = Float32Array.from({ length: 128 }, (_, n) => n % 2 ? -1 : 1);
      engine.render(data, i, 128, [[samples, new Float32Array(128)], [samples]]);
    }
    expect(data[0].every(x => x === 1)).toBe(true);
    expect(data[2].subarray(256).every(x => x === 1)).toBe(true);
    expect(data[3].every(x => x === 0)).toBe(true);
  });

  it('switches internal rates without resetting source phase or accepting a different I/O clock', () => {
    const engine = audioEngine({ model: identity(rate), signals: [tone] });
    const dry = generator(rate);
    const data = frame(1024);
    for (const n of [4, 16, 1] as const) {
      engine.replaceFilter(identity(rate * n), n);
      engine.render(data, 0, 1024, []);
      for (const x of data[0]) expect(x).toBe(Math.fround(dry(tone) * tone.level));
      expect(amplitude(data[2].subarray(768), tone.frequency / rate)).toBeCloseTo(tone.level, 4);
    }
    expect(() => engine.replaceFilter(identity(44100 * 4), 4)).toThrow(/clock/);
  });
});
