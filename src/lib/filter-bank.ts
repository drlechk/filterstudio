import type { Branch, DigitalDesign, FilterBlock, Project } from './types';
import { designDigital, digitalResponse, edge, multiply, stableSection } from './digital';
import { designDigitalTolerance } from './digital-tolerance';
import { analyzeNetwork, type Complex, type NetworkAnalysis } from './network';
import { orderedSections } from './project';
import { buildWdf, defaultWdfSampleRate, type WdfModel } from './wdf';
import { wdfTransfer } from './wdf-response';
import type { BlockModel, FilterModel } from '../simulator/processor';

export const blockRate = (block: FilterBlock) =>
  block.digital?.sampleRate ?? block.wdf?.sampleRate ?? defaultWdfSampleRate(block.settings);
export const blockEdge = (block: FilterBlock) =>
  block.digital?.tolerance ? Math.max(...block.digital.tolerance.passband, ...block.digital.tolerance.stopband)
    : block.digital ? edge(block.digital) : (block.wdf?.prewarpFrequency ?? 0);
export const snapshotBlock = ({ bank: _bank, playground: _playground, ...block }: Project): FilterBlock => block;
export const branchesFor = (project: Project, bank: boolean): Branch[] =>
  bank ? (project.bank?.branches ?? []) : [{ gain: 1, blocks: [snapshotBlock(project)] }];
export type Transfer = (f: number) => Complex;
export type LiveCircuit = Required<Pick<Project, 'nodes' | 'settings' | 'wdf'>> & { model: WdfModel };
export type CompiledBlock = { model: BlockModel; transfer: Transfer } & (
  | { digital: DigitalDesign }
  | { digital?: never; block: FilterBlock; analog: NetworkAnalysis; liveCircuit: LiveCircuit }
);
type Path = { gain: number; chain: CompiledBlock[]; bypassed: boolean[] };
export type Compiled = { model: FilterModel; transfer: Transfer; branchTransfers: Transfer[]; paths: Path[] };

export function compileDigital(digital: DigitalDesign): CompiledBlock {
  const model = designDigital(digital);
  return { digital, model, transfer: (f) => digitalResponse(model, (2 * Math.PI * f) / digital.sampleRate) };
}

function compileBlock(block: FilterBlock, rate: number): CompiledBlock {
  if (block.digital) {
    const d = { ...block.digital, sampleRate: rate };
    return compileDigital(d.tolerance && rate !== block.digital.sampleRate ? designDigitalTolerance(d, d.tolerance) : d);
  }
  const model = buildWdf(block, rate, block.wdf?.rootId);
  const analog = analyzeNetwork(orderedSections(block.nodes, block.wires), {
    fRef: block.settings.cutoff,
    z1: block.settings.impedance,
    z2: block.z2,
  });
  const liveCircuit = { nodes: block.nodes, settings: block.settings, wdf: { ...block.wdf, sampleRate: rate }, model };
  return { block, analog, model, liveCircuit, transfer: wdfTransfer(analog, rate, model.prewarpFrequency) };
}

// Buffered DSP blocks. Each WDF is independently terminated and S21-normalized.
export function compileFilter(project: Project, bank: boolean, rate: number, analysisOnly = false): Compiled {
  const paths = branchesFor(project, bank).map(({ gain, blocks }) => ({
    gain,
    bypassed: blocks.map(block => !!block.bypassed),
    chain: blocks.map((block) => compileBlock(block, rate)),
  }));
  if (!analysisOnly && paths.some(({ chain, bypassed }) => chain.some(({ digital }, i) =>
    !bypassed[i] && digital?.kind === 'IIR' && digital.manual?.some(row => !stableSection(row)))))
    throw Error('Instabile IIR-Stufe. Wiedergabe dieses Entwurfs gesperrt.');
  return assembleFilter(paths, bank, rate);
}

export function assembleFilter(paths: Path[], bank: boolean, rate: number): Compiled {
  if (bank && !paths.length) {
    return { paths, model: { sampleRate: rate, emptyBank: true }, transfer: () => ({ re: 1, im: 0 }), branchTransfers: [] };
  }
  const first = paths[0].chain[0].model;
  // Preserve editor/tuning indices while omitting bypassed stages from both DSP and analysis.
  const active = paths.map(({ gain, chain, bypassed }) => ({
    gain, chain: chain.filter((_, i) => !bypassed[i]),
  }));
  const model: FilterModel =
    !bank && 'elements' in first
      ? first
      : { sampleRate: rate, branches: active.map((p) => ({ gain: p.gain, blocks: p.chain.map((b) => b.model) })) };
  const branchTransfers = active.map(({ gain, chain }) => (f: number) => {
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
  return { paths, model, transfer, branchTransfers };
}
export function signalAnalysis(transfer: Transfer) {
  const zero = { re: 0, im: 0 };
  return { evaluate: (f: number) => ({ s11: zero, s12: zero, s21: transfer(f), s22: zero }) };
}
