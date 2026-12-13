import type { WdfModel, WdfAdaptor, WdfElement } from './wdf';

/** Two tree passes per sample, with no delay-free loop. Input: source voltage;
 * output: voltage across the physical load R₂ (not power-normalized S₂₁).
 */
export function createWdfProcessor(model: WdfModel): { process: (input: number) => number; reset: () => void } {
  const nodes = new Map<string, WdfAdaptor | WdfElement>([...model.adaptors, ...model.elements].map((n) => [n.id, n]));
  type Step = { node: WdfAdaptor | WdfElement; children: (Step | null)[]; a: number[]; state: number };
  function compile(id: string): Step {
    const node = nodes.get(id)!;
    return {
      node,
      state: 0,
      a: node.type === 'adaptor' ? node.ports.map(() => 0) : [],
      children:
        node.type === 'adaptor'
          ? node.ports.map((p, i) => (i === node.adaptedPort ? null : compile(p.neighborId)))
          : [],
    };
  }
  const root = compile(model.rootId);
  // Keep the audio thread free of per-sample callbacks and allocations.
  function dot(row: number[], a: number[]) {
    let sum = 0;
    for (let j = 0; j < row.length; j++) sum += row[j] * a[j];
    return sum;
  }
  function up(step: Step, input: number): number {
    const node = step.node;
    if (node.type === 'element')
      return node.kind === 'source' ? input : node.kind === 'C' ? step.state : node.kind === 'L' ? -step.state : 0;
    for (let i = 0; i < step.children.length; i++) {
      const child = step.children[i];
      step.a[i] = child ? up(child, input) : 0;
    }
    return node.adaptedPort === null ? 0 : dot(node.matrix[node.adaptedPort], step.a);
  }
  function down(step: Step, incident: number): number {
    const node = step.node;
    if (node.type === 'element') {
      step.state = incident;
      return node.id === 'load' ? incident / 2 : 0;
    }
    if (node.adaptedPort !== null) step.a[node.adaptedPort] = incident;
    let output = 0;
    for (let i = 0; i < step.children.length; i++) {
      const child = step.children[i];
      if (child) output += down(child, dot(node.matrix[i], step.a));
    }
    return output;
  }
  function reset(step: Step) {
    step.state = 0;
    step.children.forEach((child) => {
      if (child) reset(child);
    });
  }
  return {
    process(input) {
      up(root, input);
      return down(root, 0);
    },
    reset: () => reset(root),
  };
}
