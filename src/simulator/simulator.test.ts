import { describe, expect, it } from 'vitest';
import { createCircuit, defaultSettings } from '../lib/project';
import { analyzeNetwork, magnitude } from '../lib/network';
import { buildWdf } from '../lib/wdf';
import { wdfTransfer } from '../lib/wdf-response';
import { audioEngine, canListen, clockRate, frame, generator, kinds, type Signal } from './audio';
import { collector, defaultFft, hold, level, spectrum, sweepPoint, windows } from './analysis';

const signal: Signal = {
  id: 1,
  layer: 1,
  op: '+',
  layerOp: '+',
  enabled: true,
  kind: 'sine',
  frequency: 1500,
  end: 10000,
  level: 0.5,
  seconds: 1,
};
const rate = 48000;
const sections = [
  { id: 'a', kind: 'L' as const, connection: 'series' as const, value: 0.002 },
  { id: 'b', kind: 'C' as const, connection: 'shunt' as const, value: 1e-6 },
];
const project = {
  settings: defaultSettings,
  z2: 75,
  ...createCircuit(sections),
  wdf: { sampleRate: rate, prewarpFrequency: 3000 },
};
const model = buildWdf(project, rate, 'adaptor:b');

describe('stereo simulation', () => {
  it('applies signed constants at their exact value and updates a running mix without restarting the tone', () => {
    const dc = { ...signal, kind: 'constant' as const, id: 2, constant: -0.25, level: 0, op: '×' as const };
    const bias = { ...dc, id: 3, layer: 2, constant: 0.125 };
    const engine = audioEngine({ model, signals: [signal, dc, bias] });
    const reference = generator(rate);
    const data = frame(128);
    for (const constant of [-0.25, 0, 2]) {
      engine.configure([signal, { ...dc, constant }, bias]);
      engine.render(data, 0, 128, []);
      for (const x of data[0]) expect(x).toBe(Math.fround(reference(signal) * signal.level * constant + 0.125));
      expect(data[1]).toEqual(data[0]);
    }
  });

  it('removes the last bank block without introducing an oversampling delay or falling back to the Composer', () => {
    const direct = { sampleRate: rate * 4, emptyBank: true as const };
    const engine = audioEngine({ model: direct, factor: 4, signals: [signal] });
    const data = frame(1024);
    engine.render(data, 0, 1024, []);
    expect(data[2]).toEqual(data[0]);
    engine.replaceFilter({ sampleRate: rate * 4, branches: [{ gain: 0.25, blocks: [{ taps: [1] }] }] });
    engine.render(data, 0, 1024, []);
    expect(level(data[2].slice(768)).rms).toBeCloseTo(0.25 * level(data[0].slice(768)).rms, 4);
    engine.replaceFilter(direct);
    engine.render(data, 0, 1024, []);
    expect(data[2].slice(768)).toEqual(data[0].slice(768));
    expect(data[3].slice(768)).toEqual(data[1].slice(768));
  });

  it('uses the Composer WDF at the requested rate and measures normalized S21 across block boundaries', () => {
    const engine = audioEngine({ model, signals: [signal] });
    const data = frame(8192);
    for (let i = 0; i < 8192; i += 128) engine.render(data, i, 128, []);
    const analog = analyzeNetwork(sections, { fRef: 1500, z1: 50, z2: 75 });
    const expected = magnitude(wdfTransfer(analog, rate, 3000)(1500));
    const fft = spectrum(defaultFft);
    const input = fft(data[0].subarray(4096))[128];
    expect(input).toBeCloseTo(0.5, 6);
    expect(fft(data[2].subarray(4096))[128] / input).toBeCloseTo(expected, 6);
    expect(data[3]).toEqual(data[2]);
  });

  it('crossfades live edits without restarting a generator or changing its clock', () => {
    const gain = (value: number) => ({
      sampleRate: rate,
      branches: [{ gain: value, blocks: [{ taps: [1] }] }],
    });
    const tone = { ...signal, frequency: 943 };
    const engine = audioEngine({ model: gain(1), signals: [tone] });
    const reference = generator(rate);
    const block = frame(1024);
    engine.render(block, 0, 170, []);
    engine.replaceFilter(gain(-1));
    engine.render(block, 170, 854, []);
    for (let i = 0; i < 1024; i++) {
      const expected = reference(tone) * tone.level;
      const ratio = Math.min(1, Math.max(0, (i - 170) / 480));
      expect(block[0][i]).toBeCloseTo(expected, 6);
      expect(block[2][i]).toBeCloseTo(expected * (1 - 2 * ratio), 6);
    }
    expect(block[3]).toEqual(block[2]);
    expect(() => engine.replaceFilter({ ...gain(1), sampleRate: 44100 })).toThrow(/clock/);
  });

  it('keeps stereo memory independent and mixes a second mono source at its own level', () => {
    const external = { ...signal, kind: 'mic' as const };
    const engine = audioEngine({ model, signals: [external, { ...external, id: 2, enabled: false }] });
    const block = frame(128),
      left = new Float32Array(128),
      right = left.slice();
    left[0] = 1;
    engine.render(block, 0, 128, [[left, right]]);
    expect(level(block[2]).peak).toBeGreaterThan(0);
    expect(level(block[3]).peak).toBe(0);
    engine.configure([external, { ...external, id: 2, level: 0.25 }]);
    engine.render(block, 0, 128, [[left, right], [left]]);
    expect(block[0][0]).toBe(0.75);
    expect(block[1][0]).toBe(0.25);
  });

  it('combines grouped stereo sources, ignoring disabled operands and empty layers', () => {
    const signals = [1, 2, 3, 4, 5, 6].map(
      (id): Signal => ({
        ...signal,
        kind: 'stream',
        level: 1,
        id,
        layer: Math.ceil(id / 2),
        op: id === 4 ? '×' : '−',
        layerOp: '−',
        enabled: id < 5,
      }),
    );
    const engine = audioEngine({ model, signals });
    const data = frame(1);
    const inputs = [0.8, 0.2, 0.5, 0.25, 1, 1].map((x) => [Float32Array.of(x), Float32Array.of(x / 2)]);
    engine.render(data, 0, 1, inputs);
    expect(data[0][0]).toBeCloseTo(0.8 - 0.2 - 0.5 * 0.25);
    expect(data[1][0]).toBeCloseTo(0.4 - 0.1 - 0.25 * 0.125);
    engine.configure(signals.map((s) => ({ ...s, enabled: s.id !== 1, layerOp: '×', op: '+' })));
    engine.render(data, 0, 1, inputs);
    expect(data[0][0]).toBeCloseTo(0.2 * (0.5 + 0.25) * (1 + 1));
  });

  it('never classifies MHz models as audio and preserves pitch for audio rates', () => {
    expect(canListen(1e6)).toBe(false);
    expect(canListen(0)).toBe(false);
    for (const fs of [44100, 48000, 96000, 192000]) {
      expect(clockRate(fs)).toBe(fs);
      const gen = generator(fs);
      const samples = Float32Array.from({ length: fs / 10 }, () => gen(signal));
      expect(sweepPoint(samples, samples)!.cyclesPerSample * fs).toBeCloseTo(1500, 2);
    }
  });

  it.each(kinds.slice(0, -3))('generates finite, non-silent %s samples', (kind) => {
    const gen = generator(rate);
    const values = Float32Array.from({ length: 4096 }, () => gen({ ...signal, kind }));
    expect(level(values).rms).toBeGreaterThan(0);
    expect(Number.isFinite(level(values).peak)).toBe(true);
  });
});

