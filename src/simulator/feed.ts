import type { Frame } from './audio';
import type { Transfer } from '../lib/filter-bank';
import type { FftConfig } from './analysis';
import type { Tap, View } from './plot';

export type Layout = 'overlay' | 'columns' | 'rows';
export type ViewSettings = {
  view: View;
  tap: Tap;
  channel: number;
  config: FftConfig;
  zoom: number;
  log: boolean;
  linear: boolean;
  floor: number;
  auto: boolean;
  scale: number;
  autoTime: boolean;
  duration: number;
  min: number;
  max: number;
  reference: boolean;
  amplitude: boolean;
  pair: number[];
  markers: number[];
  layouts: Partial<Record<View, Layout>>;
};
export type Snapshot = {
  name: string;
  analysis: Transfer;
  rate: number;
  transient: boolean;
  sweepReady: boolean;
  sourceKey: string;
  preview?: Frame;
  running: boolean;
};
type Entry = { feed: AnalyzerFeed; initial: ViewSettings; window: Window };
type Owner = Window & { filterstudioAnalyzers?: Map<string, Entry> };

// One worklet, many readers. PCM is shared read-only with same-origin children.
// Each view collects its own windows and can freeze or change FFT independently.
export class AnalyzerFeed {
  private snapshot: Snapshot | null = null;
  private listeners = new Set<() => void>();
  private readers = new Set<(block: Frame) => void>();
  getSnapshot = () => this.snapshot;
  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  listen = (capture: (block: Frame) => void) => {
    this.readers.add(capture);
    return () => {
      this.readers.delete(capture);
    };
  };
  emit(block: Frame) {
    for (const capture of this.readers) capture(block);
  }
  publish(snapshot: Snapshot | null) {
    this.snapshot = snapshot;
    for (const notify of this.listeners) notify();
  }
  open(destination: 'tab' | 'window', initial: ViewSettings) {
    const id = crypto.randomUUID();
    const url = new URL(window.location.href);
    url.hash = 'analyzer/' + id;
    const owner = window as Owner;
    const registry = (owner.filterstudioAnalyzers ??= new Map());
    const child = window.open(
      url,
      '_blank',
      destination === 'window' ? 'popup=yes,width=1120,height=780,resizable=yes,scrollbars=yes' : undefined,
    );
    if (!child) return false;
    registry.set(id, { feed: this, initial, window: child });
    child.focus();
    return true;
  }
  prune(all = false) {
    const registry = (window as Owner).filterstudioAnalyzers;
    registry?.forEach((entry, id) => {
      if (entry.feed === this && (all || entry.window.closed)) registry.delete(id);
    });
  }
}

export function findAnalyzer(id: string) {
  try {
    const entry = (window.opener as Owner | null)?.filterstudioAnalyzers?.get(id);
    if (entry?.window === window) return entry;
  } catch {
    /* The owner navigated to another origin. */
  }
}
