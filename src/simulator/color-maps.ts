// Low to high level. The same stops drive the raster, waterfall, legends and PNG.
const stops = {
  Studio: ['#11172d', '#2a3f77', '#256c88', '#41988a', '#b6c977', '#f4c160', '#f57148', '#fff2dd'],
  Viridis: ['#440154', '#472d7b', '#3b528b', '#2c728e', '#21918c', '#28ae80', '#5ec962', '#addc30', '#fde725'],
  Magma: ['#000004', '#1d1147', '#51127c', '#832681', '#b73779', '#e75263', '#fc8961', '#fec488', '#fcfdbf'],
  Inferno: ['#000004', '#210c4a', '#57106e', '#8a226a', '#bc3754', '#ed6925', '#fca50a', '#f7d13d', '#fcffa4'],
  Turbo: ['#30123b', '#466be3', '#28bceb', '#32f298', '#a4fc3c', '#eecf3a', '#fb7e21', '#d02f05', '#7a0403'],
  Gray: ['#000000', '#ffffff'],
};

export type ColorMap = keyof typeof stops;
export const colorMaps = Object.keys(stops) as ColorMap[];
const palettes = new Map<ColorMap, number[][]>();

export function paletteFor(name: ColorMap) {
  const cached = palettes.get(name);
  if (cached) return cached;
  const colors = stops[name];
  const palette = Array.from({ length: 256 }, (_, i) => {
    const x = (i / 255) * (colors.length - 1);
    const j = Math.min(colors.length - 2, Math.floor(x));
    return [1, 3, 5].map(k => {
      const a = parseInt(colors[j].slice(k, k + 2), 16);
      const b = parseInt(colors[j + 1].slice(k, k + 2), 16);
      return Math.round(a + (x - j) * (b - a));
    });
  });
  palettes.set(name, palette);
  return palette;
}

export const colorRamp = (name: ColorMap) => `linear-gradient(to right,${stops[name].join(',')})`;

export function applyStops(gradient: CanvasGradient, name: ColorMap) {
  const colors = stops[name];
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}
