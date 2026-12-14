import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FrequencyInput } from '../components/FrequencyInput';
import type { Compiled } from '../lib/filter-bank';
import type { FrequencyUnit } from '../lib/frequency-units';
import { formatEngineering } from '../lib/network';
import { frequencyAt, frequencyPosition, type FrequencyScale } from '../lib/plot-scales';
import { usePreferences } from '../lib/preferences';
import type { WdfModel } from '../lib/wdf';
import { analogToDigitalFrequency } from '../lib/wdf-response';
import { tuneFilter, tuningTargets } from './tuning';

type Adjustment = { base: Compiled; frequency: number; compiled: Compiled };

function LiveValues({ model }: { model: WdfModel }) {
  const { t, number, language } = usePreferences();
  const locale = language === 'de' ? 'de-DE' : 'en-US';
  // Keep the same significant digits even when a value exceeds the SI prefix range.
  function display(value: number, unit?: string) {
    const text = unit ? formatEngineering(value, unit, 6, locale) : number(value, 7);
    if (text.length <= 13) return text;
    const compact = value.toExponential(unit ? 5 : 6).replace('.', language === 'de' ? ',' : '.');
    return unit ? compact + ' ' + unit : compact;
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
      <table>
        <thead><tr><th>Adaptor</th><th>γ₁</th><th>γ₂</th><th>γ₃</th></tr></thead>
        <tbody>{model.adaptors.map(a => <tr key={a.id}>
          <th>{a.label}</th>
          {a.ports.map(port => <td key={port.neighborId} title={String(port.coefficient)}>{display(port.coefficient)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  );
}

export function useLiveTuning(base: Compiled, bank: boolean) {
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
  const target = targets[index] ?? targets[0];
  const format = (f: number) => formatEngineering(f, 'Hz', 6, language === 'de' ? 'de-DE' : 'en-US');

  function reset() {
    setAdjustment(undefined);
    setInputRevision(n => n + 1);
    setError('');
  }
  function change(frequency: number) {
    try {
      const compiled = tuneFilter(base, target, frequency);
      setAdjustment({ base, compiled, frequency });
      setError('');
    } catch (e) {
      // The active model and its analyzer reference stay together on failure.
      setInputRevision(n => n + 1);
      setError((e as Error).message);
    }
  }

  // Never apply a stale ladder to an edited circuit. A clock change during
  // automatic source detection can retain the requested physical frequency.
  if (adjustment && adjustment.base !== base) {
    reset();
    if (target && adjustment.base.model.sampleRate !== base.model.sampleRate) change(adjustment.frequency);
  }
  const current = adjustment?.base === base ? adjustment : undefined;
  const compiled = current?.compiled ?? base;
  if (!target) return { compiled, toggle: null, panel: null, frequency: undefined };
  const frequency = current?.frequency ?? target.reference;
  const stage = compiled.paths[target.path].chain[target.index];
  const model = stage.model;
  const label = target.band ? t('Mittenfrequenz', 'Center frequency') : t('Grenzfrequenz', 'Cutoff frequency');
  const slide = (position: number) => {
    const hz = frequencyAt(position, target.min, target.max, scale);
    const rounded = position === 0 || position === 1 ? hz : Number(hz.toPrecision(6));
    change(Math.max(target.min, Math.min(target.max, rounded)));
  };
  const toggle = (
    <label className="live-enable">
      <input type="checkbox" role="switch" aria-label={t('Live-Abstimmung', 'Live tuning')} checked={enabled}
        onChange={e => { reset(); setEnabled(e.target.checked); }} />
      <span>{t('Live-Abstimmung', 'Live tuning')}</span>
    </label>
  );
  const panel = enabled && (
    <div className="live-tuning">
      <div className="live-tuning-row">
        {bank && <select aria-label={t('Filterblock', 'Filter block')} value={targets.indexOf(target)}
          onChange={e => { reset(); setIndex(+e.target.value); }}>
          {targets.map((item, i) => <option key={i} value={i}>
            {t('Zweig', 'Branch')} {item.path + 1} · {item.index + 1} · {item.name}
          </option>)}
        </select>}
        <span>{label}</span>
        <div className="live-slider">
          <input className="live-frequency" aria-label={label} type="range"
            min={0} max={1} step="0.0001" disabled={target.min === target.max}
            value={target.min === target.max ? 0 : frequencyPosition(frequency, target.min, target.max, scale)}
            aria-valuetext={format(frequency)} onChange={e => slide(+e.target.value)} />
          <select aria-label={t('Skala der Live-Abstimmung', 'Live tuning scale')}
            value={scale} onChange={e => setScale(e.target.value as FrequencyScale)}>
            <option value="log">{t('Logarithmisch', 'Logarithmic')}</option>
            <option value="linear">{t('Linear', 'Linear')}</option>
          </select>
        </div>
        <FrequencyInput key={inputRevision} label={label} value={frequency} min={target.min} max={target.max}
          unit={unit} onUnitChange={setUnit} onChange={change} />
        <button type="button" className="icon-button" title={t('Zurücksetzen', 'Reset') + ' · ' + format(target.reference)}
          aria-label={t('Frequenz zurücksetzen', 'Reset frequency')} onClick={reset}><RotateCcw size={15} /></button>
      </div>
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
  );
  return { compiled, toggle, panel, frequency };
}
