import { describe, expect, it } from 'vitest';
import { analyzerBand, bin, levelAt, reduceBins, type Plot } from './plot';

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
