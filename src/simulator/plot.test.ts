import { describe, expect, it } from 'vitest';
import { appendHistory, timeSlices, type History, bounds, analyzerBand, bin, levelAt, reduceBins, type Plot } from './plot';

const spectrum: Plot = {
  view: 'line', tap: 'both', rate: 48000, step: 10, min: 100, max: 10000,
  levels: { min: -90, max: -15 }, log: false, linear: false, markers: [], horizontal: false,
};

describe('analyzer zoom', () => {
  it('keeps DC on a linear axis and starts a log axis at the first positive bin', () => {
    expect(analyzerBand(0, 24000, 48000, 10, false)).toEqual({ min: 0, max: 24000 });
    expect(analyzerBand(0, 24000, 48000, 10, true)).toEqual({ min: 10, max: 24000 });
    expect(bin(spectrum, 0.5)).toBe(505);
    expect(bin({ ...spectrum, log: true }, 0.5)).toBe(100);
  });

  it('retains a full bin when resolution or sampling rate changes', () => {
    expect(analyzerBand(100, 101, 48000, 10, false)).toEqual({ min: 100, max: 110 });
    expect(analyzerBand(23000, 24000, 44100, 25, true)).toEqual({ min: 22025, max: 22050 });
    expect(analyzerBand(0, 10, 48000, 20, true)).toEqual({ min: 20, max: 40 });
  });

  it('uses the visible level interval for markers on asymmetric waveform and dB axes', () => {
    expect(levelAt(spectrum.levels, 0)).toBe(-90);
    expect(levelAt(spectrum.levels, 1)).toBe(-15);
    expect(levelAt({ min: -.25, max: .75 }, .5)).toBe(.25);
  });

  it('can reproject frozen spectrogram rows without retaining peaks outside the new band', () => {
    const bins = new Float32Array(2401);
    bins[12] = .25;
    bins[120] = .75;
    expect(Math.max(...reduceBins(spectrum, bins, 512))).toBe(.75);
    expect(Math.max(...reduceBins({ ...spectrum, max: 500 }, bins, 512))).toBe(.25);
    expect(Math.max(...reduceBins({ ...spectrum, min: 1500 }, bins, 512))).toBe(0);
    expect(bins[120]).toBe(.75);
  });
});

describe('spectrogram and waterfall history', () => {
  const values = (v: number) => Float32Array.of(0, v, 0, 0, 0);
  const plot: Plot = { ...spectrum, view: 'waterfall', min: 0, max: 40 };

  it('uses the sample clock for both axes and changes a frozen time span without deleting samples', () => {
    const history: History = [];
    for (const end of [500, 1400, 1500]) appendHistory(history, plot, [values(1), values(2)], end, 1000);
    expect(timeSlices(history, 1000).map(s => s.age)).toEqual([1, 0.1, 0]);
    expect(timeSlices(history, 200).map(s => s.age)).toEqual([0.5, 0]);
    expect(timeSlices(history, 2000).map(s => s.age)).toEqual([0.5, 0.05, 0]);
    expect(timeSlices([], 2000)).toEqual([]);
  });

  it('limits storage and retains short peaks in long time windows without changing the raw signal', () => {
    const history: History = [];
    const sample = values(0.5);
    appendHistory(history, plot, [sample, values(1)], 10, 60000);
    appendHistory(history, plot, [values(1), values(0.1)], 20, 60000);
    expect(sample[1]).toBe(0.5);
    expect(history).toHaveLength(1);
    expect(history[0].bins.map(row => row[1])).toEqual([1, 1]);
    expect(history[0].values.map(row => Math.max(...row))).toEqual([1, 1]);
    for (let i = 1; i < 300; i++) appendHistory(history, plot, [values(1), values(2)], i * 500, 60000);
    expect(history.length).toBeLessThanOrEqual(120);
    expect(history.at(-1)?.end).toBe(299 * 500);
    expect(timeSlices(history, 60000)[0].age).toBeGreaterThan(0.98);
  });

  it('keeps the front frequency axis aligned with the time projection and pointer bounds', () => {
    const size = { clientWidth: 800, clientHeight: 450 };
    const heatmap = bounds(size, 'spectrogram');
    const front = bounds(size, 'waterfall');
    expect(front.width + front.dx).toBeCloseTo(heatmap.width);
    expect(front.top + front.height).toBeCloseTo(heatmap.top + heatmap.height);
    expect(front.dy).toBeGreaterThan(0);
    expect(front.dx).toBeGreaterThan(0);
  });
});
