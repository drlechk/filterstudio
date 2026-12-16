import type { Complex } from './network';

// Multiply numerator and denominator by z² before finding their roots.
// Normalize first to preserve repeated zeros at ±1 even with small gains.
function roots(a: number, b: number, c: number): Complex[] {
  if (!a) return b ? [{ re: -c / b, im: 0 }] : [];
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
