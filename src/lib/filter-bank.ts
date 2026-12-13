import type { Branch, FilterBlock, Project } from './types';
import { designDigital, digitalResponse, edge, multiply } from './digital';
import { analyzeNetwork, type Complex } from './network';
import { orderedSections } from './project';
import { buildWdf, defaultWdfSampleRate } from './wdf';
import { wdfTransfer } from './wdf-response';
import type { BlockModel, FilterModel } from '../simulator/processor';

export const blockRate = (block: FilterBlock) =>
  block.digital?.sampleRate ?? block.wdf?.sampleRate ?? defaultWdfSampleRate(block.settings);
export const blockEdge = (block: FilterBlock) =>
  block.digital ? edge(block.digital) : (block.wdf?.prewarpFrequency ?? 0);
export const snapshotBlock = ({ bank: _bank, ...block }: Project): FilterBlock => block;
export const branchesFor = (project: Project, bank: boolean): Branch[] =>
  bank ? (project.bank?.branches ?? []) : [{ gain: 1, blocks: [snapshotBlock(project)] }];
export type Transfer = (f: number) => Complex;
export type Compiled = { model: FilterModel; transfer: Transfer; branchTransfers: Transfer[] };

function compileBlock(block: FilterBlock, rate: number): { model: BlockModel; transfer: Transfer } {
  if (block.digital) {
    const model = designDigital(block.digital, rate);
    return { model, transfer: (f) => digitalResponse(model, (2 * Math.PI * f) / rate) };
  }
  const model = buildWdf(block, rate, block.wdf?.rootId);
  const analog = analyzeNetwork(orderedSections(block.nodes, block.wires), {
    fRef: block.settings.cutoff,
    z1: block.settings.impedance,
    z2: block.z2,
  });
  return { model, transfer: wdfTransfer(analog, rate, model.prewarpFrequency) };
}

// Buffered DSP blocks. Each WDF is independently terminated and S21-normalized.
export function compileFilter(project: Project, bank: boolean, rate: number): Compiled {
  const paths = branchesFor(project, bank).map(({ gain, blocks }) => ({
    gain,
    chain: blocks.map((block) => compileBlock(block, rate)),
  }));
  if (!paths.length) throw Error('Die Filterbank ist leer.');
  const first = paths[0].chain[0].model;
  const model: FilterModel =
    !bank && 'elements' in first
      ? first
      : { sampleRate: rate, branches: paths.map((p) => ({ gain: p.gain, blocks: p.chain.map((b) => b.model) })) };
  const branchTransfers = paths.map(({ gain, chain }) => (f: number) => {
    let branch = { re: gain, im: 0 };
    for (const stage of chain) branch = multiply(branch, stage.transfer(f));
    return branch;
  });
  const transfer = (f: number) => {
    const total = { re: 0, im: 0 };
    for (const evaluate of branchTransfers) {
      const branch = evaluate(f);
      total.re += branch.re;
      total.im += branch.im;
    }
    return total;
  };
  return { model, transfer, branchTransfers };
}
export function signalAnalysis(transfer: Transfer) {
  const zero = { re: 0, im: 0 };
  return { evaluate: (f: number) => ({ s11: zero, s12: zero, s21: transfer(f), s22: zero }) };
}
