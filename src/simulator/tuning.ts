import type { FilterBank, FilterBlock } from '../lib/types';
import { bandDesign, digitalReference } from '../lib/digital';
import { assembleFilter, compileDigital, type Compiled, type CompiledBlock } from '../lib/filter-bank';
import { isBandResponse } from '../lib/frequency';
import { buildWdf } from '../lib/wdf';
import { wdfTransfer } from '../lib/wdf-response';

export type TuningTarget = {
  path: number;
  index: number;
  name: string;
  key: string;
  band: boolean;
  reference: number;
  min: number;
  max: number;
};

export const blockKey = (path: number, index: number) => `${path}:${index}`;

// Bypass replaces the block wrapper but keeps its circuit nodes, including for digital designs.
// A newly inserted copy has its own object, even for an identical design.
export function previousBlockKeys(previous: FilterBank, next: FilterBank) {
  const keys = new Map<FilterBlock['nodes'], string>();
  previous.branches.forEach(({ blocks }, path) => blocks.forEach((block, index) =>
    keys.set(block.nodes, blockKey(path, index))));
  const result = new Map<string, string>();
  next.branches.forEach(({ blocks }, path) => blocks.forEach((block, index) => {
    const key = keys.get(block.nodes);
    if (key !== undefined) result.set(blockKey(path, index), key);
  }));
  return result;
}

export type Adjustment = {
  base: Compiled;
  compiled: Compiled;
  frequencies: ReadonlyMap<string, number>;
};

export type BankTuning = {
  adjustment?: Adjustment;
  targets: TuningTarget[];
  selected?: string;
  select: (index: number) => void;
};

export function tuningTargets(base: Compiled): TuningTarget[] {
  const ceiling = base.model.sampleRate / 2 * (1 - 1e-6);
  return base.paths.flatMap(({ chain }, path) => chain.flatMap((stage, index) => {
    const d = stage.digital;
    if (d?.manual) return [];
    if (!d && !stage.block.nodes.some(n => n.section && n.section.kind !== 'R')) return [];
    const reference = d ? digitalReference(d) : stage.block.settings.cutoff;
    const band = d ? bandDesign(d) : isBandResponse(stage.block.settings.response);
    // FIR edges move in Hz. IIR edges move in the prewarped domain.
    const max = d?.kind === 'FIR' && band ? ceiling * reference / d.upper : ceiling;
    return [{
      path, index, key: blockKey(path, index), name: d ? d.kind : stage.block.name, band, reference,
      min: Math.min(1, reference), max: Math.max(max, reference),
    }];
  }));
}

function shift(stage: CompiledBlock, rate: number, reference: number, frequency: number): CompiledBlock {
  const ratio = frequency / reference;
  if (stage.digital) {
    const d = stage.digital;
    const warp = (f: number) => Math.tan(Math.PI * f / rate);
    const move = (f: number) => d.kind === 'FIR'
      ? f * ratio
      : rate / Math.PI * Math.atan(warp(f) * warp(frequency) / warp(reference));
    // Audition the actual realization at fixed order and delay, without
    // re-running the tolerance search or changing the stored mask.
    return compileDigital({
      ...d, tolerance: undefined,
      cutoff: bandDesign(d) ? move(d.cutoff) : frequency,
      upper: bandDesign(d) ? move(d.upper) : d.upper,
    });
  }

  const { block, analog } = stage;
  // H_new(s) = H_original(s / ratio). Scale the real ladder, including
  // edited components and both arms of resonators, without resynthesis.
  const nodes = block.nodes.map(node => {
    const s = node.section;
    if (!s || s.kind === 'R') return node;
    const section = { ...s, value: s.value / ratio };
    if (s.kind === 'LC') section.value2 = s.value2! / ratio;
    return { ...node, section };
  });
  const settings = { ...block.settings, cutoff: frequency };
  if (isBandResponse(settings.response)) settings.bandwidth = block.settings.bandwidth! * ratio;
  // Pin the running clock even when the design used an implicit sample rate.
  const wdf = { ...block.wdf, sampleRate: rate };
  if (wdf.prewarpFrequency === reference) wdf.prewarpFrequency = frequency;
  const model = buildWdf({ ...block, nodes, settings, wdf }, rate, wdf.rootId);
  return { ...stage, model, liveCircuit: { nodes, settings, wdf, model },
    transfer: wdfTransfer(analog, rate, model.prewarpFrequency, ratio) };
}

// Rebuild only the edited stage from its original design. Other stages keep
// their current live models, even when the bank contains identical copies.
export function adjustBlock(base: Compiled, target: TuningTarget, frequency: number, previous?: Adjustment): Adjustment | undefined {
  if (!Number.isFinite(frequency) || frequency < target.min || frequency > target.max)
    throw Error('Grenzfrequenzen müssen aufsteigend unter der halben Abtastrate liegen.');
  const current = previous?.base === base ? previous : undefined;
  const frequencies = new Map(current?.frequencies);
  if (frequency === target.reference) frequencies.delete(target.key);
  else frequencies.set(target.key, frequency);
  if (!frequencies.size) return undefined;
  const rate = base.model.sampleRate;
  const paths = (current?.compiled ?? base).paths.slice();
  const path = paths[target.path];
  const chain = path.chain.slice();
  const original = base.paths[target.path].chain[target.index];
  chain[target.index] = frequency === target.reference ? original : shift(original, rate, target.reference, frequency);
  paths[target.path] = { ...path, chain };
  return { base, frequencies, compiled: assembleFilter(paths, 'branches' in base.model, rate) };
}

export function tuneFilter(base: Compiled, target: TuningTarget, frequency: number): Compiled {
  return adjustBlock(base, target, frequency)?.compiled ?? base;
}