describe('measurements', () => {
  it.each(windows)('corrects %s amplitude after zero padding', (window) => {
    const fft = spectrum({ ...defaultFft, padding: 4, window });
    const tone = Float32Array.from({ length: 4096 }, (_, i) => 0.8 * Math.cos((i * Math.PI) / 16) + 0.1);
    expect(fft(tone)[512]).toBeCloseTo(0.8, 4);
  });

  it('keeps DC and Nyquist single-sided', () => {
    const fft = spectrum({ ...defaultFft, removeDC: false });
    expect(fft(new Float32Array(4096).fill(0.25))[0]).toBeCloseTo(0.25, 6);
    expect(fft(Float32Array.from({ length: 4096 }, (_, i) => (i % 2 ? 1 : -1)))[2048]).toBeCloseTo(1, 6);
  });

  it('emits only complete windows at the specified overlap and collects independent maxima', () => {
    const ends: number[] = [];
    let peaks: ReturnType<typeof hold> | undefined;
    const collect = collector({ ...defaultFft, removeDC: false }, 1, false, (rows, end) => {
      ends.push(end);
      peaks = hold(peaks, rows);
    });
    const data = frame(2048);
    data[1].fill(0.8);
    data[3].fill(0.2);
    collect(data);
    expect(ends).toEqual([]);
    collect(data);
    data[1].fill(0);
    data[3].fill(0.9);
    collect(data);
    expect(ends).toEqual([4096, 5120, 6144]);
    expect(peaks![0][0]).toBeCloseTo(0.8, 6);
    expect(peaks![1][0]).toBeGreaterThan(0.5);
  });

  it.each(['linear', 'log'] as const)('measures %s sweep levels over full periods', (kind) => {
    const gen = generator(rate);
    const input = Float32Array.from({ length: 8192 }, () => gen({ ...signal, kind })).slice(4096);
    const point = sweepPoint(
      input,
      input.map((x) => x * 0.25),
    )!;
    expect(point.input).toBeCloseTo(1, 2);
    expect(point.output).toBeCloseTo(0.25, 2);
    expect(point.cyclesPerSample * rate).toBeGreaterThan(signal.frequency);
    expect(sweepPoint(new Float32Array(256), new Float32Array(256))).toBeUndefined();
  });
});
