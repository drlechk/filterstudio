import { describe, expect, it } from 'vitest';
import { CIRCUIT_GRID } from './circuit-layout';
import { example, parseGraph, type Graph } from './playground';
import { analyzeGraph } from './playground-analysis';
import { blockHeight, blockWidth, drawRoutes, freePosition, portY, removeBlock, routeGraph, straightenGraph, wireId } from './playground-layout';
import { signalWireGeometry } from './signal-routing';

function checkWires(graph: Graph) {
  const routes = routeGraph(graph);
  expect(routes).toHaveLength(graph.links.length);
  const geometry = signalWireGeometry(routes);
  expect(geometry.segments.flatMap(s => s.bridges)).toEqual([]);
  const drawings = drawRoutes(routes);
  for (const edge of graph.links) {
    const source = graph.blocks.find(b => b.id === edge.from)!;
    const target = graph.blocks.find(b => b.id === edge.to)!;
    const points = routes.find(r => r.id === wireId(edge))!.points;
    expect(points[0]).toEqual({ x: source.x + blockWidth, y: source.y + portY() });
    expect(points.at(-1)).toEqual({ x: target.x, y: target.y + portY(edge.port) });
    expect(points.slice(1, -1).some(p => graph.blocks.some(b =>
      p.x >= b.x && p.x <= b.x + blockWidth && p.y >= b.y && p.y <= b.y + blockHeight))).toBe(false);
    expect(drawings.get(wireId(edge))!.path).not.toMatch(/NaN|undefined/);
  }
  return geometry;
}

describe('Digital Playground layout', () => {
  it.each(['fir', 'iir'] as const)('straightens the %s example without changing its signal or input ports', kind => {
    const graph = example(kind);
    graph.blocks.forEach((b, i) => { b.x = 992 - 15 * i; b.y = i - 3; });
    graph.blocks.reverse();
    graph.links.reverse();
    const before = structuredClone(graph);
    const arranged = straightenGraph(graph);
    expect(graph).toEqual(before);
    expect(arranged.links).toBe(graph.links);
    expect(analyzeGraph(arranged).impulse).toEqual(analyzeGraph(graph).impulse);
    expect(straightenGraph(arranged)).toBe(arranged);
    expect(parseGraph(arranged)).toEqual(arranged);
    for (const b of arranged.blocks) {
      expect(b.x % CIRCUIT_GRID).toBe(0);
      expect(b.y % CIRCUIT_GRID).toBe(0);
    }
    const input = arranged.blocks.find(b => b.type === 'in')!;
    const output = arranged.blocks.find(b => b.type === 'out')!;
    expect(input.y).toBe(output.y);
    expect(output.x).toBe(Math.max(...arranged.blocks.map(b => b.x)));
    expect(checkWires(arranged).junctions).toHaveLength(1);
  });

  it('keeps adjacent feedback sections in separate channels', () => {
    const graph = example('blank');
    let previous = 'in';
    for (let i = 0; i < 5; i++) {
      const sum = 's' + i, delay = 'd' + i;
      graph.blocks.push({ id: sum, type: 'subtract', x: 0, y: 0, factor: 1 },
        { id: delay, type: 'delay', x: 0, y: 0, factor: 1 });
      graph.links.push({ from: previous, to: sum, port: 0 }, { from: sum, to: delay, port: 0 },
        { from: delay, to: sum, port: 1 });
      previous = sum;
    }
    graph.links.push({ from: previous, to: 'out', port: 0 });
    expect(checkWires(straightenGraph(graph)).junctions).toHaveLength(5);
  });

  it('retains disconnected cycles and unconnected blocks on distinct grid positions', () => {
    const graph = example('blank');
    for (const id of ['a', 'b', 'loose']) graph.blocks.push({ id, type: 'delay', factor: 1, x: 0, y: 0 });
    graph.links.push({ from: 'a', to: 'b', port: 0 }, { from: 'b', to: 'a', port: 0 });
    const arranged = straightenGraph(graph);
    expect(new Set(arranged.blocks.map(b => [b.x, b.y].join(','))).size).toBe(5);
    checkWires(arranged);
  });

  it('snaps drags and drops, finding room when dropping onto another block', () => {
    const graph = example('blank');
    expect(freePosition(graph.blocks, { x: 13, y: -11 }, 'in')).toEqual({ x: 12, y: -12 });
    const pos = freePosition(graph.blocks, { x: 2, y: 3 });
    expect(pos.x).toBe(0);
    expect(pos.y).toBeGreaterThan(blockHeight);
  });

  it('deletes only the selected block and its own links and preserves both endpoints', () => {
    const graph = example('fir');
    const next = removeBlock(graph, 'd');
    expect(next.blocks.map(b => b.id)).toEqual(['in', 'out', 'sum', 'scale']);
    expect(next.links.map(wireId)).toEqual(['sum:0', 'scale:0', 'out:0']);
    expect(removeBlock(next, 'in')).toBe(next);
    expect(removeBlock(next, 'out')).toBe(next);
    expect(graph.links).toHaveLength(5);
  });

  it('marks a crossing of independent signals with a bridge and a gap instead of a dot', () => {
    const routes = [
      { id: 'a', net: 'x', points: [0, 12, 24].map(x => ({ x, y: 12 })) },
      { id: 'b', net: 'y', points: [0, 12, 24].map(y => ({ x: 12, y })) },
    ];
    const drawing = drawRoutes(routes);
    expect(drawing.get('a')!.path).toContain('Q');
    expect(drawing.get('b')!.path.match(/M/g)).toHaveLength(2);
    expect([...drawing.values()].flatMap(w => w.junctions)).toEqual([]);
  });
});
