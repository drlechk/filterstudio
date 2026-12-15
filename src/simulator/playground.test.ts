import { describe, expect, it } from 'vitest';
import { example } from '../lib/playground';
import { analyzeGraph, compilePlayground } from '../lib/playground-analysis';
import { magnitude } from '../lib/network';
import { audioEngine, frame, type Signal } from './audio';
import { playbackFilter, processor } from './processor';
import { tuningTargets } from './tuning';

const rate = 48000;
const source: Signal = {
  id: 1, layer: 1, layerOp: '+', op: '+', enabled: true, kind: 'file',
  level: 1, frequency: 1500, end: 10000, seconds: 1,
};

describe('Digital Playground playback', () => {
  it.each(['fir', 'iir'] as const)('matches the %s graph impulse on independent stereo channels across buffers', kind => {
    const graph = example(kind);
    const compiled = compilePlayground(graph, rate);
    expect(tuningTargets(compiled)).toEqual([]);
    const engine = audioEngine({ model: structuredClone(compiled.model), signals: [source] });
    const data = frame(128);
    const left = new Float32Array(64), right = new Float32Array(64);
    left[63] = 1;
    engine.render(data, 0, 64, [[left, right]]);
    left.fill(0);
    right[1] = -1;
    engine.render(data, 64, 64, [[left, right]]);
    const { impulse } = analyzeGraph(graph);
    for (let i = 0; i < 128; i++) {
      expect(data[2][i]).toBeCloseTo(impulse[i - 63] ?? 0, 7);
      expect(data[3][i]).toBeCloseTo(-(impulse[i - 65] ?? 0), 7);
    }
  });

  it('updates all delays simultaneously and ignores disconnected blocks', () => {
    const graph = example('blank');
    for (const id of ['first', 'second', 'unused'])
      graph.blocks.push({ id, type: 'delay', x: 0, y: 0, factor: 1 });
    graph.links = [
      { from: 'in', to: 'first', port: 0 }, { from: 'first', to: 'second', port: 0 },
      { from: 'second', to: 'out', port: 0 },
    ];
    const process = processor(compilePlayground(graph, rate).model);
    expect([1, 2, 3, 4].map(process)).toEqual([0, 0, 1, 2]);
  });

  it('uses the internal clock for the response and returns to the source clock for bypass', () => {
    const { model, transfer } = compilePlayground(example('fir', 44100), rate * 2);
    expect(model.sampleRate).toBe(rate * 2);
    expect(magnitude(transfer(rate / 2))).toBeCloseTo(Math.SQRT1_2, 12);
    const engine = audioEngine({ model, factor: 2, signals: [{ ...source, kind: 'sine' }] });
    const data = frame(4096);
    engine.render(data, 0, 2048, []);
    const peak = (channel: number) => Math.max(...data[channel].subarray(1024, 2048));
    expect(peak(2) / peak(0)).toBeCloseTo(magnitude(transfer(source.frequency)), 2);
    const bypass = playbackFilter(model, 2, true);
    engine.replaceFilter(bypass.model, bypass.factor);
    engine.render(data, 2048, 2048, []);
    expect(data[2].slice(3072)).toEqual(data[0].slice(3072));
  });

  it('rejects unfinished graphs and internally unstable feedback even after pole cancellation', () => {
    expect(() => compilePlayground(example('blank'), rate)).toThrow('open');
    const graph = example('iir');
    graph.blocks.find(b => b.id === 'feedback')!.factor = 1.2;
    expect(() => compilePlayground(graph, rate)).toThrow('unstable');
    // y - y cancels at the output, but the internal delay still grows.
    graph.blocks.push({ id: 'cancel', type: 'subtract', x: 0, y: 0, factor: 1 });
    graph.links.find(e => e.to === 'out')!.from = 'cancel';
    graph.links.push({ from: 'sum', to: 'cancel', port: 0 }, { from: 'sum', to: 'cancel', port: 1 });
    expect(analyzeGraph(graph).poles).toEqual([]);
    expect(() => compilePlayground(graph, rate)).toThrow('unstable');
  });
});
