import { describe, expect, it } from 'vitest';
import { example, parseGraph, type Graph } from './playground';
import { analyzeGraph } from './playground-analysis';
import { createCircuit, defaultSettings, parseProject } from './project';
import { snapshotBlock } from './filter-bank';

function chain(count: number) {
  const g = example('blank');
  let from = 'in';
  for (let i=0; i<count; i++) {
    const id = 'd'+i;
    g.blocks.push({ id, type: 'delay', x: i*140, y: 30, factor: 1 });
    g.links.push({ from, to: id, port: 0 });
    from = id;
  }
  g.links.push({ from, to: 'out', port: 0 });
  return g;
}

describe('Digital Playground', () => {
  it('derives the moving average, including the delay pole and the Nyquist null', () => {
    const h = analyzeGraph(example('fir'));
    expect(h.num).toEqual([.5,.5]);
    expect(h.poles[0].re).toBe(0);
    expect(h.zeros[0].re).toBe(-1);
    expect(h.transfer(0).re).toBe(1);
    expect(h.transfer(24000).im).toBeCloseTo(0);
    expect(h.impulse.slice(0,4)).toEqual([.5,.5,0,0]);
  });

  it('uses the second input as the subtrahend and ignores disconnected parts', () => {
    const g = example('fir');
    g.blocks.find(b => b.id === 'sum')!.type = 'subtract';
    g.blocks.push({ id: 'stray', type: 'delay', x: 0, y: 0, factor: 1 });
    const h = analyzeGraph(g);
    expect(h.unused).toBe(1);
    expect(h.num).toEqual([.5,-.5]);
    expect(h.zeros[0].re).toBe(1);
    expect(h.transfer(0).re).toBe(0);
    expect(h.transfer(24000).re).toBe(1);
  });

  it('computes feedback with initial rest even if block order changes', () => {
    const g = example('iir');
    g.blocks.reverse();
    const h = analyzeGraph(g);
    expect(h.den).toEqual([1,-.75]);
    expect(h.num).toEqual([.25,0]);
    expect(h.zeros[0].re).toBe(0);
    expect(h.poles[0].re).toBe(.75);
    expect(h.impulse[8]).toBeCloseTo(.25*.75**8,13);
    expect(h.transfer(0).re).toBeCloseTo(1);
    g.blocks.find(b => b.id === 'feedback')!.factor = 1;
    const integrator = analyzeGraph(g);
    expect(integrator.poles[0].re).toBe(1);
    expect(integrator.impulse[127]).toBe(.25);
    expect(Number.isFinite(integrator.transfer(0).re)).toBe(false);
  });

  it('solves a second-order loop with complex poles and no direct feedback', () => {
    const g = example('iir');
    g.blocks.push({ id: 'next', type: 'delay', x: 0, y: 0, factor: 1 });
    g.blocks.find(b => b.id === 'sum')!.type = 'subtract';
    g.links.find(e => e.to === 'feedback')!.from = 'next';
    g.links.push({ from: 'd', to: 'next', port: 0 });
    const h = analyzeGraph(g);
    expect(h.den[1]).toBeCloseTo(0);
    expect(h.den[2]).toBeCloseTo(.75);
    expect(h.zeros).toHaveLength(2);
    expect(h.poles.map(p => p.im).sort((a,b) => a-b)).toEqual([expect.closeTo(-Math.sqrt(.75)),expect.closeTo(Math.sqrt(.75))]);
    expect(h.impulse.slice(0,4)).toEqual([.25,0,-.1875,0]);
    expect(h.transfer(12000).re).toBeCloseTo(1);
  });

  it('removes canceled states and handles a direct path or pure delay', () => {
    const g = example('fir');
    g.blocks.find(b => b.id === 'sum')!.type = 'subtract';
    g.links.find(e => e.to === 'sum' && e.port === 0)!.from = 'd';
    expect(analyzeGraph(g)).toMatchObject({ num: [0], den: [1], zeros: [], poles: [] });
    expect(analyzeGraph(chain(0))).toMatchObject({ num: [1], den: [1], zeros: [], poles: [] });
    const delay = analyzeGraph(chain(5));
    expect(delay.impulse[5]).toBe(1);
    expect(delay.zeros).toHaveLength(0);
    expect(delay.poles.map(p => p.re)).toEqual([0,0,0,0,0]);
    expect(() => analyzeGraph(chain(33))).toThrow('size');
  });

  it('explains incomplete graphs, instantaneous loops and zero divisors', () => {
    expect(() => analyzeGraph(example('blank'))).toThrow('open');
    const g = example('fir');
    g.blocks.find(b => b.type === 'divide')!.factor = 0;
    expect(() => analyzeGraph(g)).toThrow('zero');
    const loop = example('iir');
    loop.links.find(e => e.to === 'feedback')!.from = 'sum';
    expect(() => analyzeGraph(loop)).toThrow('loop');
  });

  it('preserves editable drafts in JSON without copying them into filter banks', () => {
    const graph = example('iir');
    graph.links.pop();
    const p = parseProject(JSON.parse(JSON.stringify({version:1, name:'Test', settings:defaultSettings, z2:50,
      ...createCircuit([{id:'R',kind:'R',value:100,connection:'series'}]), sweep:{min:1,max:10000,points:501}, playground:graph})));
    expect(p.playground).toEqual(graph);
    expect(snapshotBlock(p)).not.toHaveProperty('playground');
    const bad = (patch: Partial<Graph>) => expect(() => parseGraph({...graph,...patch})).toThrow();
    bad({ links:[...graph.links,graph.links[0]] });
    bad({ blocks:[...graph.blocks,graph.blocks[0]] });
    bad({ rate:0 });
    bad({ links:[{from:'missing',to:'out',port:0}] });
  });
});
