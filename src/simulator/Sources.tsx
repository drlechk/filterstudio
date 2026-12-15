import { fileInfo, radioInfo, type MediaInfo } from './media-info';
import { useEffect, useState } from 'react';
import { db } from './analysis';
import { RadioPicker } from './RadioPicker';
import { stations } from './radio';
import { AudioLines, ArrowUp, ChevronDown, Layers, Pencil, Plus, Power, X } from 'lucide-react';
import { PositiveInput } from '../components/PositiveInput';
import { usePreferences } from '../lib/preferences';
import { formatEngineering } from '../lib/network';
import { factors, type Factor } from './oversampling';
import {
  canListen,
  constantValue,
  external,
  groupSignals,
  kinds,
  clockRate,
  type Operation,
  sweep,
  tonal,
  type Kind,
  type Source,
} from './audio';

export type LayerNames = Partial<Record<number, string>>;

function LevelField({
  label,
  unit,
  value,
  set,
}: {
  label: string;
  unit: '%' | 'dB';
  value: number;
  set: (level: number) => void;
}) {
  const { number, t } = usePreferences();
  const [draft, setDraft] = useState<string | null>(null);
  const decibels = unit === 'dB';
  const display = decibels ? (value ? number(+db(value).toFixed(2), 6) : '−∞') : number(value * 100, 5);
  const text = draft?.trim().replace(',', '.').replace('−', '-');
  const input = Number(text);
  const valid = !!text && Number.isFinite(input) && (decibels ? input <= 0 : input >= 0 && input <= 100);
  return (
    <label className="number-field">
      <input
        aria-label={label + ' · ' + unit}
        type="text"
        inputMode={decibels ? 'text' : 'decimal'}
        value={draft ?? display}
        aria-invalid={draft !== null && !valid}
        title={decibels ? t('Höchstens 0 dB', 'Up to 0 dB') : '0 – 100 %'}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (valid) set(decibels ? 10 ** (input / 20) : input / 100);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setDraft(null);
        }}
      />
      <span>{unit}</span>
    </label>
  );
}

export function newSource(rate: number, id = 1, layer = 1): Source {
  const hz = [1000, 1500, 2500, 500][(id - 1) % 4];
  return {
    id,
    layer,
    op: '+',
    layerOp: '+',
    enabled: true,
    kind: 'sine',
    level: id === 1 ? 0.5 : 0.25,
    frequency: Number(((canListen(rate) ? 1 : rate / clockRate(rate)) * hz).toPrecision(6)),
    seconds: 5,
    end: rate * 0.4,
    url: stations[0].url,
  };
}

function Operator({ name, value, set }: { name: string; value: Operation; set: (op: Operation) => void }) {
  const { t } = usePreferences();
  return (
    <div className="sim-operator" role="group" aria-label={name}>
      {(['+', '−', '×'] as const).map((op, i) => (
        <button
          key={op}
          aria-pressed={value === op}
          aria-label={
            name + ' · ' + [t('Addieren', 'Add'), t('Subtrahieren', 'Subtract'), t('Multiplizieren', 'Multiply')][i]
          }
          onClick={() => set(op)}
        >
          {op}
        </button>
      ))}
    </div>
  );
}

function expression(sources: Source[]) {
  // Explicit parentheses show the actual left-to-right evaluation order.
  const fold = (parts: { op: Operation; text: string }[]) =>
    parts.reduce(
      (result, part, index) =>
        index ? (index > 1 ? '(' + result + ')' : result) + ' ' + part.op + ' ' + part.text : part.text,
      '',
    );
  return (
    fold(
      groupSignals(sources).map((group) => {
        const content = fold(group.indices.map((i) => ({ op: sources[i].op, text: 'S' + sources[i].id })));
        return { op: group.op, text: group.indices.length > 1 ? '(' + content + ')' : content };
      }),
    ) || '0'
  );
}

