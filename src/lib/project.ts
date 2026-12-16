import { parseGraph } from './playground';
import { designDigital, validateDigital } from './digital';
import { meetsDigitalMask } from './digital-tolerance';
import type { DigitalDesign } from './types';
import type { CircuitNode, CircuitWire, FilterSettings, Project, Section } from './types';
import { bandEdges, isBandResponse, MIN_RELATIVE_BANDWIDTH } from './frequency';
import { parseTolerance } from './tolerance';
import { CIRCUIT_INITIAL_Y, CIRCUIT_PORT_SPACING, CIRCUIT_SPACING } from './circuit-layout';
import { isComponentPrecision } from './component-rounding';
import { wdfComponentScale } from './wdf-prewarp';
import { MIN_PASSBAND_RIPPLE, MAX_PASSBAND_RIPPLE, CAUER_ORDERS, CHEBYSHEV_II_ORDERS, LINKWITZ_RILEY_ORDERS, MAX_MONOTONIC_ORDER, MAX_PROTOTYPE_ORDER, MAX_CIRCUIT_NODES, MIN_LOAD_IMPEDANCE, cauerMinimumAttenuation, chebyshevIIMinimumAttenuation } from './filter-limits';

export const defaultSettings: FilterSettings = { family: 'butterworth', response: 'lowpass', order: 5, cutoff: 1e3, impedance: 50, ripple: 0.5, attenuation: 40 };
export function createCircuit(sections: Section[]): { nodes: CircuitNode[]; wires: CircuitWire[] } {
  const nodes: CircuitNode[] = [{ id: 'input', port: 'input', x: 0, y: CIRCUIT_INITIAL_Y }, ...sections.map((section, i) => ({ id: section.id, section, x: CIRCUIT_PORT_SPACING + CIRCUIT_SPACING * i, y: CIRCUIT_INITIAL_Y })), { id: 'output', port: 'output', x: CIRCUIT_PORT_SPACING + CIRCUIT_SPACING * sections.length, y: CIRCUIT_INITIAL_Y }];
  return { nodes, wires: nodes.slice(1).map((node, i) => ({ id: `wire-${nodes[i].id}-${node.id}`, source: nodes[i].id, target: node.id })) };
}
export function orderedSections(nodes: CircuitNode[], wires: CircuitWire[]): Section[] {
  const input = nodes.find(n => n.port === 'input');
  const output = nodes.find(n => n.port === 'output');
  if (!input || !output) throw new Error('Die Schaltung braucht einen Eingang und einen Ausgang.');
  const map = new Map(nodes.map(n => [n.id, n]));
  const outgoing = new Map<string, string>();
  const incoming = new Set<string>();
  for (const wire of wires) {
    if (!map.has(wire.source) || !map.has(wire.target)) throw new Error('Eine Verbindung endet an einem fehlenden Bauelement.');
    if (outgoing.has(wire.source) || incoming.has(wire.target)) throw new Error('Jeder Anschluss darf genau eine Verbindung haben. Parallelzweige werden als Shunt-Bauelement angelegt.');
    if (wire.source === output.id || wire.target === input.id) throw new Error('Verbindungen müssen vom Eingang zum Ausgang verlaufen.');
    outgoing.set(wire.source, wire.target); incoming.add(wire.target);
  }
  const seen = new Set<string>();
  const sections: Section[] = [];
  let current = input.id;
  while (current !== output.id) {
    if (seen.has(current)) throw new Error('Die Schaltung enthält einen geschlossenen Verbindungskreis.');
    seen.add(current);
    const next = outgoing.get(current);
    if (!next) throw new Error('Schaltung noch offen. Verbinde die Anschlüsse vom Eingang bis zum Ausgang.');
    const node = map.get(next)!;
    if (node.section) sections.push(node.section);
    current = next;
  }
  seen.add(output.id);
  if (seen.size !== nodes.length) throw new Error('Es gibt unverbundene Bauelemente. Verbinde oder entferne sie für die Auswertung.');
  return sections;
}
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const range = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 1e15;
const oneOf = <T extends string>(v: unknown, choices: readonly T[]): v is T => typeof v === 'string' && choices.includes(v as T);
const identifier = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128;
export function parseProject(raw: unknown): Project {
  if (!object(raw) || raw.version !== 1 || typeof raw.name !== 'string' || raw.name.length > 120) throw new Error('Keine gültige Filterstudio-Datei (Version 1).');
  const s = raw.settings;
  if (!object(s) || !oneOf(s.family, ['butterworth', 'chebyshev', 'chebyshev2', 'cauer', 'bessel', 'legendre', 'linkwitz-riley'] as const) || !oneOf(s.response, ['lowpass', 'highpass', 'bandpass', 'bandstop'] as const) || !range(s.order, 1, MAX_PROTOTYPE_ORDER) || !Number.isInteger(s.order) || !range(s.cutoff, 1, 1e12) || !range(s.impedance, .01, 1e6) || !range(s.ripple, MIN_PASSBAND_RIPPLE, MAX_PASSBAND_RIPPLE) || !range(s.attenuation, 20, 80) || !range(raw.z2, MIN_LOAD_IMPEDANCE, 1e9)) throw new Error('Ungültige Filterparameter in der Datei.');
  if (s.family === 'cauer' && (!CAUER_ORDERS.includes(s.order) || s.attenuation < cauerMinimumAttenuation(s.order))) throw new Error('Cauer benötigt einen Grad von 2 bis 19; ab Grad 7 mindestens 40 dB Sperrdämpfung.');
  if (s.family === 'chebyshev2' && (!CHEBYSHEV_II_ORDERS.includes(s.order) || s.attenuation < chebyshevIIMinimumAttenuation(s.order))) throw new Error('Chebyshev II benötigt ungerade Grade von 1 bis 11 und die für den Grad unterstützte Sperrdämpfung.');
  if (s.family === 'linkwitz-riley' && !LINKWITZ_RILEY_ORDERS.includes(s.order)) throw new Error('Linkwitz–Riley unterstützt gerade Grade von 2 bis 100.');
  if ((s.family === 'bessel' || s.family === 'legendre') && s.order > MAX_MONOTONIC_ORDER) throw new Error('Bessel und Legendre unterstützen Grade von 1 bis 20.');
  const settings: FilterSettings = { family: s.family, response: s.response, order: s.order, cutoff: s.cutoff, impedance: s.impedance, ripple: s.ripple, attenuation: s.attenuation };
  if (s.cauerVariant !== undefined) {
    if (!oneOf(s.cauerVariant, ['b', 'c'] as const)) throw new Error('Unbekannte Cauer-Variante.');
    settings.cauerVariant = s.cauerVariant;
  }
  if (s.loadImpedance !== undefined) {
    if (!range(s.loadImpedance, MIN_LOAD_IMPEDANCE, 1e9)) throw new Error('Die Lastimpedanz muss zwischen 0,001 Ω und 1 GΩ liegen.');
    settings.loadImpedance = s.loadImpedance;
  }
  if (s.ladderStart !== undefined) {
    if (!oneOf(s.ladderStart, ['series', 'shunt'] as const)) throw new Error('Der Leiterbeginn muss series oder shunt sein.');
    settings.ladderStart = s.ladderStart;
  }
  if (s.bandwidth !== undefined) {
    if (!range(s.bandwidth, Number.MIN_VALUE, 1e12)) throw new Error('Die Bandbreite muss positiv, endlich und höchstens 1 THz sein.');
    settings.bandwidth = s.bandwidth;
  }
  if (isBandResponse(settings.response)) {
    if (settings.bandwidth === undefined || settings.bandwidth / settings.cutoff < MIN_RELATIVE_BANDWIDTH * (1 - 1e-12)) throw new Error(`Bandfilter benötigen eine Bandbreite von mindestens ${(MIN_RELATIVE_BANDWIDTH * 100).toLocaleString('de-DE')} % der Mittenfrequenz.`);
    const { lower, upper } = bandEdges(settings);
    // Roundoff in the quadratic roots must not reject a mathematically exact edge limit.
    if (!range(lower, 1 - 1e-12, 1e12) || !range(upper, 1, 1e12 * (1 + 1e-12)) || !(upper > lower)) throw new Error('Beide Bandgrenzen müssen zwischen 1 Hz und 1 THz liegen.');
  }
  if (!Array.isArray(raw.nodes) || raw.nodes.length < 2 || raw.nodes.length > MAX_CIRCUIT_NODES || !Array.isArray(raw.wires) || raw.wires.length > MAX_CIRCUIT_NODES) throw new Error('Die Datei muss 2 bis 202 Schaltungsknoten enthalten.');
  const ids = new Set<string>();
  const nodes: CircuitNode[] = [];
  let inputs = 0, outputs = 0;
  for (const n of raw.nodes) {
    if (!object(n) || !identifier(n.id) || ids.has(n.id) || !range(n.x, -1e6, 1e6) || !range(n.y, -1e6, 1e6)) throw new Error('Ungültige oder doppelte Schaltungsknoten.');
    ids.add(n.id);
    if (n.port === 'input' || n.port === 'output') {
      if (n.section !== undefined) throw new Error('Ein Tor darf kein Bauelement sein.');
      if (n.port === 'input') inputs++; else outputs++;
      nodes.push({ id: n.id, x: n.x, y: n.y, port: n.port });
      continue;
    }
    if (n.port !== undefined) throw new Error('Unbekanntes Tor.');
    const e = n.section;
    if (!object(e) || e.id !== n.id || !oneOf(e.kind, ['R', 'L', 'C', 'LC'] as const) || !oneOf(e.connection, ['series', 'shunt'] as const) || !positive(e.value) || (e.label !== undefined && (typeof e.label !== 'string' || e.label.length > 40))) throw new Error('Ungültiger Bauelementwert oder Bauelementtyp.');
    const section: Section = { id: n.id, kind: e.kind, connection: e.connection, value: e.value };
    if (typeof e.label === 'string') section.label = e.label;
    if (e.kind === 'LC') {
      if (!positive(e.value2) || !oneOf(e.resonator, ['series', 'parallel'] as const)) throw new Error('Ungültiger Resonator in der Datei.');
      section.value2 = e.value2;
      section.resonator = e.resonator;
    }
    nodes.push({ id: n.id, x: n.x, y: n.y, section });
  }
  if (inputs !== 1 || outputs !== 1) throw new Error('Genau ein Eingang und ein Ausgang sind erforderlich.');
  const wireIds = new Set<string>();
  const wires: CircuitWire[] = [];
  for (const w of raw.wires) {
    if (!object(w) || !identifier(w.id) || wireIds.has(w.id) || typeof w.source !== 'string' || typeof w.target !== 'string' || !ids.has(w.source) || !ids.has(w.target) || w.source === w.target) throw new Error('Ungültige Verbindung in der Datei.');
    wireIds.add(w.id);
    wires.push({ id: w.id, source: w.source, target: w.target });
  }
  const sweep = raw.sweep;
  if (!object(sweep) || !range(sweep.min, .001, 1e15) || !range(sweep.max, .001, 1e15) || sweep.max <= sweep.min || !Number.isFinite(sweep.max / sweep.min) || !range(sweep.points, 50, 2001) || !Number.isInteger(sweep.points)) throw new Error('Ungültiger Frequenzbereich.');
  const tolerance = raw.tolerance === undefined ? undefined : parseTolerance(raw.tolerance);
  if (tolerance && tolerance.response !== settings.response) throw new Error('Ungültiges Toleranzschema in der Datei.');
  if (raw.componentPrecision !== undefined && !isComponentPrecision(raw.componentPrecision)) throw new Error('Ungültige Anzeigegenauigkeit für Bauteilwerte.');
  let wdf: Project['wdf'];
  if (raw.wdf !== undefined) {
    if (!object(raw.wdf) || !range(raw.wdf.sampleRate, 1, 1e15) || (raw.wdf.rootId !== undefined && (typeof raw.wdf.rootId !== 'string' || !raw.wdf.rootId.length || raw.wdf.rootId.length > 256))) throw new Error('Ungültige WDF-Einstellungen in der Datei.');
    wdf = { sampleRate: raw.wdf.sampleRate, ...(typeof raw.wdf.rootId === 'string' ? { rootId: raw.wdf.rootId } : {}) };
    if (raw.wdf.prewarpFrequency !== undefined) {
      if (typeof raw.wdf.prewarpFrequency !== 'number') throw new Error('Ungültige WDF-Einstellungen in der Datei.');
      wdfComponentScale(wdf.sampleRate, raw.wdf.prewarpFrequency);
      wdf.prewarpFrequency = raw.wdf.prewarpFrequency;
    }
  }
  let digital: DigitalDesign | undefined;
  if (raw.digital !== undefined) {
    if (!object(raw.digital)) throw Error('Ungültiger Digitalfilter.');
    const { kind, response, sampleRate, cutoff, upper, order, taps, window } = raw.digital;
    digital = { kind, response, sampleRate, cutoff, upper, order, taps, window } as DigitalDesign;
    if (raw.digital.bandMethod !== undefined) digital.bandMethod = raw.digital.bandMethod as DigitalDesign['bandMethod'];
    if (raw.digital.manual !== undefined) digital.manual = raw.digital.manual as number[][];
    validateDigital(digital);
    if (digital.manual && raw.digital.tolerance !== undefined) throw Error('Ungültiger Digitalfilter.');
    if (raw.digital.tolerance !== undefined) {
      const spec = parseTolerance(raw.digital.tolerance);
      if (spec.response !== digital.response || Math.max(...spec.passband, ...spec.stopband) >= digital.sampleRate / 2 ||
          !meetsDigitalMask(designDigital(digital), spec, digital.sampleRate))
        throw Error('Ungültiges Toleranzschema in der Datei.');
      digital.tolerance = spec;
    }
  }
  let bank: Project['bank'];
  if (raw.bank !== undefined) {
    const invalid = 'Ungültige Filterbank.';
    if (!object(raw.bank) || !range(raw.bank.sampleRate, 1, 1e15) || !Array.isArray(raw.bank.branches) || !raw.bank.branches.length || raw.bank.branches.length > 32) throw Error(invalid);
    let count = 0;
    bank = { sampleRate: raw.bank.sampleRate, branches: raw.bank.branches.map(branch => {
      if (!object(branch) || !range(branch.gain, -4, 4) || !Array.isArray(branch.blocks) || !branch.blocks.length || (count += branch.blocks.length) > 32) throw Error(invalid);
      return {gain: branch.gain, blocks: branch.blocks.map(block => {
        if (!object(block) || block.bank !== undefined || block.playground !== undefined) throw Error(invalid);
        if (block.bypassed !== undefined && typeof block.bypassed !== 'boolean') throw Error(invalid);
        const parsed = parseProject(block);
        return block.bypassed ? { ...parsed, bypassed: true } : parsed;
      })};
    }) };
  }
  return { ...(raw.playground !== undefined ? { playground: parseGraph(raw.playground) } : {}), ...(digital ? {digital} : {}), ...(bank ? {bank} : {}), version: 1, name: raw.name, settings, nodes, wires, z2: raw.z2, ...(tolerance ? { tolerance } : {}), ...(raw.componentPrecision !== undefined ? { componentPrecision: raw.componentPrecision } : {}), ...(wdf ? { wdf } : {}), sweep: { min: sweep.min, max: sweep.max, points: sweep.points } };
}
export function downloadFile(name: string, content: string | Blob, type = 'text/plain') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
