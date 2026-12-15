import { bandDesign, designDigital, digitalResponse, validateDigital, windowedSinc, type DigitalModel } from './digital';
import { bandEdges, isBandResponse } from './frequency';
import { MAX_MASK_FREQUENCY, toleranceRegions, validateTolerance } from './tolerance';
import type { DigitalDesign, ToleranceSpec } from './types';

export const digitalMaskLimit = (rate: number) => Math.min(MAX_MASK_FREQUENCY, rate / 2 * (1 - Number.EPSILON));

export function defaultDigitalTolerance(d: DigitalDesign): ToleranceSpec {
  const max = Math.min(MAX_MASK_FREQUENCY, 1 + (digitalMaskLimit(d.sampleRate) - 1) * 0.95);
  // For very low rates, distribute edges within the available interval above 1 Hz.
  const gap = (max - 1) / 5;
  const low = max < 8 ? 1 + 2 * gap : Math.max(2, Math.min(d.cutoff, max / 4));
  const high = max < 8 ? 1 + 3 * gap : d.upper > low && d.upper <= max / 2 ? d.upper : 2 * low;
  const inner = bandDesign(d) ? [low, high] : [low];
  const left = max < 8 ? 1 + gap : low / 2;
  const right = max < 8 ? 1 + 4 * gap : (bandDesign(d) ? high : low) * 2;
  const outer = bandDesign(d) ? [left, right] : [d.response === 'highpass' ? left : right];
  return {
    response: d.response,
    passband: d.response === 'bandstop' ? outer : inner,
    stopband: d.response === 'bandstop' ? inner : outer,
    passbandLoss: 0.5,
    stopbandLoss: 40,
  };
}

export function butterworthOrder(rate: number, spec: ToleranceSpec) {
  const warp = (f: number) => Math.tan(Math.PI * f / rate);
  const p = spec.passband.map(warp), s = spec.stopband.map(warp);
  const band = isBandResponse(spec.response);
  const inverse = spec.response === 'highpass' || spec.response === 'bandstop';
  // Center the inner band in the prewarped domain. The closer outer
  // edge limits the selectivity when the transitions are asymmetric.
  const inner = inverse ? s : p;
  const center2 = band ? inner[0] * inner[1] : 0;
  const distance = (x: number) => band ? Math.abs(x - center2 / x) : x;
  const pass = inverse ? Math.min(...p.map(distance)) : Math.max(...p.map(distance));
  const stop = inverse ? Math.max(...s.map(distance)) : Math.min(...s.map(distance));
  const ratio = inverse ? pass / stop : stop / pass;
  const ep = Math.expm1(spec.passbandLoss * Math.LN10 / 10);
  const es = Math.expm1(spec.stopbandLoss * Math.LN10 / 10);
  const required = Math.log(es / ep) / (2 * Math.log(ratio));
  const order = 2 * Math.max(1, Math.ceil((band ? required : required / 2) - 1e-12));
  return { order, required, ratio, pass, stop, ep, es, band, inverse, center2 };
}

function butterworth(d: DigitalDesign, spec: ToleranceSpec): DigitalDesign {
  const { order, ratio, pass, stop, ep, es, band, inverse, center2 } = butterworthOrder(d.sampleRate, spec);
  if (!Number.isFinite(order) || order > 20 || ratio <= 1)
    throw Error('Die Toleranzmaske erfordert eine IIR-Ordnung über 20. Übergangsbereich verbreitern oder Dämpfungsvorgaben lockern.');
  const unwarp = (x: number) => Math.atan(x) * d.sampleRate / Math.PI;
  // Split the available margin between the two constraints in log frequency.
  const n = band ? order / 2 : order;
  const critical = Math.sqrt(pass * stop) * (ep * es) ** ((inverse ? 1 : -1) / (4 * n));
  const edges = band ? bandEdges({ cutoff: Math.sqrt(center2), bandwidth: critical }) : null;
  return {
    ...d, response: spec.response, order, tolerance: spec,
    cutoff: unwarp(edges?.lower ?? critical),
    ...(edges && { upper: unwarp(edges.upper), bandMethod: 'butterworth' as const }),
  };
}