function MediaDetails({ source, live, initial }: { source: Source; live: boolean; initial?: MediaInfo }) {
  const { file, url, kind, enabled } = source;
  const [info, setInfo] = useState<MediaInfo>({});
  useEffect(() => {
    setInfo({});
    const controller = new AbortController();
    const update = (data: MediaInfo) => {
      if (!controller.signal.aborted) setInfo(data);
    };
    let timer: number | undefined;
    if (kind === 'file' && file) void fileInfo(file).then(update);
    if (kind === 'stream' && live && enabled && url) {
      const probe = () =>
        void radioInfo(url, controller.signal)
          .then(update)
          .catch(() => {});
      if (initial) update(initial);
      else probe();
      timer = window.setInterval(probe, 30000);
    }
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [kind, file, url, enabled, live, initial]);
  const station =
    kind === 'stream' &&
    (info.station || source.stationName || stations.find(item => item.url === url)?.name || (URL.canParse(url) && new URL(url).hostname));
  const title = [info.artist, info.title].filter(Boolean).join(' — ');
  const details = [station, info.genre, info.album, info.codec, info.rate && info.rate + ' Hz']
    .filter(Boolean)
    .join(' · ');
  return title || details ? (
    <div className="sim-tags">
      {title && <strong>{title}</strong>}
      {details && <small>{details}</small>}
    </div>
  ) : null;
}

export function useSourceNames(): Record<Kind, string> {
  const { t } = usePreferences();
  return {
    sine: t('Sinus', 'Sine'),
    triangle: t('Dreieck', 'Triangle'),
    square: t('Rechteck', 'Square'),
    saw: t('Sägezahn', 'Sawtooth'),
    linear: t('Linearer Sweep', 'Linear sweep'),
    log: t('Logarithmischer Sweep', 'Logarithmic sweep'),
    white: t('Weißes Rauschen', 'White noise'),
    pink: t('Rosa Rauschen', 'Pink noise'),
    brown: t('Braunes Rauschen', 'Brown noise'),
    impulse: t('Impuls', 'Impulse'),
    step: t('Sprung', 'Step'),
    constant: t('Konstante', 'Constant'),
    file: t('Audiodatei', 'Audio file'),
    stream: 'MP3 / AAC Stream',
    mic: t('Mikrofon', 'Microphone'),
  };
}

export function SourceFields({ source: s, rate, set, children }: {
  source: Source;
  rate: number;
  set: (patch: Partial<Source>) => void;
  children?: React.ReactNode;
}) {
  const { t } = usePreferences();
  const names = useSourceNames();
  const title = t('Quelle ', 'Source ') + s.id;
  const levelLabel = title + ' · ' + t('Pegel', 'Level');
  const freq = t('Frequenz', 'Frequency');
  const period = canListen(rate) ? t('Periode', 'Period') : t('Laufzeit pro Zyklus', 'Cycle duration');
  return (
    <>
      <select
        aria-label={title + ' · Signal'}
        value={s.kind}
        onChange={(e) => {
          const kind = e.target.value as Kind;
          set({
            kind,
            ...(sweep(kind) && !sweep(s.kind) ? { frequency: canListen(rate) ? 20 : rate / 2400 } : {}),
          });
        }}
      >
        {kinds.map((k) => (
          <option value={k} key={k}>
            {names[k]}
          </option>
        ))}
      </select>
      {s.kind === 'constant' && <>
        <div className="sim-row">
          {t('Wert', 'Value')}
          <PositiveInput value={constantValue(s)} label={title + ' · ' + t('Wert', 'Value')}
            unit="" min={-1e15} onChange={constant => set({ constant })} />
        </div>
        <input type="range" min={-1} max={1} step={0.001} value={constantValue(s)}
          aria-label={title + ' · ' + t('Konstante von −1 bis +1', 'Constant from −1 to +1')}
          onChange={event => set({ constant: +event.target.value })} />
        <small>{t('Der Wert geht direkt in die Mischung ein. Für Werte außerhalb von ±1 das Zahlenfeld verwenden.',
          'The value enters the mix directly. Use the number field for values outside ±1.')}</small>
      </>}
      {(tonal(s.kind) || sweep(s.kind)) && (
        <>
          <div className="sim-row">
            {sweep(s.kind) ? 'Start' : freq}
            <PositiveInput
              value={s.frequency}
              label={title + ' · ' + freq}
              unit="Hz"
              max={rate * 0.49999}
              onChange={(frequency) => set({ frequency })}
            />
          </div>
          <input
            type="range"
            aria-label={title + ' · Hz'}
            min={-5}
            max={Math.log10(0.49999)}
            step="any"
            value={Math.log10(s.frequency / rate)}
            onChange={(e) => set({ frequency: Number((rate * 10 ** +e.target.value).toPrecision(6)) })}
          />
        </>
      )}
      {sweep(s.kind) && (
        <div className="sim-row">
          {t('Ende', 'End')}
          <PositiveInput
            value={s.end}
            label={title + ' · ' + t('Ende', 'End')}
            max={rate * 0.49999}
            unit="Hz"
            onChange={(end) => set({ end })}
          />
        </div>
      )}
      {(sweep(s.kind) || s.kind === 'step' || s.kind === 'impulse') && (
        <div className="sim-row">
          {period}
          <PositiveInput
            value={s.seconds}
            label={title + ' · ' + period}
            min={0.01}
            max={300}
            unit="s"
            onChange={(seconds) => set({ seconds })}
          />
        </div>
      )}
      {s.kind === 'file' && s.file && <small>{s.file.name}</small>}
      {s.kind === 'file' && (
        <input
          type="file"
          aria-label={title + ' · ' + names.file}
          accept="audio/*,.mp3,.wav,.aac,.m4a"
          onChange={(e) => set({ file: e.target.files?.[0] })}
        />
      )}
      {s.kind === 'mic' && (
        <small>
          {t(
            'Der Browser fragt bei der Aktivierung nach Mikrofonzugriff. Zum Abhören Kopfhörer verwenden, um Rückkopplung zu vermeiden.',
            'Your browser requests access when the microphone is activated. Use headphones to avoid feedback.',
          )}
        </small>
      )}
      {s.kind === 'stream' && <RadioPicker source={s} title={title} set={set} />}
      {children}
      {s.kind !== 'constant' && <div className="sim-source-level">
        <label className="sim-row">
          {t('Pegel', 'Level')}
          <input
            type="range"
            aria-label={levelLabel}
            min="0"
            max="100"
            step="0.1"
            value={s.level * 100}
            onChange={(e) => set({ level: +e.target.value / 100 })}
          />
        </label>
        <LevelField label={levelLabel} unit="%" value={s.level} set={(level) => set({ level })} />
        <LevelField label={levelLabel} unit="dB" value={s.level} set={(level) => set({ level })} />
      </div>}
    </>
  );
}

export function OversamplingControl({ factor, change, rate, filterRate, paused }: {
  factor: Factor;
  change: (factor: Factor) => void;
  rate: number;
  filterRate?: number;
  paused?: boolean;
}) {
  const { t, language } = usePreferences();
  const hz = (value: number) => formatEngineering(value, 'Hz', 6, language);
  return (
    <div className="sim-oversampling">
      <label className="sim-row">
        <strong>Oversampling</strong>
        <select value={factor} onChange={e => change(Number(e.target.value) as Factor)}>
          {factors.map(n => <option key={n} value={n}>{n === 1 ? t('Aus', 'Off') : n + '×'}</option>)}
        </select>
      </label>
      {paused && factor > 1 && <small>{t('Pausiert, bis ein Block eingefügt wird.', 'Paused until a block is added.')}</small>}
      {!paused && filterRate && filterRate !== rate && (
        <div className="sim-rates" aria-live="polite">
          <small>{t('Eingang', 'Input')}<strong>{hz(rate)}</strong></small>
          <span>↑</span>
          <small>Filter<strong>{hz(filterRate)}</strong></small>
          <span>↓</span>
          <small>{t('Ausgang', 'Output')}<strong>{hz(rate)}</strong></small>
        </div>
      )}
    </div>
  );
}

function sourceDetails(source: Source, language: string, number: (n: number, digits: number) => string) {
  const hz = (f: number) => formatEngineering(f, 'Hz', 5, language);
  const { kind, frequency, seconds, level, url } = source;
  if (kind === 'constant') return number(constantValue(source), 7);
  const detail = sweep(kind) ? `${hz(frequency)} → ${hz(source.end)} · ${number(seconds, 5)} s`
    : tonal(kind) ? hz(frequency)
    : kind === 'step' || kind === 'impulse' ? number(seconds, 5) + ' s'
    : kind === 'file' ? source.file?.name
    : kind === 'stream' ? source.stationName || stations.find(item => item.url === url)?.name || (URL.canParse(url) && new URL(url).hostname)
    : '';
  return [detail, number(level * 100, 5) + ' %'].filter(Boolean).join(' · ');
}

export function Sources({
  oversamplingControl,
  radio,
  live,
  sources,
  rate,
  change,
  layerNames,
  renameLayer,
}: {
  oversamplingControl: React.ReactNode;
  radio?: { id: number; info: MediaInfo };
  live: boolean;
  layerNames: LayerNames;
  renameLayer: (id: number, name: string) => void;
  sources: Source[];
  rate: number;
  change: (next: Source[]) => void;
}) {
  const { t, number, language } = usePreferences();
  const names = useSourceNames();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  // IDs survive reordering, but the mixer can reuse the highest deleted ID.
  useEffect(() => {
    if (!collapsed.size) return;
    const present = new Set(sources.flatMap(s => ['s' + s.id, 'l' + s.layer]));
    setCollapsed(previous => [...previous].every(key => present.has(key))
      ? previous : new Set([...previous].filter(key => present.has(key))));
  }, [sources, collapsed.size]);
  function foldControl(key: string, name: string) {
    const folded = collapsed.has(key);
    const label = name + ' · ' + (folded ? t('Ausklappen', 'Expand') : t('Einklappen', 'Collapse'));
    return {
      'aria-label': label,
      'aria-expanded': !folded,
      title: label,
      onClick: () => setCollapsed(previous => {
        const next = new Set(previous);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
    };
  }
  const layerName = (id: number) => layerNames[id]?.trim() || 'Layer ' + id;
  const layers = [...new Set(sources.map((s) => s.layer))];
  const nextId = Math.max(...sources.map((s) => s.id)) + 1;
  const moveUp = (index: number) => {
    const next = sources.slice();
    next[index - 1] = { ...sources[index], op: sources[index - 1].op };
    next[index] = { ...sources[index - 1], op: sources[index].op };
    change(next);
  };
  function moveToLayer(source: Source, layer: number) {
    const next = sources.filter((s) => s !== source);
    const last = next.map((s) => s.layer).lastIndexOf(layer);
    next.splice(last + 1, 0, { ...source, layer, layerOp: next[last].layerOp });
    change(next);
  }
  return (
    <aside className="sidebar sim-sources">
      <h2>
        <AudioLines size={17} />
        {t('Eingangssignale', 'Input signals')}
      </h2>
      {oversamplingControl}
      <div className="sim-formula">
        <span>{t('Eingang', 'Input')}</span>
        <strong>{expression(sources)}</strong>
      </div>
      {layers.map((layer, group) => {
        const members = sources.filter((s) => s.layer === layer);
        const first = sources.indexOf(members[0]);
        const name = layerName(layer);
        const layerKey = 'l' + layer;
        const folded = collapsed.has(layerKey);
        const enabled = members.filter(s => s.enabled);
        function moveLayerUp() {
          const previous = sources.filter((s) => s.layer === layers[group - 1]);
          const next = sources.slice();
          next.splice(
            first - previous.length,
            previous.length + members.length,
            ...members.map((s) => ({ ...s, layerOp: previous[0].layerOp })),
            ...previous.map((s) => ({ ...s, layerOp: members[0].layerOp })),
          );
          change(next);
        }
        function add() {
          const next = sources.slice();
          next.splice(first + members.length, 0, { ...newSource(rate, nextId, layer), layerOp: members[0].layerOp });
          change(next);
        }
        return (
          <div key={layer} className="sim-layer" data-folded={folded}>
            <div className="sim-row sim-layer-head">
              <button type="button" className="sim-fold" {...foldControl(layerKey, name)}>
                <ChevronDown size={16} />
                {folded && <span>
                  <strong>{group > 0 && members[0].layerOp + ' '}{name}</strong>
                  <small>{enabled.length}/{members.length} {t('aktiv', 'active')} · {expression(members)}</small>
                </span>}
              </button>
              {!folded && <>
                <label className="sim-layer-name">
                  <Layers size={14} />
                  <input
                    aria-label={t('Name von Layer ', 'Name of layer ') + layer}
                    placeholder={'Layer ' + layer}
                    title={name}
                    maxLength={60}
                    value={layerNames[layer] ?? name}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => renameLayer(layer, e.target.value)}
                    onBlur={(e) => {
                      if (e.target.value !== name) renameLayer(layer, name);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                  />
                  <Pencil size={12} />
                </label>
                {group > 0 && (
                  <button
                    className="sim-move"
                    aria-label={name + ' · ' + t('Nach oben', 'Move up')}
                    onClick={moveLayerUp}
                  >
                    <ArrowUp size={14} />
                  </button>
                )}
                {group > 0 && (
                  <Operator
                    name={name}
                    value={members[0].layerOp}
                    set={(layerOp) => change(sources.map((s) => (s.layer === layer ? { ...s, layerOp } : s)))}
                  />
                )}
              </>}
            </div>
            <div className="sim-layer-items">
              {members.map((s, index) => {
                const title = t('Quelle ', 'Source ') + s.id;
                const sourceKey = 's' + s.id;
                const compact = collapsed.has(sourceKey);
                const details = compact ? sourceDetails(s, language, number) : '';
                const set = (patch: Partial<Source>) => change(sources.map((x) => (x === s ? { ...x, ...patch } : x)));
                return (
                  <section key={s.id} aria-label={title} data-folded={compact}>
                    {!compact && index > 0 && (
                      <div className="sim-row">
                        <Operator name={title} value={s.op} set={(op) => set({ op })} />
                        <button
                          title={t('Nach oben', 'Move up')}
                          aria-label={title + ' · ' + t('Nach oben', 'Move up')}
                          onClick={() => moveUp(first + index)}
                        >
                          <ArrowUp size={14} />
                        </button>
                      </div>
                    )}
                    <div className="sim-row sim-source-head">
                      <button type="button" className="sim-fold" {...foldControl(sourceKey, title)}>
                        <ChevronDown size={16} />
                        <span>
                          <strong>{compact && index > 0 && s.op + ' '}S{s.id} · {compact ? names[s.kind] : title}</strong>
                          {compact && <small title={details}>{details}</small>}
                        </span>
                      </button>
                      <button
                        className="sim-switch"
                        aria-label={title}
                        aria-pressed={s.enabled}
                        onClick={() => set({ enabled: !s.enabled })}
                      >
                        <Power size={13} />
                        {s.enabled ? t('Ein', 'On') : t('Aus', 'Off')}
                      </button>
                      {sources.length > 1 && (
                        <button
                          className="sim-remove"
                          aria-label={title + ' · ' + t('Entfernen', 'Remove')}
                          onClick={() => change(sources.filter((x) => x !== s))}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <SourceFields source={s} rate={rate} set={set}>
                      {(s.kind === 'file' || s.kind === 'stream') && (
                        <MediaDetails source={s} live={live} initial={radio?.id === s.id ? radio.info : undefined} />
                      )}
                    </SourceFields>
                    {layers.length > 1 && (
                      <label className="sim-row">
                        {t('Zuordnung', 'Assign to')}
                        <select
                          aria-label={title + ' · Layer'}
                          value={layer}
                          onChange={(e) => moveToLayer(s, +e.target.value)}
                        >
                          {layers.map((id) => (
                            <option key={id} value={id}>
                              {layerName(id)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {!s.enabled && external(s.kind) && (
                      <small>{t('Quelle zum Abspielen einschalten.', 'Enable this source to play it.')}</small>
                    )}
                  </section>
                );
              })}
            </div>
            <button className="sim-add" onClick={add} aria-label={name + ' · ' + t('Quelle hinzufügen', 'Add source')}>
              <Plus size={14} />
              {t('Quelle hinzufügen', 'Add source')}
            </button>
          </div>
        );
      })}
      <button
        className="sim-add sim-add-layer"
        onClick={() => change([...sources, newSource(rate, nextId, Math.max(...layers) + 1)])}
      >
        <Plus size={15} />
        {t('Layer hinzufügen', 'Add layer')}
      </button>
      <details className="sim-explain">
        <summary>
          <ChevronDown size={14} />
          {t('Mischung', 'Mixing')}
        </summary>
        {t(
          'Die Rechnung läuft von oben nach unten, zuerst pro Layer, dann für die Layer zusammen. Ausgeschaltete Quellen werden übersprungen. Die erste aktive Quelle und der erste aktive Layer liefern jeweils den Startwert.',
          'Operations run from top to bottom, first within each layer, then across layers. Disabled sources are skipped. The first active source and the first active layer each provide a starting value.',
        )}
      </details>
    </aside>
  );
}
