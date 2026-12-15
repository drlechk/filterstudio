import { processor, type FilterModel } from './processor';
import { conversionDelay, oversample, type Factor } from './oversampling';
export const audioRates = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000, 88200, 96000, 176400, 192000];
export const canListen = (rate: number) => audioRates.includes(rate);
// Outside audio rates only the wall clock is slowed down. The WDF, phase
// increments, scope and FFT always use the selected model sample rate.
export const clockRate = (rate: number) => (canListen(rate) ? rate : 48000);
export const kinds = [
  'sine',
  'triangle',
  'square',
  'saw',
  'white',
  'pink',
  'brown',
  'linear',
  'log',
  'impulse',
  'step',
  'constant',
  'file',
  'stream',
  'mic',
] as const;
export type Kind = (typeof kinds)[number];
export type Operation = '+' | '−' | '×';
export type Signal = {
  id: number;
  layer: number;
  op: Operation;
  layerOp: Operation;
  kind: Kind;
  enabled: boolean;
  level: number;
  constant?: number;
  frequency: number;
  end: number;
  seconds: number;
};
export type Source = Signal & { file?: File; url: string; stationName?: string };
export const constantValue = (s: Signal) => s.constant ?? 0.5;
export const external = (kind: Kind) => kind === 'file' || kind === 'stream' || kind === 'mic';
export const sweep = (kind: Kind) => kind === 'linear' || kind === 'log';
export const tonal = (kind: Kind) => ['sine', 'triangle', 'square', 'saw'].includes(kind);

export function generator(rate: number) {
  const clock = clockRate(rate);
  let phase = 0,
    index = 0,
    brown = 0;
  // Independent octave bands for pink noise (Voss-McCartney).
  const bands = new Float64Array(14);
  let sum = 0;
  const noise = () => Math.random() * 2 - 1;
  return (s: Signal) => {
    if (s.kind === 'constant') return constantValue(s);
    const n = index++;
    if (s.kind === 'white') return noise();
    if (s.kind === 'brown') return (brown = brown * 0.995 + noise() * 0.05);
    if (s.kind === 'pink') {
      const band = 31 - Math.clz32(index & -index);
      if (band >= 0 && band < bands.length) {
        sum -= bands[band];
        sum += bands[band] = noise();
      }
      return (sum + noise()) / 6;
    }
    const length = Math.round(s.seconds * clock);
    const pos = n % length;
    if (s.kind === 'impulse') return pos === 0 ? 1 : 0;
    if (s.kind === 'step') return pos < length / 2 ? 1 : 0;
    let f = s.frequency,
      envelope = 1;
    if (sweep(s.kind)) {
      const t = pos / length;
      f = s.kind === 'log' ? f * (s.end / f) ** t : f + (s.end - f) * t;
      envelope = Math.min(1, pos / 128, (length - pos) / 128);
    }
    const p = phase;
    phase += f / rate;
    phase -= Math.floor(phase);
    switch (s.kind) {
      case 'triangle':
        return 1 - 4 * Math.abs(p - 0.5);
      case 'square':
        return p < 0.5 ? 1 : -1;
      case 'saw':
        return 2 * p - 1;
      default:
        return Math.sin(2 * Math.PI * p) * envelope;
    }
  };
}

// Read enabled sources from left to right. The first active operand in each
// group seeds its accumulator, so muted factors never silence an entire mix.
export function groupSignals(signals: Signal[]) {
  const groups: { id: number; op: Operation; indices: number[] }[] = [];
  signals.forEach((s, i) => {
    if (!s.enabled) return;
    if (groups.at(-1)?.id !== s.layer) groups.push({ id: s.layer, op: s.layerOp, indices: [] });
    groups.at(-1)!.indices.push(i);
  });
  return groups;
}

const combine = (a: number, b: number, op: Operation) => (op === '+' ? a + b : op === '−' ? a - b : a * b);

