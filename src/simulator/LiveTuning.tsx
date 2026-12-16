import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pin, PinOff, RotateCcw } from 'lucide-react';
import { FrequencyInput } from '../components/FrequencyInput';
import type { FilterBank } from '../lib/types';
import type { Compiled } from '../lib/filter-bank';
import type { FrequencyUnit } from '../lib/frequency-units';
import { formatEngineering } from '../lib/network';
import { frequencyAt, frequencyPosition, type FrequencyScale } from '../lib/plot-scales';
import { usePreferences } from '../lib/preferences';
import { formatUnitValue } from '../lib/unit-values';
import type { WdfModel } from '../lib/wdf';
import { analogToDigitalFrequency } from '../lib/wdf-response';
import { adaptorCoefficientPorts, portSubscript } from '../lib/wdf-signal-flow';
import { adjustBlock, previousBlockKeys, tuningTargets, type Adjustment, type BankTuning, type TuningTarget } from './tuning';

export function LiveValues({ model }: { model: WdfModel }) {
  const { t, language } = usePreferences();
  const locale = language === 'de' ? 'de-DE' : 'en-US';
  const rows = model.adaptors.map(adaptor => ({
    adaptor, ports: adaptorCoefficientPorts(adaptor).independent,
  }));
  const columns = Array.from({ length: Math.max(...rows.map(row => row.ports.length)) }, (_, i) => i);
  // Keep the same significant digits even when a value exceeds the SI prefix range.
  function display(value: number, unit: string) {
    const text = formatEngineering(value, unit, 6, locale);
    if (text.length <= 13) return text;
    return value.toExponential(5).replace('.', language === 'de' ? ',' : '.') + ' ' + unit;
  }
  return (
    <div className="live-values">
      <table>
        <thead><tr><th>{t('Bauteil', 'Element')}</th><th>Analog</th><th>WDF</th><th>Rₚ</th></tr></thead>
        <tbody>{model.elements.map(e => {
          const unit = e.kind === 'C' ? 'F' : e.kind === 'L' ? 'H' : 'Ω';
          return <tr key={e.id}>
            <th title={e.label}>{e.label}</th>
            <td>{display(e.analogValue ?? e.value, unit)}</td>
            <td>{display(e.value, unit)}</td>
            <td>{display(e.resistance, 'Ω')}</td>
          </tr>;
        })}</tbody>
      </table>
      <table className="live-coefficients" aria-label={t('Unabhängige Adaptor-Koeffizienten', 'Independent adaptor coefficients')}>
        <thead><tr><th>Adaptor</th>{columns.map(i => <th key={i}>γ{portSubscript(i)}</th>)}</tr></thead>
        <tbody>{rows.map(({ adaptor, ports }) => <tr key={adaptor.id}>
          <th scope="row" title={adaptor.adaptedPort === null ? t('Wurzeladaptor', 'Root adaptor')
            : t(`Reflexionsfrei an Tor ${adaptor.adaptedPort + 1}`, `Reflection-free at port ${adaptor.adaptedPort + 1}`)}>
            {adaptor.label}{adaptor.adaptedPort === null && t(' · Wurzel', ' · Root')}
          </th>
          {columns.map(i => {
            const port = ports[i];
            if (port === undefined) return <td key={i} />;
            const value = adaptor.ports[port].coefficient;
            return <td key={i} title={t('Tor', 'Port') + ` ${port + 1} · ${value}`}>{formatUnitValue(value, 1, language)}</td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

// Only the controls stick. The readout tables can be taller than a phone screen.
function TuningBar({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [pinned, setPinned] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current;
    const panel = element?.closest<HTMLElement>('[role="tabpanel"]');
    if (!pinned || !element || !panel) return;
    // Keep the simulator's sticky sources below the bar when controls wrap.
    const measure = () => panel.style.setProperty('--tuning-height', element.offsetHeight + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      panel.style.removeProperty('--tuning-height');
    };
  }, [pinned]);
  const label = t('Oben anheften', 'Pin on top');
  return <div ref={bar} className="live-tuning" data-pinned={pinned}>
    <div className="live-tuning-row">
      {children}
      <button type="button" className="live-pin" aria-pressed={pinned} aria-label={label}
        title={pinned ? t('Anheftung lösen', 'Unpin') : label} onClick={() => setPinned(value => !value)}>
        {pinned ? <PinOff size={15} /> : <Pin size={15} />}
        <span>{pinned ? t('Lösen', 'Unpin') : label}</span>
      </button>
    </div>
  </div>;
}

// Keep draft movements local so a slow render cannot stall the slider itself.
function FrequencySlider({ target, frequency, label, unit, setUnit, scale, setScale, change }: {
  target: TuningTarget; frequency: number; label: string;
  unit: FrequencyUnit; setUnit: (unit: FrequencyUnit) => void;
  scale: FrequencyScale; setScale: (scale: FrequencyScale) => void; change: (hz: number) => void;
}) {
  const { t, language } = usePreferences();
  const [deferred, setDeferred] = useState(false);
  const [draft, setDraft] = useState<number>();
  const dragging = useRef(false);
  const frame = useRef<number | null>(null);
  const recent = useRef<boolean[]>([]);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  function slide(position: number) {
    const hz = frequencyAt(position, target.min, target.max, scale);
    const rounded = position === 0 || position === 1 ? hz : Number(hz.toPrecision(6));
    const next = Math.max(target.min, Math.min(target.max, rounded));
    if (deferred && dragging.current) return setDraft(next);
    if (!deferred && dragging.current && frame.current === null) {
      // Include React's downstream graph and plot work. Ignore isolated stalls
      // and background tabs where animation frames can be suspended.
      const start = performance.now();
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        if (document.hidden || !dragging.current) return;
        recent.current = [...recent.current.slice(-4), performance.now() - start > 65];
        if (recent.current.filter(Boolean).length >= 3) setDeferred(true);
      });
    }
    change(next);
  }
  function finish() {
    if (!dragging.current) return;
    dragging.current = false;
    if (draft !== undefined) change(draft);
    setDraft(undefined);
  }
  const value = draft ?? frequency;
  return <>
    <div className="live-slider">
      <input className="live-frequency" aria-label={label} type="range"
        min={0} max={1} step="0.0001" disabled={target.min === target.max}
        value={target.min === target.max ? 0 : frequencyPosition(value, target.min, target.max, scale)}
        aria-valuetext={formatEngineering(value, 'Hz', 6, language)}
        onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerUp={finish} onLostPointerCapture={finish} onPointerCancel={finish} onBlur={finish}
        onKeyDown={() => { dragging.current = true; }} onKeyUp={finish}
        onChange={e => slide(+e.target.value)} />
      <select aria-label={t('Skala der Live-Abstimmung', 'Live tuning scale')}
        value={scale} onChange={e => setScale(e.target.value as FrequencyScale)}>
        <option value="log">{t('Logarithmisch', 'Logarithmic')}</option>
        <option value="linear">{t('Linear', 'Linear')}</option>
      </select>
    </div>
    <FrequencyInput label={label} value={value} min={target.min} max={target.max}
      unit={unit} onUnitChange={setUnit} onChange={change} />
    {deferred && <small className="live-slow" role="status">{t(
      'Live-Berechnung zu langsam. Frequenz wird erst beim Loslassen übernommen.',
      'Live updates are too slow. Changes apply on release.',
    )}</small>}
  </>;
}

export function useLiveTuning(base: Compiled, bank?: FilterBank) {
  const { t, translate, language } = usePreferences();
  const [enabled, setEnabled] = useState(false);
  const [index, setIndex] = useState(0);
  const [unit, setUnit] = useState<FrequencyUnit>('Hz');
  const [scale, setScale] = useState<FrequencyScale>('log');
  const [expanded, setExpanded] = useState(false);
  const [inputRevision, setInputRevision] = useState(0);
  const [adjustment, setAdjustment] = useState<Adjustment>();
  const [error, setError] = useState('');
  const targets = useMemo(() => tuningTargets(base), [base]);
  const [previous, setPrevious] = useState({ bank, targets });
  const target = targets[index] ?? targets[0];
  const format = (f: number) => formatEngineering(f, 'Hz', 6, language === 'de' ? 'de-DE' : 'en-US');

  const select = useCallback((next: number) => {
    setIndex(next);
    setEnabled(true);
    setInputRevision(n => n + 1);
    setError('');
  }, []);
  const current = adjustment?.base === base ? adjustment : undefined;
  const compiled = current?.compiled ?? base;
  const selected = enabled ? target?.key : undefined;
  const bankTuning = useMemo<BankTuning | undefined>(() => bank && targets.length
    ? { adjustment: current, targets, selected, select } : undefined,
    [bank, current, targets, selected, select]);

  function resetAll() {
    setAdjustment(undefined);
    setInputRevision(n => n + 1);
    setError('');
  }
  function change(frequency: number) {
    try {
      setAdjustment(adjustBlock(base, target, frequency, current));
      setError('');
    } catch (e) {
      // The active model and its analyzer reference stay together on failure.
      setInputRevision(n => n + 1);
      setError((e as Error).message);
    }
  }

  // Preserve the selected instance and its settings across insertions,
  // moves, gain edits and clock changes. Never transfer them to a new copy.
  if (previous.targets !== targets || previous.bank !== bank) {
    setPrevious({ bank, targets });
    const keys = bank && previous.bank ? previousBlockKeys(previous.bank, bank) : undefined;
    if (keys) {
      const oldKey = previous.targets[index]?.key;
      const next = targets.findIndex(item => keys.get(item.key) === oldKey);
      setIndex(Math.max(0, next));
    }
    resetAll();
    if (adjustment && (keys || (!bank && !previous.bank && adjustment.base.model.sampleRate !== base.model.sampleRate))) {
      let restored: Adjustment | undefined;
      for (const item of targets) {
        const key = keys ? keys.get(item.key) : item.key;
        const hz = key && adjustment.frequencies.get(key);
        if (!hz) continue;
        try {
          restored = adjustBlock(base, item, hz, restored);
        } catch (e) {
          setError((e as Error).message);
        }
      }
      setAdjustment(restored);
    }
  }
  if (!target) return { compiled, enabled: false, toggle: null, panel: null, picker: null, frequency: undefined, bankTuning };
  const frequency = current?.frequencies.get(target.key) ?? target.reference;
  const stage = compiled.paths[target.path].chain[target.index];
  const model = stage.model;
  const label = target.band ? t('Mittenfrequenz', 'Center frequency') : t('Grenzfrequenz', 'Cutoff frequency');
  const toggle = (
    <label className="live-enable">
      <input type="checkbox" role="switch" aria-label={t('Live-Abstimmung', 'Live tuning')} checked={enabled}
        onChange={e => { resetAll(); setEnabled(e.target.checked); }} />
      <span>{t('Live-Abstimmung', 'Live tuning')}</span>
    </label>
  );
  const blockSelect = bank && (
    <label className="live-block-select">
      {t('Filterblock', 'Filter block')}
      <select className="live-block" aria-label={t('Filterblock', 'Filter block')}
        value={targets.indexOf(target)} onChange={e => select(+e.target.value)}>
        {targets.map((item, i) => {
          const block = bank.branches[item.path]?.blocks[item.index];
          const hz = current?.frequencies.get(item.key);
          return <option key={item.key} value={i}>
            {t('Zweig', 'Branch')} {item.path + 1} · Block {item.index + 1} · {format(hz ?? item.reference)}
            {' · '}{block?.digital?.kind ?? 'WDF'} · {block?.name ?? item.name}{block?.bypassed && ' · Bypass'}{hz !== undefined && ' · Live'}
          </option>;
        })}
      </select>
    </label>
  );
  const picker = bank && <div className="live-tuning live-picker">
    <div className="live-tuning-row">
      {blockSelect}
      <span>{label} · <strong>{format(frequency)}</strong></span>
      <button type="button" className="button secondary" onClick={() => select(targets.indexOf(target))}>
        {t('Abstimmen', 'Tune block')}
      </button>
    </div>
  </div>;
  const panel = enabled && (
    <>
      <TuningBar>
        {blockSelect}
        <span>{label}</span>
        <FrequencySlider key={target.key + ':' + inputRevision} target={target} frequency={frequency}
          label={label} unit={unit} setUnit={setUnit} scale={scale} setScale={setScale} change={change} />
        <button type="button" className="icon-button" title={t('Zurücksetzen', 'Reset') + ' · ' + format(target.reference)}
          aria-label={t('Frequenz zurücksetzen', 'Reset frequency')} onClick={() => {
            change(target.reference);
            setInputRevision(n => n + 1);
          }}><RotateCcw size={15} /></button>
        {bank && targets.length > 1 && <button type="button" className="button secondary live-reset-all"
          disabled={!current} onClick={resetAll}>{t('Alle zurücksetzen', 'Reset all')}</button>}
      </TuningBar>
      <div className="live-tuning-extra">
        <div className="live-tuning-info">
          {t('Temporär · Ausschalten stellt den Entwurf wieder her.', 'Temporary · switch off to restore the design.')}
          {'elements' in model && <> · WDF {format(analogToDigitalFrequency(frequency, model.sampleRate, model.prewarpFrequency))}</>}
          {stage.digital && target.band && <> · {format(stage.digital.cutoff)} – {format(stage.digital.upper)}</>}
        </div>
        {error && <div role="alert">{translate(error)}</div>}
        {'elements' in model && <details open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
          <summary>{t('Bauteilwerte und Adaptor-Koeffizienten live', 'Live component values and adaptor coefficients')}</summary>
          {expanded && <LiveValues model={model} />}
        </details>}
      </div>
    </>
  );
  return { compiled, enabled, toggle, panel, picker, frequency, bankTuning };
}
