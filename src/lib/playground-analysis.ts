import { EigenvalueDecomposition, Matrix } from 'ml-matrix';
import type { Graph, Block } from './playground';
import type { Compiled } from './filter-bank';
import type { Complex } from './network';
import { multiply } from './digital';

type Vector = number[];
const dot = (a: Vector, b: Vector) => a.reduce((s, v, i) => s + v * b[i], 0);
const apply = (a: Vector[], v: Vector) => a.map(row => dot(row, v));
const transpose = (a: Vector[]) => a.map((_, i) => a.map(row => row[i]));

// Project onto span{v, A v, ...}. Applying this to the system and its
// transpose removes unreachable and unobservable delays before finding H.
function reachable(a: Vector[], v: Vector, c: Vector) {
  const basis: Vector[] = [];
  let r = v;
  while (basis.length < a.length) {
    const initial = Math.hypot(...r);
    if (!initial) break;
    for (let pass = 0; pass < 2; pass++) for (const q of basis) {
      const projection = dot(q, r);
      r = r.map((x, i) => x - projection * q[i]);
    }
    const length = Math.hypot(...r);
    if (length <= 1e-12 * initial) break;
    const q = r.map(x => x / length);
    basis.push(q);
    r = apply(a, q);
  }
  if (basis.length === a.length) return { a, c };
  return { a: transpose(basis.map(q => apply(basis, apply(a, q)))), c: apply(basis, c) };
}

// Faddeev–LeVerrier coefficients of det(I - q A), q = z^-1.
function denominator(a: Vector[]) {
  const result = [1];
  const columns = transpose(a);
  let p = a;
  for (let k = 1; k <= a.length; k++) {
    const coefficient = -p.reduce((s, row, i) => s + row[i], 0) / k;
    result.push(coefficient);
    if (k < a.length) p = p.map((row, i) =>
      apply(columns, row.map((x, j) => i === j ? x + coefficient : x)));
  }
  return result;
}

function roots(coefficients: Vector): Complex[] {
  // Coefficients already multiply descending powers of z after clearing
  // negative powers. Leading zeros are roots at infinity, trailing ones at 0.
  let start = 0;
  while (start < coefficients.length && coefficients[start] === 0) start++;
  // Factor out z^k exactly. A companion eigensolver can split a repeated
  // origin into a ring of spurious roots even for a pure delay.
  let end = coefficients.length - 1;
  const origin: Complex[] = [];
  while (end > start && coefficients[end] === 0) {
    origin.push({ re: 0, im: 0 });
    end--;
  }
  const n = end - start;
  if (n <= 0) return origin;
  const matrix = Matrix.zeros(n, n);
  for (let i = 0; i < n; i++) {
    const x = -coefficients[start + 1 + i] / coefficients[start];
    if (!Number.isFinite(x) || Math.abs(x) > 1e100) throw Error('range');
    matrix.set(0, i, x);
    if (i) matrix.set(i, i - 1, 1);
  }
  const eigen = new EigenvalueDecomposition(matrix);
  const result = eigen.realEigenvalues.map((re, i) => ({ re, im: eigen.imaginaryEigenvalues[i] }));
  if (result.some(p => !Number.isFinite(p.re) || !Number.isFinite(p.im))) throw Error('range');
  return result.concat(origin);
}

export function evaluateTransfer(num: Vector, den: Vector, radians: number) {
  const q = { re: Math.cos(radians), im: -Math.sin(radians) };
  const evaluate = (p: Vector) => p.reduceRight((s, value) => {
    const h = multiply(s, q);
    return { re: h.re + value, im: h.im };
  }, { re: 0, im: 0 });
  const a = evaluate(den), b = evaluate(num);
  if (Math.hypot(a.re, a.im) <= Number.EPSILON * den.reduce((s,x) => s+Math.abs(x),0))
    return { re: NaN, im: NaN };
  const norm = a.re ** 2 + a.im ** 2;
  return multiply(b, { re: a.re / norm, im: -a.im / norm });
}

