import type { Complex } from './network';

// Multiply numerator and denominator by z² before finding their roots.
// All supported SOS have a nonzero leading gain. Normalize first, so a
// repeated zero at ±1 stays repeated even for very small feedforward gains.
function roots(a: number, b: number, c: number): [Complex, Complex] {
  const center = -b / a / 2;
  const product = c / a;
  const delta = center * center - product;
  if (delta <= 0) {
    const im = Math.sqrt(-delta);
    return [{ re: center, im }, { re: center, im: -im }];
  }
  // Recover the smaller real root from the product to avoid cancellation.
  const large = center + Math.sign(center || 1) * Math.sqrt(delta);
  return [{ re: large, im: 0 }, { re: product / large, im: 0 }];
}

export function biquadRoots([b0, b1, b2, a1, a2]: number[]) {
  return { poles: roots(1, a1, a2), zeros: roots(b0, b1, b2) };
}
