import { type Frame } from './audio';

export const windows = [
  'Hann',
  'Hamming',
  'Blackman',
  'Blackman-Harris',
  'Flat Top',
  'Kaiser',
  'Tukey',
  'Gaussian',
  'Rectangular',
] as const;
export type WindowName = (typeof windows)[number];
export const parameters: Partial<Record<WindowName, [string, number, number, number]>> = {
  Hamming: ['α', 0.54, 0.5, 1],
  Blackman: ['α', 0.16, 0, 0.5],
  Kaiser: ['β', 8.6, 0, 20],
  Tukey: ['α', 0.5, 0, 1],
  Gaussian: ['σ', 0.4, 0.1, 1],
};

function bessel0(x: number) {
  let sum = 1,
    term = 1;
  for (let k = 1; term > sum * 1e-14; k++) {
    term *= (x / (2 * k)) ** 2;
    sum += term;
  }
  return sum;
}

function weight(name: WindowName, p: number, x: number) {
  const a = 2 * Math.PI * x,
    c = Math.cos(a),
    u = Math.abs(2 * x - 1);
  switch (name) {
    case 'Hann':
      return 0.5 - 0.5 * c;
    case 'Hamming':
      return p - (1 - p) * c;
    case 'Blackman':
      return 0.5 * (1 - p) - 0.5 * c + 0.5 * p * Math.cos(2 * a);
    case 'Blackman-Harris':
      return 0.35875 - 0.48829 * c + 0.14128 * Math.cos(2 * a) - 0.01168 * Math.cos(3 * a);
    case 'Flat Top':
      return (
        0.21557895 -
        0.41663158 * c +
        0.277263158 * Math.cos(2 * a) -
        0.083578947 * Math.cos(3 * a) +
        0.006947368 * Math.cos(4 * a)
      );
    case 'Kaiser':
      return bessel0(p * Math.sqrt(1 - u * u)) / bessel0(p);
    case 'Tukey':
      return u <= 1 - p ? 1 : 0.5 * (1 + Math.cos((Math.PI * (u - 1 + p)) / p));
    case 'Gaussian':
      return Math.exp(-0.5 * (u / p) ** 2);
    case 'Rectangular':
      return 1;
  }
}

export type FftConfig = {
  size: number;
  padding: number;
  window: WindowName;
  parameter?: number;
  removeDC: boolean;
  overlap: number;
};
export const defaultFft: FftConfig = { size: 4096, padding: 1, window: 'Hann', removeDC: true, overlap: 75 };

// Periodic window, radix-2 FFT and one-sided peak amplitude in full scale.
export function spectrum({ size, padding, window, parameter = parameters[window]?.[1] ?? 0, removeDC }: FftConfig) {
  const m = size * padding;
  const w = Float64Array.from({ length: size }, (_, i) => weight(window, parameter, i / size));
  const scale = 1 / w.reduce((a, b) => a + b);
  const re = new Float64Array(m),
    im = new Float64Array(m);
  const cos = Float64Array.from({ length: m / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / m));
  const sin = Float64Array.from({ length: m / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / m));
  const reversed = new Uint32Array(m);
  for (let i = 1; i < m; i++) reversed[i] = (reversed[i >> 1] >> 1) | ((i & 1) * (m / 2));
  return (samples: Float32Array) => {
    let mean = 0;
    if (removeDC) {
      for (let i = 0; i < size; i++) mean += samples[i];
      mean /= size;
    }
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < size; i++) re[reversed[i]] = (samples[i] - mean) * w[i];
    for (let half = 1; half < m; half *= 2) {
      const stride = m / (2 * half);
      for (let i = 0; i < m; i += 2 * half) {
        for (let j = i, k = 0; j < i + half; j++, k += stride) {
          const b = j + half;
          const r = re[b] * cos[k] - im[b] * sin[k];
          const v = re[b] * sin[k] + im[b] * cos[k];
          re[b] = re[j] - r;
          im[b] = im[j] - v;
          re[j] += r;
          im[j] += v;
        }
      }
    }
    const bins = new Float32Array(m / 2 + 1);
    for (let i = 0; i <= m / 2; i++)
      bins[i] = Math.sqrt(re[i] ** 2 + im[i] ** 2) * scale * (i === 0 || i === m / 2 ? 1 : 2);
    return bins;
  };
}

