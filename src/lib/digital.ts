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
// A manual design can run at a lower rate than its inactive design parameters.
export function parameterDesign(d: DigitalDesign): DigitalDesign {
  const { manual: _manual, tolerance: _tolerance, ...params } = d;
  return edge(params) < d.sampleRate / 2 ? params : { ...params, cutoff: d.sampleRate / 8, upper: d.sampleRate / 4 };
}
export const bandDesign = (d: DigitalDesign) => d.response === 'bandpass' || d.response === 'bandstop';
export const edge = (d: DigitalDesign) => d.manual ? 0 : (bandDesign(d) ? d.upper : d.cutoff);
/** Center of the linear-phase FIR band or bilinear IIR band. */
export function digitalReference(d: DigitalDesign) {
  if (!bandDesign(d)) return d.cutoff;
  if (d.kind === 'FIR') return (d.cutoff + d.upper) / 2;
  const warp = (f: number) => Math.tan(Math.PI * f / d.sampleRate);
  return d.sampleRate / Math.PI * Math.atan(Math.sqrt(warp(d.cutoff) * warp(d.upper)));
}
export type DigitalModel = { taps: number[]; stages?: number[][] } | { sections: number[][] };

export const maxStages = 12;
export const maxFirOrder = 1024;
export const unityStage = (kind: DigitalDesign['kind']) => kind === 'IIR' ? [1, 0, 0, 0, 0] : [1];
export const stableSection = ([, , , a1, a2]: number[]) => Math.abs(a2) < 1 && Math.abs(a1) < 1 + a2;

function convolve(x: number[], y: number[]) {
  const result = Array<number>(x.length + y.length - 1).fill(0);
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < y.length; j++) result[i + j] += x[i] * y[j];
  return result;
}

