import { straightenGraph } from './playground-layout';

export const operators = ['delay', 'add', 'multiply', 'subtract', 'divide'] as const;
export type Operator = typeof operators[number];
export type Block = { id: string; type: Operator | 'in' | 'out'; x: number; y: number; factor: number };
export type Link = { from: string; to: string; port: 0 | 1 };
export type Graph = { rate: number; blocks: Block[]; links: Link[] };
export const maxBlocks = 100;
export const inputs = (type: Block['type']) => type === 'in' ? 0 : type === 'add' || type === 'subtract' ? 2 : 1;

export function example(kind: 'blank' | 'fir' | 'iir', rate = 48000): Graph {
  const block = (id: string, type: Block['type'], factor = 1): Block => ({ id, type, x: 0, y: 0, factor });
  const link = (from: string, to: string, port: 0 | 1 = 0): Link => ({ from, to, port });
  const ends = [block('in', 'in'), block('out', 'out')];
  if (kind === 'blank') return straightenGraph({ rate, blocks: ends, links: [] });
  if (kind === 'fir') return straightenGraph({
    rate, blocks: [...ends, block('d', 'delay'), block('sum', 'add'), block('scale', 'divide', 2)],
    links: [link('in', 'd'), link('in', 'sum'), link('d', 'sum', 1), link('sum', 'scale'), link('scale', 'out')],
  });
  return straightenGraph({
    rate, blocks: [...ends, block('scale', 'multiply', 0.25), block('sum', 'add'),
      block('d', 'delay'), block('feedback', 'multiply', 0.75)],
    links: [link('in', 'scale'), link('scale', 'sum'), link('sum', 'out'), link('sum', 'd'), link('d', 'feedback'), link('feedback', 'sum', 1)],
  });
}

export function parseGraph(raw: unknown): Graph {
  const invalid = () => new Error('Ungültiger digitaler Signalflussgraph.');
  const graph = raw as Graph;
  if (!graph || !Number.isFinite(graph.rate) || graph.rate < 1 || graph.rate > 1e15 ||
    !Array.isArray(graph.blocks) || graph.blocks.length > maxBlocks || !Array.isArray(graph.links) || graph.links.length > 2 * maxBlocks)
    throw invalid();
  const ids = new Set<string>();
  const blocks = graph.blocks.map(b => {
    if (!b || typeof b.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(b.id) || ids.has(b.id) ||
      !['in', 'out', ...operators].includes(b.type) || ![b.x, b.y, b.factor].every(v => Number.isFinite(v) && Math.abs(v) <= 1e6)) throw invalid();
    ids.add(b.id);
    return { id: b.id, type: b.type, x: b.x, y: b.y, factor: b.factor };
  });
  for (const end of ['in', 'out']) if (blocks.filter(b => b.type === end).length !== 1) throw invalid();
  const used = new Set<string>();
  const links = graph.links.map(e => {
    const source = blocks.find(b => b.id === e?.from), target = blocks.find(b => b.id === e?.to);
    if (!source || !target || source.type === 'out' || ![0, 1].includes(e.port) || e.port >= inputs(target.type)) throw invalid();
    const key = e.to + ':' + e.port;
    if (used.has(key)) throw invalid();
    used.add(key);
    return { from: e.from, to: e.to, port: e.port };
  });
  return { rate: graph.rate, blocks, links };
}