export function level(row: Float32Array) {
  let power = 0,
    peak = 0;
  for (const x of row) {
    power += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  return { rms: Math.sqrt(power / row.length), peak };
}

export const db = (x: number) => 20 * Math.log10(x);
export type Pair = [Float32Array, Float32Array];
export function hold(previous: Pair | undefined, values: Pair): Pair {
  if (!previous) return [values[0].slice(), values[1].slice()];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < values[i].length; j++) {
      const v = values[i][j];
      if (Number.isFinite(v) && !(previous[i][j] >= v)) previous[i][j] = v;
    }
  }
  return previous;
}

// Collect complete windows on the audio sample clock. Share a trigger for in and out.
export function collector(config: FftConfig, channel: number, scope: boolean, emit: (rows: Pair, end: number) => void) {
  const n = config.size;
  const fft = scope ? null : spectrum(config);
  const length = scope ? n * 2 : n;
  const hop = scope ? 1024 : Math.max(1, Math.round(n * (1 - config.overlap / 100)));
  const buffers = [new Float32Array(2 * length), new Float32Array(2 * length)];
  let count = 0;
  return (block: Frame) => {
    const input = block[channel],
      output = block[channel + 2];
    for (let j = 0; j < input.length; j++) {
      const i = count++ % length;
      buffers[0][i] = buffers[0][i + length] = input[j];
      buffers[1][i] = buffers[1][i + length] = output[j];
      if (count < length || (count - length) % hop) continue;
      let start = i + 1;
      if (fft) emit([fft(buffers[0].subarray(start)), fft(buffers[1].subarray(start))], count);
      else {
        for (let k = start + n; k > start; k--) {
          if (buffers[0][k - 1] <= 0 && buffers[0][k] > 0) {
            start = k;
            break;
          }
        }
        emit([buffers[0].slice(start, start + n), buffers[1].slice(start, start + n)], count);
      }
    }
  };
}

// A sweep spreads its energy across FFT bins. Estimate the tone level over
// complete input periods, using the same sample boundaries on both channels.
export function sweepPoint(input: Float32Array, output: Float32Array) {
  let first = -1,
    last = -1,
    periods = 0;
  for (let j = 1; j < input.length; j++) {
    if (input[j - 1] <= 0 && input[j] > 0) {
      const crossing = j - input[j] / (input[j] - input[j - 1]);
      if (first < 0) first = crossing;
      else {
        last = crossing;
        periods++;
      }
    }
  }
  if (!periods) return;
  const amplitude = (row: Float32Array) => {
    let power = 0;
    for (let k = Math.ceil(first); k < last; k++) power += row[k] ** 2;
    return Math.sqrt((2 * power) / (Math.ceil(last) - Math.ceil(first)));
  };
  return { cyclesPerSample: periods / (last - first), input: amplitude(input), output: amplitude(output) };
}

export function sweepCollector(n: number, channel: number, emit: (rows: Pair, end: number) => void) {
  const values: Pair = [new Float32Array(513).fill(NaN), new Float32Array(513).fill(NaN)];
  const buffers = [new Float32Array(n * 2), new Float32Array(n * 2)];
  let count = 0;
  return (block: Frame) => {
    for (let j = 0; j < block[0].length; j++) {
      const i = count++ % n;
      buffers[0][i] = buffers[0][i + n] = block[channel][j];
      buffers[1][i] = buffers[1][i + n] = block[channel + 2][j];
      if (count < n || count % Math.min(256, n / 4)) continue;
      const point = sweepPoint(buffers[0].subarray(i + 1, i + 1 + n), buffers[1].subarray(i + 1, i + 1 + n));
      if (!point) continue;
      const bin = Math.round(point.cyclesPerSample * 1024);
      values[0][bin] = point.input;
      values[1][bin] = point.output;
      emit([values[0].slice(), values[1].slice()], count);
    }
  };
}
