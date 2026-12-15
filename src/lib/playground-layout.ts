import { CIRCUIT_GRID as grid, snapCircuitCoordinate as snap } from './circuit-layout';
import type { Block, Graph, Link } from './playground';
import { routeSignalWires, signalWireGeometry, type Point, type RoutedWire, type WireRequest } from './signal-routing';

export const blockWidth = 10 * grid;
export const blockHeight = 6 * grid;
const pitch = 16 * grid, rowHeight = 11 * grid;
export const portY = (port = 0) => blockHeight / 2 + port * 2 * grid;
export const wireId = (link: Link) => link.to + ':' + link.port;

// Keep enough space between blocks for a wire to turn at either terminal.
export function freePosition(blocks: Block[], point: Point, moving?: string): Point {
  const x = snap(point.x), y = snap(point.y);
  const free = (px: number, py: number) => !blocks.some(b => b.id !== moving &&
    Math.abs(b.x - px) < blockWidth + 5 * grid && Math.abs(b.y - py) < blockHeight + 2 * grid);
  if (free(x, y)) return { x, y };
  // Search around the drop point, preferring the same column.
  for (let radius = 1; ; radius++) {
    for (let i = 0; i <= radius; i++) {
      for (const sign of [1, -1]) {
        const py = y + sign * (radius - i) * grid;
        if (free(x + i * grid, py)) return { x: x + i * grid, y: py };
        if (i && free(x - i * grid, py)) return { x: x - i * grid, y: py };
      }
    }
  }
}

export function removeBlock(graph: Graph, id: string): Graph {
  const block = graph.blocks.find(b => b.id === id);
  if (!block || block.type === 'in' || block.type === 'out') return graph;
  return { ...graph, blocks: graph.blocks.filter(b => b.id !== id),
    links: graph.links.filter(e => e.to !== id && e.from !== id) };
}

// Cut only the DFS return arcs for ranking. They remain real wires and
// retain their input numbers, including the negative port of a subtractor.
export function straightenGraph(graph: Graph): Graph {
  const { blocks, links } = graph;
  const input = blocks.find(b => b.type === 'in')!.id;
  const output = blocks.find(b => b.type === 'out')!.id;
  const incoming = new Map(blocks.map(b => [b.id, links.filter(e => e.to === b.id).sort((a, b) => a.port - b.port)]));
  const outgoing = new Map(blocks.map(b => [b.id, links.filter(e => e.from === b.id)]));
  const seen = new Set<string>(), active = new Set<string>(), feedback = new Set<Link>();
  const order: string[] = [];
  function visit(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    active.add(id);
    for (const edge of outgoing.get(id)!) {
      if (active.has(edge.to)) feedback.add(edge);
      else visit(edge.to);
    }
    active.delete(id);
    order.push(id);
  }
  visit(input);
  const reachable = new Set(seen);
  blocks.forEach(b => visit(b.id));
  // Leave the full width of a local feedback chain before starting the
  // next stage. Otherwise consecutive loops cross each other's return wires.
  const loops = new Map<string, string[]>();
  for (const edge of feedback) {
    const chain: string[] = [];
    let id = edge.from;
    while (id !== edge.to && incoming.get(id)!.length === 1 && outgoing.get(id)!.length === 1) {
      chain.unshift(id);
      id = incoming.get(id)![0].from;
    }
    if (id === edge.to && chain.length) loops.set(id, chain);
  }
  const columns = new Map<string, number>();
  for (const id of [...order].reverse()) {
    const parents = incoming.get(id)!.filter(e => !feedback.has(e));
    columns.set(id, Math.max(0, ...parents.map(e => {
      const loop = loops.get(e.from);
      const extra = loop && loop[0] !== id ? loop.length : 0;
      return columns.get(e.from)! + 1 + extra;
    })));
  }
  // Reserve the far right for y[n], including while the graph is incomplete.
  columns.set(output, Math.max(columns.get(output)!, reachable.has(output) ? 1 : 3,
    ...[...reachable].filter(id => id !== output).map(id => columns.get(id)! + 1)));

  // Trace the main path backwards first, then place parallel paths on
  // separate rows. Reuse a row for branches whose column ranges are disjoint.
  const positions = new Map<string, Point>();
  const rows: Set<number>[] = [];
  function place(end: string, firstRow: number) {
    const path: string[] = [];
    let id: string | undefined = end;
    while (id && !positions.has(id)) {
      path.push(id);
      id = incoming.get(id)!.find(e => !feedback.has(e))?.from;
    }
    if (!path.length) return;
    const start = columns.get(path.at(-1)!)!, stop = columns.get(end)!;
    let row = firstRow;
    while (rows[row] && [...rows[row]].some(c => c >= start && c <= stop)) row++;
    rows[row] ??= new Set();
    for (let c = start; c <= stop; c++) rows[row].add(c);
    for (const node of path) positions.set(node, { x: columns.get(node)! * pitch, y: row * rowHeight });
    for (const node of path) {
      for (const edge of incoming.get(node)!) place(edge.from, row + 1);
    }
  }
  place(output, 0);
  place(input, 0);
  for (const id of order) place(id, 1);
  const next = blocks.map(b => ({ ...b, ...positions.get(b.id)! }));
  return next.some((b, i) => b.x !== blocks[i].x || b.y !== blocks[i].y) ? { ...graph, blocks: next } : graph;
}