const tau = 2 * Math.PI;
export function validateDigital(d: DigitalDesign, rate = d.sampleRate) {
  if (
    !['IIR', 'FIR'].includes(d.kind) ||
    !['lowpass', 'highpass', 'bandpass', 'bandstop'].includes(d.response) ||
    !['Hamming', 'Blackman', 'Hann'].includes(d.window) ||
    (d.bandMethod !== undefined && !['butterworth', 'cascade'].includes(d.bandMethod)) ||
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
  if (d.manual !== undefined) {
    const rows = d.manual;
    if (d.tolerance || !Array.isArray(rows) || !rows.length || rows.length > maxStages ||
        rows.some(row => !Array.isArray(row) || !row.length || row.length > maxFirOrder + 1 ||
          (d.kind === 'IIR' && row.length !== 5) ||
          row.some(value => !Number.isFinite(value) || Math.abs(value) > 1e6)) ||
        (d.kind === 'FIR' && rows.reduce((n, row) => n + row.length - 1, 0) > maxFirOrder))
      throw Error('Ungültige Stufen oder Koeffizienten.');
    return;
  }
  if ((bandDesign(d) && d.upper <= d.cutoff) || edge(d) >= rate / 2)
    throw Error('Grenzfrequenzen müssen aufsteigend unter der halben Abtastrate liegen.');
}

// Use the same centered kernel for the design and its visual derivation.
// Only the derivation needs to retain the two intermediate sequences.
export function firKernel(d: DigitalDesign, rate = d.sampleRate) {
  const m = (d.taps - 1) / 2;
  const reference = d.response === 'highpass' ? rate / 2 : d.response === 'bandpass' ? (d.cutoff + d.upper) / 2 : 0;
  function window(i: number) {
    const w = Math.PI * (i - m) / m;
    return d.window === 'Hann'
      ? 0.5 + 0.5 * Math.cos(w)
      : d.window === 'Hamming'
        ? 0.54 + 0.46 * Math.cos(w)
        : 0.42 + 0.5 * Math.cos(w) + 0.08 * Math.cos(2 * w);
  }
  function ideal(i: number) {
    const x = i - m;
    const low = (f: number) => x ? Math.sin((tau * x * f) / rate) / (Math.PI * x) : (2 * f) / rate;
    const pass = bandDesign(d) ? low(d.upper) - low(d.cutoff) : low(d.cutoff);
    return d.response === 'highpass' || d.response === 'bandstop' ? Number(!x) - pass : pass;
  }
  const norm = (values: number[]) =>
    values.reduce((sum, c, i) => sum + c * Math.cos(((tau * reference) / rate) * (i - m)), 0);
  return { m, reference, window, ideal, norm };
}

export function windowedSinc(d: DigitalDesign, rate: number) {
  const kernel = firKernel(d, rate);
  const taps = Array.from({ length: d.taps }, (_, i) => kernel.window(i) * kernel.ideal(i));
  const norm = kernel.norm(taps);
  if (norm < 1e-10) return null;
  return { taps: taps.map((v) => v / norm) };
}

function normalizeSection(b: number[], a0: number, a1: number, a2: number) {
  const row = [...b, a1, a2].map((n) => n / a0);
  if (!(Math.abs(row[4]) < 1 && Math.abs(row[3]) < 1 + row[4]))
    throw Error('Abtastrate und Grenzfrequenzen liegen zu weit auseinander.');
  return row;
}

// Transform an n-pole Butterworth prototype into n real biquads. The
// reciprocal poles for band-stop give the same set of denominators.
function butterworthBand(d: DigitalDesign, rate: number) {
  const n = d.order / 2;
  const lo = Math.tan(Math.PI * d.cutoff / rate);
  const hi = Math.tan(Math.PI * d.upper / rate);
  const center2 = lo * hi, width = hi - lo;
  const numerator = d.response === 'bandpass'
    ? [width, 0, -width]
    : [1 + center2, 2 * (center2 - 1), 1 + center2];
  // Bilinear transform of s² + a s + b.
  const section = (a: number, b: number) =>
    normalizeSection(numerator, 1 + a + b, 2 * (b - 1), 1 - a + b);
  const sections: number[][] = [];
  if (n % 2) sections.push(section(width, center2));
  for (let i = 1; i <= Math.floor(n / 2); i++) {
    // Solve s² - width·p·s + center² = 0 for each upper-half-plane
    // prototype pole p. Use the root product to avoid cancellation.
    const angle = Math.PI * (2 * i - 1) / (2 * n);
    const x = -width * Math.sin(angle) / 2, y = width * Math.cos(angle) / 2;
    const re = x * x - y * y - center2, im = 2 * x * y;
    const v = Math.sqrt((Math.hypot(re, im) - re) / 2);
    const real = x + im / (2 * v), imag = y + v;
    const norm = real * real + imag * imag;
    const ratio = center2 / norm;
    sections.push(section(-2 * real, norm), section(-2 * real * ratio, center2 * ratio));
  }
  return { sections };
}

// Bilinear Butterworth SOS for low/high pass. For band filters map the
// prewarped edges to each biquad's half-power points, compensating repeats.
function iir(d: DigitalDesign, rate: number) {
  if (bandDesign(d) && d.bandMethod === 'butterworth') return butterworthBand(d, rate);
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
    return normalizeSection(b, a0, a1, a2);
  });
  return { sections };
}

export function designDigital(d: DigitalDesign, rate = d.sampleRate): DigitalModel {
  validateDigital(d, rate);
  if (d.manual) return d.kind === 'IIR'
    ? { sections: d.manual }
    : { stages: d.manual, taps: d.manual.reduce(convolve) };
  if (d.kind === 'IIR') return iir(d, rate);
  const model = windowedSinc(d, rate);
  if (!model) throw Error('Für diesen Frequenzbereich werden mehr FIR-Koeffizienten benötigt.');
  return model;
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
  let h = { re: 1, im: 0 };
  if ('taps' in model) {
    if (!model.stages) return polynomial(model.taps);
    // Evaluate the same factors as playback to retain deep notches.
    for (const row of model.stages) h = multiply(h, polynomial(row));
    return h;
  }
  for (const [b0, b1, b2, a1, a2] of model.sections) {
    const den = polynomial([1, a1, a2]);
    const norm = den.re ** 2 + den.im ** 2;
    h = multiply(multiply(h, polynomial([b0, b1, b2])), { re: den.re / norm, im: -den.im / norm });
  }
  return h;
}
