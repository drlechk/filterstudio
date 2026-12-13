import type { DigitalDesign } from './types';
import type { Complex } from './network';

export const defaultDigital: DigitalDesign = {
  kind: 'IIR',
  response: 'lowpass',
  sampleRate: 48000,
  cutoff: 2000,
  upper: 6000,
  order: 4,
  taps: 129,
  window: 'Hamming',
};
export const bandDesign = (d: DigitalDesign) => d.response === 'bandpass' || d.response === 'bandstop';
export const edge = (d: DigitalDesign) => (bandDesign(d) ? d.upper : d.cutoff);
export type DigitalModel = { taps: number[] } | { sections: number[][] };

const tau = 2 * Math.PI;
export function validateDigital(d: DigitalDesign, rate = d.sampleRate) {
  if (
    !['IIR', 'FIR'].includes(d.kind) ||
    !['lowpass', 'highpass', 'bandpass', 'bandstop'].includes(d.response) ||
    !['Hamming', 'Blackman', 'Hann'].includes(d.window) ||
    !Number.isInteger(d.order) ||
    d.order < 2 ||
    d.order > 20 ||
    d.order % 2 ||
    !Number.isInteger(d.taps) ||
    d.taps < 3 ||
    d.taps > 1025 ||
    d.taps % 2 !== 1 ||
    !Number.isFinite(rate) ||
    rate < 1 ||
    rate > 1e15 ||
    !Number.isFinite(d.cutoff) ||
    !Number.isFinite(d.upper) ||
    d.cutoff <= 0 ||
    d.upper <= 0
  )
    throw Error('Ungültige digitale Filterparameter.');
  if ((bandDesign(d) && d.upper <= d.cutoff) || edge(d) >= rate / 2)
    throw Error('Grenzfrequenzen müssen aufsteigend unter der halben Abtastrate liegen.');
}

// Windowed sinc, odd length and exact symmetry. Normalize at a passband reference.
function fir(d: DigitalDesign, rate: number) {
  const m = (d.taps - 1) / 2;
  const taps = Array.from({ length: d.taps }, (_, i) => {
    const x = i - m,
      w = (Math.PI * x) / m;
    const window =
      d.window === 'Hann'
        ? 0.5 + 0.5 * Math.cos(w)
        : d.window === 'Hamming'
          ? 0.54 + 0.46 * Math.cos(w)
          : 0.42 + 0.5 * Math.cos(w) + 0.08 * Math.cos(2 * w);
    const low = (f: number) => (x ? Math.sin((tau * x * f) / rate) / (Math.PI * x) : (2 * f) / rate);
    const pass = bandDesign(d) ? low(d.upper) - low(d.cutoff) : low(d.cutoff);
    return window * (d.response === 'highpass' || d.response === 'bandstop' ? Number(!x) - pass : pass);
  });
  const f = d.response === 'highpass' ? rate / 2 : d.response === 'bandpass' ? (d.cutoff + d.upper) / 2 : 0;
  const norm = taps.reduce((sum, c, i) => sum + c * Math.cos(((tau * f) / rate) * (i - m)), 0);
  if (norm < 1e-10) throw Error('Für diesen Frequenzbereich werden mehr FIR-Koeffizienten benötigt.');
  return { taps: taps.map((v) => v / norm) };
}

// Bilinear Butterworth SOS for low/high pass. For band filters map the
// prewarped edges to each biquad's half-power points, compensating repeats.
function iir(d: DigitalDesign, rate: number) {
  const count = d.order / 2,
    k = Math.tan((Math.PI * d.cutoff) / rate);
  const sections = Array.from({ length: count }, (_, i) => {
    let b: number[], a0: number, a1: number, a2: number;
    if (bandDesign(d)) {
      const hi = Math.tan((Math.PI * d.upper) / rate),
        center = k * hi;
      const factor = Math.sqrt(2 ** (1 / count) - 1),
        pass = d.response === 'bandpass';
      const width = (hi - k) * (pass ? 1 / factor : factor);
      a0 = 1 + width + center;
      a1 = 2 * (center - 1);
      a2 = 1 - width + center;
      b = pass ? [width, 0, -width] : [1 + center, a1, 1 + center];
    } else {
      const width = 2 * k * Math.cos((Math.PI * (2 * i + 1)) / (2 * d.order));
      a0 = 1 + width + k * k;
      a1 = 2 * (k * k - 1);
      a2 = 1 - width + k * k;
      b = d.response === 'lowpass' ? [k * k, 2 * k * k, k * k] : [1, -2, 1];
    }
    const row = [...b, a1, a2].map((n) => n / a0);
    if (!(Math.abs(row[4]) < 1 && Math.abs(row[3]) < 1 + row[4]))
      throw Error('Abtastrate und Grenzfrequenzen liegen zu weit auseinander.');
    return row;
  });
  return { sections };
}

export function designDigital(d: DigitalDesign, rate = d.sampleRate): DigitalModel {
  validateDigital(d, rate);
  return d.kind === 'FIR' ? fir(d, rate) : iir(d, rate);
}
export const multiply = (a: Complex, b: Complex) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export function digitalResponse(model: DigitalModel, w: number) {
  const z = { re: Math.cos(w), im: -Math.sin(w) };
  function polynomial(a: number[]) {
    let v = { re: 0, im: 0 };
    for (let i = a.length - 1; i >= 0; i--) {
      v = multiply(v, z);
      v.re += a[i];
    }
    return v;
  }
  if ('taps' in model) return polynomial(model.taps);
  let h = { re: 1, im: 0 };
  for (const [b0, b1, b2, a1, a2] of model.sections) {
    const den = polynomial([1, a1, a2]);
    const norm = den.re ** 2 + den.im ** 2;
    h = multiply(multiply(h, polynomial([b0, b1, b2])), { re: den.re / norm, im: -den.im / norm });
  }
  return h;
}
