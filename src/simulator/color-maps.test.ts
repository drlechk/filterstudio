import { describe, expect, it } from 'vitest';
import { applyStops, colorMaps, colorRamp, paletteFor } from './color-maps';

describe('shared spectrogram and waterfall color scales', () => {
  it.each(colorMaps)('uses the same low-to-high stops for %s in the raster, plot and legend', name => {
    const stops: [number, string][] = [];
    const gradient = { addColorStop: (offset: number, color: string) => { stops.push([offset, color]); } };
    applyStops(gradient, name);
    const palette = paletteFor(name);
    expect(palette).toHaveLength(256);
    expect(stops[0][0]).toBe(0);
    expect(stops.at(-1)?.[0]).toBe(1);
    expect(colorRamp(name)).toBe('linear-gradient(to right,' + stops.map(([, color]) => color).join(',') + ')');
    for (const [offset, color] of stops) {
      const expected = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
      palette[Math.round(offset * 255)].forEach((value, i) => {
        expect(Math.abs(value - expected[i])).toBeLessThanOrEqual(2);
      });
    }
  });

  it('retains the original Studio colors and offers distinct alternatives', () => {
    expect(paletteFor('Studio')[0]).toEqual([17, 23, 45]);
    expect(paletteFor('Studio')[255]).toEqual([255, 242, 221]);
    expect(new Set(colorMaps.map(map => paletteFor(map)[128].join(','))).size).toBe(colorMaps.length);
  });
});