export function analyzeGraph({ blocks, links, rate }: Graph) {
  const incoming = new Map(links.map(e => [e.to + ':' + e.port, e.from]));
  const nodes = new Map(blocks.map(b => [b.id, b]));
  const delays = blocks.filter(b => b.type === 'delay');
  // Each wire carries a linear combination of x[n] and the current delay
  // outputs. Delay inputs are evaluated separately for the next sample.
  const values = new Map<string, Vector>();
  const visiting = new Set<string>();
  const used = new Set<string>();
  function input(block: Block, port = 0): Vector {
    const id = incoming.get(block.id + ':' + port);
    if (!id) throw Error('open');
    return value(nodes.get(id)!);
  }
  function value(block: Block): Vector {
    const cached = values.get(block.id);
    if (cached) return cached;
    if (visiting.has(block.id)) throw Error('loop');
    visiting.add(block.id);
    used.add(block.id);
    let row: Vector;
    if (block.type === 'in' || block.type === 'delay') {
      row = Array(delays.length + 1).fill(0);
      row[block.type === 'in' ? 0 : delays.indexOf(block) + 1] = 1;
    } else {
      row = input(block);
      if (block.type === 'add' || block.type === 'subtract') {
        const second = input(block, 1);
        row = row.map((x, i) => x + (block.type === 'add' ? 1 : -1) * second[i]);
      } else if (block.type === 'multiply' || block.type === 'divide') {
        if (block.type === 'divide' && !block.factor) throw Error('zero');
        row = row.map(x => block.type === 'multiply' ? x * block.factor : x / block.factor);
      }
    }
    if (!row.every(x => Number.isFinite(x) && Math.abs(x) < 1e100)) throw Error('range');
    visiting.delete(block.id);
    values.set(block.id, row);
    return row;
  }
  const output = value(blocks.find(b => b.type === 'out')!);
  for (const id of used) {
    const block = nodes.get(id)!;
    if (block.type === 'delay') input(block);
  }
  if (!used.has(blocks.find(b => b.type === 'in')!.id)) throw Error('open');
  const indices = delays.flatMap((b, i) => used.has(b.id) ? [i] : []);
  if (indices.length > 32) throw Error('size');
  const rows = indices.map(i => input(delays[i]));
  const a = rows.map(row => indices.map(i => row[i + 1]));
  const b = rows.map(row => row[0]), c = indices.map(i => output[i + 1]);
  const reduced = reachable(a, b, c);
  const minimal = reachable(transpose(reduced.a), reduced.c, reduced.c);
  const den = denominator(minimal.a);
  const impulse = [output[0]];
  let state = b;
  for (let i = 1; i < 128; i++) {
    const sample = dot(c, state);
    if (!Number.isFinite(sample)) break;
    impulse.push(sample);
    state = apply(a, state);
  }
  const num = den.map((_, i) => {
    const terms = den.slice(0, i + 1).map((d, k) => d * impulse[i - k]);
    const sum = terms.reduce((x, y) => x + y, 0);
    return Math.abs(sum) < 1e-13 * Math.max(...terms.map(Math.abs)) ? 0 : sum;
  });
  if (![...num, ...den].every(Number.isFinite)) throw Error('range');
  const poles = roots(den), zeros = roots(num);
  return { num, den, poles, zeros, impulse, stateSpace: { a, b, c, d: output[0] }, unused: blocks.length - used.size,
    transfer: (f: number) => evaluateTransfer(num, den, 2 * Math.PI * f / rate) };
}

export function graphError(code: string, t: (de: string, en: string) => string) {
  const errors: Record<string, string> = {
    open: t('Verbinde x[n] mit y[n] und belege alle Eingänge auf diesem Signalweg.', 'Connect x[n] to y[n] and wire every input along that path.'),
    loop: t('Direkte Rückkopplung. Füge einen Verzögerer in die Schleife ein.', 'Instantaneous feedback. Add a delay to the loop.'),
    zero: t('Division durch null. Ändere den Divisor.', 'Division by zero. Change the divisor.'),
    size: t('Bis zu 32 aktive Verzögerer können ausgewertet werden.', 'Up to 32 active delays can be analyzed.'),
    unstable: t('Für die Wiedergabe muss die Rückkopplung stabil sein. Prüfe die Faktoren der Schleifen.',
      'Playback requires stable feedback. Check the loop gains.'),
    range: t('Zahlenbereich überschritten. Prüfe Faktoren und Rückkopplungen.', 'Numeric overflow. Check gains and feedback.'),
  };
  return errors[code] ?? errors.range;
}

export function compilePlayground(graph: Graph, sampleRate: number): Compiled {
  const { stateSpace, transfer } = analyzeGraph({ ...graph, rate: sampleRate });
  // Check internal dynamics too. A cancelled pole can be absent from H(z)
  // even though its delay state would still grow during playback.
  if (stateSpace.a.length) {
    const eigen = new EigenvalueDecomposition(new Matrix(stateSpace.a));
    if (eigen.realEigenvalues.some((re, i) => !(Math.hypot(re, eigen.imaginaryEigenvalues[i]) < 1)))
      throw Error('unstable');
  }
  return { model: { sampleRate, stateSpace }, transfer, branchTransfers: [transfer], paths: [] };
}
