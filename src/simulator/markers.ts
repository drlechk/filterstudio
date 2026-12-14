export const markerColor = (index: number) =>
  ['trace-s12', 'trace-s22', 'trace-s11', 'trace-s21', 'success-text', 'text'][index % 6];

export function markerName(index: number): string {
  return (index >= 26 ? markerName(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));
}

// A new cursor starts in the widest unoccupied interval.
export function addMarker(markers: number[]) {
  const edges = [0, ...markers, 1].sort((a, b) => a - b);
  let width = 0,
    middle = 0.5;
  for (let i = 1; i < edges.length; i++) {
    if (edges[i] - edges[i - 1] > width) {
      width = edges[i] - edges[i - 1];
      middle = edges[i - 1] + width / 2;
    }
  }
  return [...markers, middle];
}

export function moveNearest(markers: number[], x: number) {
  if (!markers.length) return [x, x > 0.5 ? 0.25 : 0.75];
  const nearest = markers.reduce((best, value, i) => (Math.abs(x - value) < Math.abs(x - markers[best]) ? i : best), 0);
  return markers.map((v, i) => (i === nearest ? x : v));
}

export function zoomMarkers(markers: number[], start: number, end: number) {
  const lower = Math.min(start, end);
  const width = Math.abs(end - start);
  if (!width) return markers;
  return markers.map((x) => Math.min(1, Math.max(0, (x - lower) / width)));
}

export type PairOperation = 'difference' | 'distance' | 'ratio' | 'mean';
export type MarkerOperation = PairOperation | 'band' | 'slope';

// The first marker is the reference. In particular, B / A compares linear
// amplitudes even when the display is logarithmic.
export function comparePair(a: number, b: number, operation: PairOperation) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return undefined;
  switch (operation) {
    case 'difference': return b - a;
    case 'distance': return Math.abs(b - a);
    case 'ratio': return a === 0 ? undefined : b / a;
    case 'mean': return (a + b) / 2;
  }
}

export function markerBand(a: number, b: number) {
  const width = Math.abs(b - a);
  const center = a > 0 && b > 0 ? Math.sqrt(a * b) : undefined;
  return { width, center, quality: center && width ? center / width : undefined };
}

export function octaveSpan(a: number, b: number) {
  return a > 0 && b > 0 ? Math.log2(b / a) : undefined;
}
