const tex = String.raw;
export function texNumber(x: number) {
  const [mantissa, exponent] = Number(x.toPrecision(8)).toString().split('e');
  return exponent ? tex`${mantissa}\cdot 10^{${Number(exponent)}}` : mantissa;
}

export function compactNumber(x: number, number: (value: number, digits: number) => string, digits = 7) {
  if (x === 0) return '0';
  if (Math.abs(x) >= 1e-4 && Math.abs(x) < 1e6) return number(x, digits);
  const [mantissa, exponent] = x.toExponential(digits - 1).split('e');
  return number(Number(mantissa), digits) + 'e' + exponent;
}
