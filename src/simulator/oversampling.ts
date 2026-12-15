export const factors = [1, 2, 4, 8, 16] as const;
export type Factor = (typeof factors)[number];
type Process = (sample: number) => number;

// Odd taps of a 2× half-band FIR. The even phase is a pure delay.
// Normalize the interpolating phase to unity at DC and exploit symmetry.
function halfBand(delay: number) {
  const taps = new Float64Array(delay / 2);
  let sum = 0;
  for (let i = 0; i < taps.length; i++) {
    const k = 2 * i + 1 - delay;
    const a = Math.PI * k / delay;
    const window = 0.35875 + 0.48829 * Math.cos(a) + 0.14128 * Math.cos(2 * a) + 0.01168 * Math.cos(3 * a);
    taps[i] = window * Math.sin(Math.PI * k / 2) / k;
    sum += 2 * taps[i];
  }
  for (let i = 0; i < taps.length; i++) taps[i] /= sum;
  return taps;
}

// Only the outer stage has a narrow transition at the source Nyquist limit.
const outer = halfBand(80);
const inner = halfBand(16);

function doubleRate(process: Process, taps: Float64Array): Process {
  const delay = taps.length;
  const length = 2 * delay;
  // Mirrored rings keep the dot products contiguous across block boundaries.
  const input = new Float64Array(2 * length);
  const odd = new Float64Array(2 * length);
  const even = new Float64Array(delay);
  let pos = 0, head = 0;
  return (x) => {
    input[pos] = input[pos + length] = x;
    let interpolated = 0, decimated = 0;
    for (let i = 0; i < delay; i++) {
      const a = pos + i, b = pos + length - 1 - i;
      interpolated += taps[i] * (input[a] + input[b]);
      // Decimate on the even sample, using the previous odd outputs.
      decimated += taps[i] * (odd[a] + odd[b]);
    }
    const y = (even[head] + decimated) * 0.5;
    even[head] = process(input[pos + delay]);
    if (++head === delay) head = 0;
    if (--pos < 0) pos = length - 1;
    odd[pos] = odd[pos + length] = process(interpolated);
    return y;
  };
}

/** Wrap the complete mono filter/bank, once per stereo channel. */
export function oversample(process: Process, factor: Factor) {
  for (let n: number = factor; n > 1; n /= 2) process = doubleRate(process, n === 2 ? outer : inner);
  return process;
}

/** Combined interpolation and decimation delay in source samples. */
export function conversionDelay(factor: Factor) {
  let delay = 0;
  for (let n: number = factor; n > 1; n /= 2) delay = delay / 2 + 2 * (n === 2 ? outer : inner).length;
  return delay;
}
