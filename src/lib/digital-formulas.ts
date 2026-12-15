import { texNumber as value } from './digital-format';
const tex = String.raw;
export function sum(coefficients: number[], variables: string[]) {
  return coefficients.map((x, i) => x === 0 ? '' :
    (x < 0 ? '-' : '+') + (Math.abs(x) === 1 && variables[i] ? '' : value(Math.abs(x))) + variables[i])
    .join('').replace(/^\+/, '') || '0';
}

export function graphTransfer({ num, den }: { num: number[]; den: number[] }) {
  const powers = den.map((_, i) => i ? `z^{-${i}}` : '');
  return tex`H(z)=\frac{${sum(num, powers)}}{${sum(den, powers)}}`;
}

export function transfer(row: number[], index: number) {
  const powers = ['', 'z^{-1}', 'z^{-2}'];
  return tex`H_{${index + 1}}(z)\approx\frac{${sum(row.slice(0, 3), powers)}}{${sum([1, row[3], row[4]], powers)}}`;
}

export function difference(row: number[], index: number, stages: number) {
  const u = index === 0 ? 'x' : `v_{${index}}`;
  const v = index + 1 === stages ? 'y' : `v_{${index + 1}}`;
  return tex`${v}[n]&\approx ${sum([...row.slice(0, 3), -row[3], -row[4]],
    [`${u}[n]`, `${u}[n-1]`, `${u}[n-2]`, `${v}[n-1]`, `${v}[n-2]`])}`;
}