// A symmetric FIR has a real, zero-phase cosine series. Clenshaw evaluation
// keeps the length search cheap even for a rejected 1025-tap candidate.
function firMeetsMask(taps: number[], spec: ToleranceSpec, rate: number) {
  const m = (taps.length - 1) / 2;
  function amplitude(f: number) {
    const x = 2 * Math.cos(2 * Math.PI * f / rate);
    let b = 0, c = 0;
    for (let i = 0; i < m; i++) {
      const a = taps[i] + x * b - c;
      c = b;
      b = a;
    }
    return taps[m] + x * b - 2 * c;
  }
  const floor = 10 ** (-spec.passbandLoss / 20);
  const ceiling = 10 ** (-spec.stopbandLoss / 20);
  const regions = toleranceRegions(spec, 0, rate / 2);
  // Reject at exact edges first. Also probe the first sidelobes before
  // scanning the full bands, since an edge may sit on a transmission zero.
  if (spec.passband.some(f => amplitude(f) < floor)) return false;
  for (const [lo, hi] of regions.stopband) {
    for (let i = 0; i <= 8; i++) {
      const offset = i * rate / (4 * taps.length);
      if (offset > hi - lo) break;
      if (Math.abs(amplitude(lo + offset)) > ceiling || Math.abs(amplitude(hi - offset)) > ceiling) return false;
    }
  }
  const pass = (f: number) => floor - amplitude(f);
  const stop = (f: number) => Math.abs(amplitude(f)) - ceiling;
  function check([lo, hi]: number[], violation: (f: number) => number) {
    const count = Math.max(2, Math.ceil(16 * taps.length * (hi - lo) / rate));
    const step = (hi - lo) / count;
    let left = violation(lo), mid = violation(lo + step);
    if (left > 0 || mid > 0) return false;
    for (let i = 2; i <= count; i++) {
      const right = violation(i === count ? hi : lo + i * step);
      if (right > 0) return false;
      // Refine sampled maxima and the first/last interval, where a peak
      // between the grid and the mask edge can otherwise go unnoticed.
      if ((mid >= left && mid >= right) || i === 2 || i === count) {
        let a = lo + (i - 2) * step, b = lo + i * step;
        for (let j = 0; j < 20; j++) {
          const u = (2 * a + b) / 3, v = (a + 2 * b) / 3;
          const fu = violation(u), fv = violation(v);
          if (fu > 0 || fv > 0) return false;
          if (fu < fv) a = u;
          else b = v;
        }
      }
      left = mid;
      mid = right;
    }
    return true;
  }
  return regions.passband.every(r => check(r, pass)) && regions.stopband.every(r => check(r, stop));
}

export function meetsDigitalMask(model: DigitalModel, spec: ToleranceSpec, rate: number) {
  if ('taps' in model) return firMeetsMask(model.taps, spec, rate);
  // Butterworth bands are monotone on either side of the center.
  function gain(f: number) {
    const h = digitalResponse(model, 2 * Math.PI * f / rate);
    return Math.hypot(h.re, h.im);
  }
  const regions = toleranceRegions(spec, 0, rate / 2);
  return regions.passband.flat().every(f => gain(f) >= 10 ** (-spec.passbandLoss / 20) * (1 - 1e-10)) &&
    regions.stopband.flat().every(f => gain(f) <= 10 ** (-spec.stopbandLoss / 20) * (1 + 1e-10));
}

export function designDigitalTolerance(d: DigitalDesign, spec: ToleranceSpec): DigitalDesign {
  if (validateTolerance(spec)) throw Error('Ungültiges Toleranzschema in der Datei.');
  if (Math.max(...spec.passband, ...spec.stopband) >= d.sampleRate / 2)
    throw Error('Grenzfrequenzen müssen aufsteigend unter der halben Abtastrate liegen.');
  if (d.kind === 'IIR') {
    const candidate = butterworth(d, spec);
    if (meetsDigitalMask(designDigital(candidate), spec, d.sampleRate)) return candidate;
    throw Error('Abtastrate und Grenzfrequenzen liegen zu weit auseinander.');
  }
  const [cutoff, upper] = spec.passband.map((p, i) => (p + spec.stopband[i]) / 2);
  const base = { ...d, response: spec.response, cutoff, upper: upper ?? d.upper, tolerance: spec };
  validateDigital(base);
  // Window sidelobes are not monotone in length. Test each supported odd length.
  for (let taps = 3; taps <= 1025; taps += 2) {
    const candidate = { ...base, taps };
    const model = windowedSinc(candidate, d.sampleRate);
    if (model && meetsDigitalMask(model, spec, d.sampleRate)) return candidate;
  }
  throw Error('Mit diesem Fenster und bis zu 1025 Koeffizienten wurde kein passender FIR-Filter gefunden. Fenster wechseln oder Übergangsbereich verbreitern.');
}
