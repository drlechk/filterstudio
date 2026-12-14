import { formatEngineering } from '../lib/network';
import { usePreferences } from '../lib/preferences';
import { db, type Pair } from './analysis';
import { comparePair, markerBand, markerName, octaveSpan, type MarkerOperation } from './markers';
import { bin, levelAt, type Plot } from './plot';

type Props = {
  plot: Plot;
  measured?: Pair;
  from: number;
  to: number;
  setPair: (pair: number[]) => void;
  operation: MarkerOperation;
  setOperation: (operation: MarkerOperation) => void;
  zoom: (low: number, high: number) => void;
};

export function MarkerComparison({ plot, measured, from, to, setPair, operation, setOperation, zoom }: Props) {
  const { t, number, language } = usePreferences();
  const { markers, step, horizontal, tap } = plot;
  const scope = plot.view === 'scope';
  const logarithmic = !scope && !plot.linear;
  const first = markerName(from), second = markerName(to);
  const a = bin(plot, markers[from]), b = bin(plot, markers[to]);
  const x = a * step, y = b * step;
  const options: [MarkerOperation, string][] = [
    ['difference', t('Differenz', 'Difference') + ` · ${second} − ${first}`],
    ['distance', t('Abstand', 'Distance') + ` · |${second} − ${first}|`],
    ['ratio', t('Verhältnis', 'Ratio') + ` · ${second} / ${first}`],
    ['mean', t('Mittelwert', 'Mean') + ` · (${first} + ${second}) / 2`],
  ];
  if (!horizontal) options.push(['slope', t('Steigung', 'Slope')]);
  if (!scope) options.push(['band', t('Bandbreite und Güte', 'Bandwidth and Q')]);
  const mode = options.some(([id]) => id === operation) ? operation : 'difference';
  const pick = (reference: boolean) => (
    <select
      aria-label={reference ? t('Bezugspunkt', 'Reference point') : t('Vergleichspunkt', 'Comparison point')}
      value={reference ? from : to}
      onChange={(e) => {
        const index = +e.target.value;
        if (index === (reference ? to : from)) setPair([to, from]);
        else setPair(reference ? [index, to] : [from, index]);
      }}
    >
      {markers.map((_, i) => <option key={i} value={i}>{markerName(i)}</option>)}
    </select>
  );

  const value = (n: number | undefined, unit = '') =>
    n === undefined || !Number.isFinite(n) ? '—' : number(n, 5) + (unit ? ' ' + unit : '');
  const axis = (n: number | undefined, unit: string) =>
    n === undefined || !Number.isFinite(n) ? '—' : formatEngineering(n, unit, 6, language === 'de' ? 'de-DE' : 'en-US');
  const octaves = octaveSpan(x, y);
  function level(u: number, v: number) {
    if (mode === 'band') return '—';
    if (mode === 'ratio') return value(comparePair(u, v, mode), '×');
    if (mode === 'slope') {
      if (scope) return x === y ? '—' : value((v - u) / (y - x), 'FS/s');
      if (!octaves || !(u > 0 && v > 0)) return '—';
      const perOctave = db(v / u) / octaves;
      return value(perOctave, t('dB/Okt.', 'dB/oct')) + ' · ' + value(perOctave * Math.log2(10), t('dB/Dek.', 'dB/dec'));
    }
    if (!logarithmic) return value(comparePair(u, v, mode), 'FS');
    return value(comparePair(db(u), db(v), mode), mode === 'mean' ? 'dBFS' : 'dB');
  }
  function result() {
    if (horizontal) return <span>{level(levelAt(plot.levels, markers[from]), levelAt(plot.levels, markers[to]))}</span>;
    if (mode === 'band') {
      const { width, center, quality } = markerBand(x, y);
      return <>
        <span>{t('Bandbreite', 'Bandwidth')} {axis(width, 'Hz')}</span>
        <span>{t('Geom. Mitte', 'Geometric center')} {axis(center, 'Hz')}</span>
        <span>Q {value(quality)}</span>
      </>;
    }
    const distance = mode === 'difference' || mode === 'distance';
    return <>
      {mode === 'ratio' ? (
        <span>{scope ? t('Zeit', 'Time') : t('Frequenz', 'Frequency')} {value(comparePair(x, y, mode), '×')}
          {!scope && octaves !== undefined && ' · ' + value(octaves, t('Okt.', 'oct'))}
        </span>
      ) : mode !== 'slope' && (
        <span>{distance ? (scope ? 'Δt' : 'Δf') : (scope ? 't' : 'f')} {axis(comparePair(x, y, mode), scope ? 's' : 'Hz')}</span>
      )}
      {scope && distance && a !== b && <span>1/|Δt| · {axis(1 / Math.abs(y - x), 'Hz')}</span>}
      {[t('Eingang', 'Input'), t('Ausgang', 'Output')].map((label, i) =>
        (tap === 'both' || tap === (i ? 'out' : 'in')) && (
          <span key={i}>{label} {measured ? level(measured[i][a], measured[i][b]) : '—'}</span>
        ),
      )}
    </>;
  }
  return (
    <>
      <div className="sim-pair">
        {pick(true)} → {pick(false)}
        <select
          aria-label={t('Marker-Verknüpfung', 'Marker operation')}
          value={mode}
          onChange={(e) => setOperation(e.target.value as MarkerOperation)}
        >
          {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      {!scope && a !== b && (
        <button className="button secondary" onClick={() => zoom(Math.min(x, y), Math.max(x, y))}>
          Zoom {first}/{second}
        </button>
      )}
      <div className="sim-pair-results">{result()}</div>
    </>
  );
}