export type AudioSetup = { model: FilterModel; signals: Signal[]; factor?: Factor };
export type Frame = Float32Array[]; // in L, in R, out L, out R
export const frame = (size: number): Frame => Array.from({ length: 4 }, () => new Float32Array(size));

/** Identical WDF and generator paths for the stopped preview and the AudioWorklet. */
export function audioEngine({ model, signals, factor = 1 }: AudioSetup) {
  const rate = model.sampleRate / factor;
  const stereo = (filter: FilterModel, multiple: Factor) => {
    // An empty bank is an unfiltered wire. Keep the requested factor for
    // the first block, but add no resampling delay or coloration here.
    const n = 'emptyBank' in filter ? 1 : multiple;
    return {
      left: oversample(processor(filter), n),
      right: oversample(processor(filter), n),
      delay: conversionDelay(n),
    };
  };
  let filters = stereo(model, factor);
  let previous: typeof filters | undefined;
  let pending: typeof filters | undefined;
  const fadeLength = Math.round(clockRate(rate) * 0.01);
  let fade = 0;
  function beginFade(next: typeof filters) {
    previous = filters;
    filters = next;
    fade = fadeLength + next.delay;
  }
  let groups = groupSignals(signals);
  let generators = signals.map(() => generator(rate));
  return {
    // Keep source phases, sweeps and input connections running while the new
    // filter settles. Blend both stereo paths over 10 ms of playback.
    replaceFilter(next: FilterModel, multiple: Factor = factor) {
      if (next.sampleRate !== rate * multiple) throw Error('Filter clock mismatch');
      factor = multiple;
      const replacement = stereo(next, multiple);
      // A fast drag can deliver several models during one fade. Keep only
      // the latest and finish the current blend without jumping mid-ramp.
      if (previous) pending = replacement;
      else beginFade(replacement);
    },
    configure(next: Signal[]) {
      generators = next.map((s) => {
        const i = signals.findIndex((prev) => prev.id === s.id);
        return i >= 0 && s.kind === signals[i].kind && s.enabled === signals[i].enabled
          ? generators[i]
          : generator(rate);
      });
      groups = groupSignals(next);
      signals = next;
    },
    render(block: Frame, offset: number, size: number, inputs: Float32Array[][]) {
      for (let i = 0; i < size; i++) {
        let l = 0,
          r = 0;
        for (let g = 0; g < groups.length; g++) {
          const group = groups[g];
          let layerL = 0,
            layerR = 0;
          for (let j = 0; j < group.indices.length; j++) {
            const k = group.indices[j],
              s = signals[k];
            let x, y;
            if (external(s.kind)) {
              const input = inputs[k];
              x = (input?.[0]?.[i] ?? 0) * s.level;
              y = ((input?.[1] ?? input?.[0])?.[i] ?? 0) * s.level;
            } else {
              // A signed constant is the operand itself, independent of the
              // level remembered for tones and external media.
              x = y = generators[k](s) * (s.kind === 'constant' ? 1 : s.level);
            }
            layerL = j ? combine(layerL, x, s.op) : x;
            layerR = j ? combine(layerR, y, s.op) : y;
          }
          l = g ? combine(l, layerL, group.op) : layerL;
          r = g ? combine(r, layerR, group.op) : layerR;
        }
        const j = offset + i;
        block[0][j] = l;
        block[1][j] = r;
        let left = filters.left(l),
          right = filters.right(r);
        if (previous) {
          const mix = Math.min(1, fade / fadeLength);
          left += (previous.left(l) - left) * mix;
          right += (previous.right(r) - right) * mix;
          if (--fade === 0) {
            previous = undefined;
            if (pending) {
              beginFade(pending);
              pending = undefined;
            }
          }
        }
        block[2][j] = left;
        block[3][j] = right;
        if (!Number.isFinite(block[2][j]) || !Number.isFinite(block[3][j])) throw new Error('Filter overflow');
      }
    },
  };
}
