import { createWdfProcessor } from '../lib/wdf-processor';
import type { WdfModel } from '../lib/wdf';
import type { Factor } from './oversampling';
import type { DigitalModel } from '../lib/digital';

export type BlockModel = WdfModel | DigitalModel;
type StateSpace = { a: number[][]; b: number[]; c: number[]; d: number };
export type FilterModel = WdfModel
  | { sampleRate: number; emptyBank: true }
  | { sampleRate: number; stateSpace: StateSpace }
  | { sampleRate: number; branches: { gain: number; blocks: BlockModel[] }[] };

// A unity path at the input clock bypasses the oversamplers as well as the filter.
export function playbackFilter(model: FilterModel, factor: Factor, bypass: boolean) {
  return bypass
    ? { model: { sampleRate: model.sampleRate / factor, branches: [{ gain: 1, blocks: [] }] }, factor: 1 as const }
    : { model, factor };
}

function blockProcessor(model: BlockModel): (x: number) => number {
  if ('elements' in model) {
    const filter = createWdfProcessor(model);
    const source = model.elements.find((e) => e.id === 'source')!;
    const load = model.elements.find((e) => e.id === 'load')!;
    const normalization = 2 * Math.sqrt(source.resistance / load.resistance);
    return (x: number) => filter.process(x) * normalization;
  }
  if ('taps' in model) {
    if (model.stages && model.stages.length > 1) {
      const chain = model.stages.map(taps => blockProcessor({ taps }));
      return x => {
        for (const stage of chain) x = stage(x);
        return x;
      };
    }
    const { taps } = model;
    const line = new Float64Array(taps.length);
    let pos = 0;
    return (x: number) => {
      line[pos] = x;
      let y = 0,
        j = pos;
      for (let i = 0; i < taps.length; i++) {
        y += line[j] * taps[i];
        if (--j < 0) j = line.length - 1;
      }
      if (++pos === line.length) pos = 0;
      return y;
    };
  }
  const state = new Float64Array(model.sections.length * 2);
  return (x: number) => {
    for (let i = 0; i < model.sections.length; i++) {
      const c = model.sections[i],
        j = i * 2;
      const y = c[0] * x + state[j];
      state[j] = c[1] * x - c[3] * y + state[j + 1];
      state[j + 1] = c[2] * x - c[4] * y;
      x = y;
    }
    return x;
  };
}

// Evaluate all delay inputs from the same previous sample. Each channel
// has its own buffers, and only connected terms cost work in the audio loop.
function graphProcessor({ a, b, c, d }: StateSpace) {
  let state = new Float64Array(a.length);
  let next = new Float64Array(a.length);
  function row(weights: number[], direct: number) {
    const terms = weights.flatMap((gain, i) => gain ? [{ gain, i }] : []);
    return (x: number) => {
      let y = direct * x;
      for (let k = 0; k < terms.length; k++) y += terms[k].gain * state[terms[k].i];
      return y;
    };
  }
  const output = row(c, d);
  const updates = a.map((weights, i) => row(weights, b[i]));
  return (x: number) => {
    const y = output(x);
    for (let i = 0; i < updates.length; i++) next[i] = updates[i](x);
    const previous = state;
    state = next;
    next = previous;
    return y;
  };
}

export function processor(model: FilterModel) {
  if ('emptyBank' in model) return (x: number) => x;
  if ('stateSpace' in model) return graphProcessor(model.stateSpace);
  if ('elements' in model) return blockProcessor(model);
  const paths = model.branches.map(({ gain, blocks }) => ({ gain, chain: blocks.map(blockProcessor) }));
  return (x: number) => {
    let sum = 0;
    for (let i = 0; i < paths.length; i++) {
      let y = x;
      const { gain, chain } = paths[i];
      for (let j = 0; j < chain.length; j++) y = chain[j](y);
      sum += gain * y;
    }
    return sum;
  };
}