export type WireDrawing = { path: string; junctions: Point[] };

// Keep each connection individually selectable even where several routes
// share the same source. Only an actual branch gets a junction dot.
export function drawRoutes(routes: RoutedWire[]): Map<string, WireDrawing> {
  const { segments, junctions } = signalWireGeometry(routes);
  const key = (p: Point) => p.x + ',' + p.y;
  const crossings = new Set(segments.flatMap(s => s.bridges.map(key)));
  const dots = new Set(junctions.map(key));
  const drawings = new Map<string, WireDrawing>();
  for (const { id, points } of routes) {
    const branch: Point[] = [];
    let path = `M${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const p = points[i], a = points[i - 1], b = points[i + 1];
      if (dots.delete(key(p))) branch.push(p);
      if (crossings.has(key(p))) {
        if (a.x === p.x) {
          const dy = Math.sign(p.y - a.y) * 6;
          path += `V${p.y - dy}M${p.x} ${p.y + dy}`;
        } else {
          const dx = Math.sign(p.x - a.x) * 5;
          path += `H${p.x - dx}Q${p.x} ${p.y - 9} ${p.x + dx} ${p.y}`;
        }
      } else if (!b || (a.x !== b.x && a.y !== b.y)) {
        path += a.x === p.x ? 'V' + p.y : 'H' + p.x;
      }
    }
    drawings.set(id, { path, junctions: branch });
  }
  return drawings;
}

export function routeGraph({ blocks, links }: Graph): RoutedWire[] {
  if (!links.length || blocks.some(b => b.x % grid || b.y % grid)) return [];
  const byId = new Map(blocks.map(b => [b.id, b]));
  const x0 = Math.min(...blocks.map(b => b.x)) - 4 * grid;
  const y0 = Math.min(...blocks.map(b => b.y)) - 4 * grid;
  const width = Math.max(...blocks.map(b => b.x)) + blockWidth + 4 * grid - x0;
  const height = Math.max(...blocks.map(b => b.y)) + blockHeight + 4 * grid - y0;
  // Imported coordinates can span millions of pixels. Never allocate an
  // unbounded routing grid for a sparse, manually arranged graph.
  if (width * height / (grid * grid) > 80000) return [];
  const obstacles = blocks.map(b => ({ x: b.x - x0, y: b.y - y0, width: blockWidth, height: blockHeight }));
  const requests: WireRequest[] = links.map(link => {
    const from = byId.get(link.from)!, to = byId.get(link.to)!;
    return { id: wireId(link), net: from.id, startDirection: 'right', endDirection: 'left',
      start: { x: from.x + blockWidth - x0, y: from.y + portY() - y0 },
      end: { x: to.x - x0, y: to.y + portY(link.port) - y0 } };
  });
  const cost = (r: WireRequest) => (r.end.x <= r.start.x ? width : 0) +
    Math.abs(r.start.x - r.end.x) + Math.abs(r.start.y - r.end.y);
  requests.sort((a, b) => cost(a) - cost(b));
  const routes = routeSignalWires(width, height, obstacles, requests, grid, 0,
    { terminalLead: 2 * grid, bendPenalty: 5, crossingPenalty: 100 });
  return routes.map(r => ({ ...r, points: r.points.map(p => ({ x: p.x + x0, y: p.y + y0 })) }));
}
