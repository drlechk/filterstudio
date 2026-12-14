import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Copy, Download, Pause, Play, Plus, Rows2, Ruler, Trash2, X } from 'lucide-react';
import { formatEngineering, magnitude } from '../lib/network';
import { addMarker, markerColor, markerName, moveNearest, zoomMarkers } from './markers';
import { frequencyUnits } from '../lib/frequency-units';
import { usePreferences } from '../lib/preferences';
import { downloadFile } from '../lib/project';
import { DetachCanvasButton } from '../components/DetachCanvasButton';
import type { AnalyzerFeed, Snapshot, ViewSettings, Layout } from './feed';
import { RangeZoom } from '../components/RangeZoom';
import { frequencyPosition, type FrequencySpan } from '../lib/plot-scales';
import { PositiveInput } from '../components/PositiveInput';
import { clockRate } from './audio';
import {
  collector,
  db,
  defaultFft,
  hold,
  parameters,
  sweepCollector,
  windows,
  type FftConfig,
  type Pair,
  type WindowName,
} from './analysis';
import {
  analyzerBand,
  levelDomains,
  levelAt,
  bin,
  bounds,
  draw,
  frequency,
  gradient,
  reduceBins,
  type History,
  type Plot,
  type Tap,
  type View,
} from './plot';

type Props = Snapshot & { feed: AnalyzerFeed; initial?: ViewSettings; visible?: boolean };

const gain = (v: number, linear: boolean) => (linear ? v.toPrecision(4) : v > 0 ? db(v).toFixed(2) : '−∞');
const strongest = (values: Float32Array, min: number, max: number) => {
  let index = min;
  for (let j = min + 1; j <= max; j++) if (Number.isFinite(values[j]) && !(values[index] >= values[j])) index = j;
  return index;
};

export function Analyzer({
  visible = true,
  analysis,
  rate,
  preview,
  running,
  feed,
  name,
  initial,
  sweepReady,
  sourceKey,
  transient,
}: Props) {
  const { t, theme } = usePreferences();
  const [view, setView] = useState<View>(initial?.view ?? 'line');
  const [tap, setTap] = useState<Tap>(initial?.tap ?? 'both');
  const [channel, setChannel] = useState(initial?.channel ?? 0);
  const [config, setConfig] = useState(initial?.config ?? defaultFft);
  const [zoom, setZoom] = useState(initial?.zoom ?? 1);
  const [log, setLog] = useState(initial?.log ?? false);
  const [linear, setLinear] = useState(initial?.linear ?? false);
  const [levelWindows, setLevelWindows] = useState(initial?.levelWindows ?? {
    ...levelDomains, db: { min: -120, max: 0 },
  });
  const [auto, setAuto] = useState(initial?.auto ?? true);
  const [scale, setScale] = useState(initial?.scale ?? 1);
  const [autoTime, setAutoTime] = useState(initial?.autoTime ?? false);
  const [duration, setDuration] = useState(initial?.duration ?? 512);
  const [requestedMin, setMin] = useState(initial?.min ?? 0);
  const [requestedMax, setMax] = useState(initial?.max ?? rate / 2);
  const [reference, setReference] = useState(initial?.reference ?? true);
  const [amplitude, setAmplitude] = useState(initial?.amplitude ?? false);
  const [reset, setReset] = useState(0);
  const [[from, to], setPair] = useState(initial?.pair ?? [0, 1]);
  const [markers, setMarkers] = useState<number[]>(initial?.markers ?? []);
  const [paused, setPaused] = useState(false);
  const [recording, setRecording] = useState(false);
  const [held, setHeld] = useState(false);
  const [data, setData] = useState<Pair>();
  const [legendData, setLegendData] = useState<Pair>();
  const peaks = useRef<Pair | undefined>(undefined);
  const history = useRef<History>([]);
  const charts = useRef<HTMLDivElement>(null);
  const [layouts, setLayouts] = useState<Partial<Record<View, Layout>>>(initial?.layouts ?? { waterfall: 'columns' });
  const layout = tap === 'both' ? (layouts[view] ?? 'overlay') : 'overlay';
  const panes: Tap[] = layout === 'overlay' ? [tap] : ['in', 'out'];
  const choices = [
    { id: 'overlay', label: t('Zusammen', 'Overlay'), Icon: Copy },
    { id: 'columns', label: t('Links / rechts', 'Side by side'), Icon: Columns2 },
    { id: 'rows', label: t('Oben / unten', 'Stacked'), Icon: Rows2 },
  ] as const;
  const scope = view === 'scope',
    waterfall = view === 'waterfall',
    off = view === 'off';
  const sweep = view === 'sweep';
  const horizontal = scope && amplitude;
  // Zoom uses a longer full-rate observation, preserving the original Nyquist
  // band without aliasing. Limit total transform size, including zero padding.
  const factor = Math.min(zoom, 131072 / (config.size * config.padding));
  const transform = useMemo(() => ({ ...config, size: config.size * factor }), [config, factor]);
  const step = scope ? 1 / rate : sweep ? rate / 1024 : rate / (transform.size * config.padding);
  const frequencyDomain = { min: log ? step : 0, max: rate / 2 };
  const { min: low, max } = analyzerBand(requestedMin, requestedMax, rate, step, log);
  const mode = scope ? 'scope' : linear ? 'linear' : 'db';
  const levelWindow = levelWindows[mode];
  const levelFormat = (value: number) => String(+value.toPrecision(4));
  const labels = [t('Eingang', 'Input'), t('Ausgang', 'Output')];
  const shown = (i: number) => tap === 'both' || (i === 0 ? tap === 'in' : tap === 'out');
  const unit = scope || linear ? 'FS' : 'dBFS';
  const modes: [View, string][] = [
    ['line', t('Spektrum', 'Spectrum')],
    ['bars', t('Balken', 'Bars')],
    ['waterfall', t('Spektrogramm', 'Spectrogram')],
    ['scope', t('Wellenform', 'Waveform')],
    ['sweep', t('Sweep-Pegel', 'Sweep levels')],
    ['off', t('Aus', 'Off')],
  ];
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (initial) document.title = name + ' · ' + modes.find(([id]) => id === view)?.[1] + ' · Filterstudio';
  }, [initial, name, view, t]);
  const previousRate = useRef(rate);
  useLayoutEffect(() => {
    if (requestedMax > rate / 2 || requestedMin >= rate / 2) {
      setMin(0);
      setMax(rate / 2);
    } else if (requestedMax === previousRate.current / 2) setMax(rate / 2);
    previousRate.current = rate;
  }, [rate, requestedMin, requestedMax]);
  function detach(destination: 'window' | 'tab') {
    setBlocked(
      !feed.open(destination, {
        view,
        tap,
        channel,
        config,
        zoom,
        log,
        linear,
        levelWindows,
        auto,
        scale,
        autoTime,
        duration,
        min: requestedMin,
        max: requestedMax,
        reference,
        amplitude,
        pair: [from, to],
        markers,
        layouts,
      }),
    );
  }
  function fft(patch: Partial<FftConfig>) {
    const next = { ...config, ...patch };
    next.padding = Math.min(next.padding, 65536 / next.size);
    setConfig(next);
  }
  const fftParameter = parameters[config.window];
  const trackPeriod = scope && autoTime && sweepReady;
  const samples = trackPeriod && data ? data[0].length : duration;
  const verticalScale = useMemo(() => {
    if (!scope) return 1;
    if (!auto || !data) return scale;
    let peak = 0;
    for (let i = 0; i < 2; i++) if (shown(i)) for (const x of data[i]) peak = Math.max(peak, Math.abs(x));
    return peak ? peak * 1.1 : 1;
  }, [scope, auto, data, scale, tap]);
  const levels = { min: levelWindow.min * verticalScale, max: levelWindow.max * verticalScale };
  const plot: Plot = {
    horizontal, view, tap, min: low, max: scope ? (samples - 1) / rate : max,
    log, linear, levels, rate, step, markers,
  };
  function changeBand(next: FrequencySpan | null) {
    const span = next ?? frequencyDomain;
    const axis = log ? 'log' : 'linear';
    const start = frequencyPosition(span.min, low, max, axis);
    const end = frequencyPosition(span.max, low, max, axis);
    if (markers.length) setMarkers(zoomMarkers(markers, start, end));
    setMin(span.min === frequencyDomain.min ? 0 : span.min);
    setMax(span.max);
  }
  function changeFrequencyScale() {
    const span = analyzerBand(requestedMin, requestedMax, rate, step, !log);
    setMarkers(markers.map(x => {
      const hz = Math.max(span.min, Math.min(span.max, frequency(plot, x)));
      return frequencyPosition(hz, span.min, span.max, log ? 'linear' : 'log');
    }));
    setLog(!log);
  }
  function changeLevels(next: FrequencySpan | null) {
    const span = next ?? levelDomains[mode];
    if (horizontal && markers.length) {
      const start = frequencyPosition(span.min, levelWindow.min, levelWindow.max, 'linear');
      const end = frequencyPosition(span.max, levelWindow.min, levelWindow.max, 'linear');
      setMarkers(zoomMarkers(markers, start, end));
    }
    setLevelWindows({ ...levelWindows, [mode]: span });
  }
  const curve = useMemo(() => {
    if (!reference || scope || waterfall || off) return;

    return Float32Array.from({ length: 1025 }, (_, i) =>
      magnitude(analysis(Math.min(rate / 2, frequency(plot, i / 1024)))),
    );
  }, [analysis, rate, reference, scope, waterfall, off, low, max, log]);
  const options = useRef({ paused, recording, plot });
  useLayoutEffect(() => {
    options.current = { paused, recording, plot };
  });
  function clearHold() {
    peaks.current = undefined;
    setHeld(false);
    setRecording(false);
    setReset((n) => n + 1);
  }
  useLayoutEffect(() => {
    peaks.current = undefined;
    setHeld(false);
    setRecording(false);
  }, [transform, channel, scope, sweep, duration, off, analysis, sourceKey]);
  useLayoutEffect(() => {
    history.current = [];
    setData(undefined);
    setLegendData(undefined);
    setPaused(false);
    if (!running) setRecording(false);
    if (off || (sweep && !sweepReady)) return;
    let last = -Infinity,
      lastReading = -Infinity;
    const emit = (rows: Pair, end: number) => {
      const o = options.current;
      if (running && o.paused) return;
      if (running && o.recording && !scope) peaks.current = hold(peaks.current, rows);
      if (running && end - last < clockRate(rate) / (waterfall ? 20 : 30)) return;
      last = end;
      // Keep the traces fluid and give readers time to read each pair of peaks.
      if (!scope && (!running || end - lastReading >= clockRate(rate) / 4)) {
        lastReading = end;
        setLegendData(rows);
      }
      if (waterfall) {
        const values: Pair = [reduceBins(o.plot, rows[0], 512), reduceBins(o.plot, rows[1], 512)];
        history.current.push({ values, bins: rows, end });
        if (history.current.length > 100) history.current.shift();
      }
      if (trackPeriod) {
        const input = rows[0];
        let crossings = 0;
        for (let k = 1; k < input.length; k++) {
          if (input[k - 1] <= 0 && input[k] > 0 && ++crossings === 4) {
            setData([input.subarray(0, k + 1), rows[1].subarray(0, k + 1)]);
            return;
          }
        }
      }
      setData(rows);
    };
    const capture = sweep
      ? sweepCollector(config.size, channel, emit)
      : collector(scope ? { ...config, size: trackPeriod ? 4096 : duration } : transform, channel, scope, emit);

    if (preview) {
      if (scope && transient) setData([preview[channel].slice(0, duration), preview[channel + 2].slice(0, duration)]);
      else if (scope && duration * 2 > preview[0].length) setData([preview[channel], preview[channel + 2]]);
      else capture(preview);
    }
    return feed.listen(capture);
  }, [
    feed,
    running,
    preview,
    config,
    transform,
    trackPeriod,
    channel,
    scope,
    duration,
    waterfall,
    off,
    sweep,
    sweepReady,
    reset,
    sourceKey,
    rate,
    transient,
  ]);
  // Reproject retained FFT bins when zooming, including frozen frames. Zoom
  // must not restart sample collection, release pause or discard peak hold.
  useLayoutEffect(() => {
    if (!waterfall) return;
    for (const row of history.current) {
      row.values = [reduceBins(plot, row.bins[0], 512), reduceBins(plot, row.bins[1], 512)];
    }
  }, [waterfall, low, max, log]);
  useLayoutEffect(() => {
    if (!visible) return;
    charts.current?.querySelectorAll('canvas').forEach((canvas, i) => {
      draw(canvas, { ...plot, tap: panes[i] }, data, scope ? undefined : peaks.current, history.current, curve);
    });
  });
  const [, resize] = useState(0);
  useEffect(() => {
    if (!charts.current) return;
    const observer = new ResizeObserver(() => resize((n) => n + 1));
    charts.current.querySelectorAll('canvas').forEach((canvas) => observer.observe(canvas));
    return () => observer.disconnect();
  }, [off, theme, layout]);

  const measured = held && !scope ? peaks.current : data;
  const readings = useMemo(() => {
    const rows = held ? peaks.current : paused ? data : legendData;
    if (scope || !rows) return [];
    return rows.map((values) => {
      const k = strongest(values, Math.ceil(low / step), Math.floor(max / step));
      return values[k] > 0 && k * step <= max ? { frequency: k * step, amplitude: values[k] } : null;
    });
  }, [scope, held, paused, paused ? data : legendData, low, max, step, reset]);
  // Use one frequency unit for the entire selected span, even across 1 kHz.
  const frequencyUnit = frequencyUnits.filter((u) => u.scale <= max).at(-1) ?? frequencyUnits[0];
  const decimals = Math.max(0, Math.min(6, Math.ceil(Math.log10(frequencyUnit.scale / step)) + 2));
  function csv() {
    if (!measured) return;
    const rows = Array.from(measured[0], (v, i) =>
      Number.isFinite(v) ? [i * step, v, measured[1][i]].join(',') : '',
    ).filter(Boolean);
    downloadFile(
      'filterstudio-' + (scope ? 'waveform' : sweep ? 'sweep' : 'spectrum') + '.csv',
      [`${scope ? 'time_s' : 'frequency_Hz'},input_FS,output_FS`, ...rows].join('\n'),
      'text/csv',
    );
  }
  const readout = (i: number, k: number) =>
    measured && Number.isFinite(measured[i][k]) ? gain(measured[i][k], linear || scope) : '—';
  const delta = (a: number, b: number) =>
    !Number.isFinite(b - a)
      ? '—'
      : scope || linear
        ? (b - a).toPrecision(4) + ' FS'
        : a > 0 && b > 0
          ? db(b / a).toFixed(2) + ' dB'
          : '—';
  const a = bin(plot, markers[from]),
    b = bin(plot, markers[to]);
  const pickMarker = (first: boolean) => (
    <select
      aria-label={first ? t('Bezugspunkt', 'Reference point') : t('Vergleichspunkt', 'Comparison point')}
      value={first ? from : to}
      onChange={(e) => {
        const index = +e.target.value;
        if (index === (first ? to : from)) setPair([to, from]);
        else setPair(first ? [index, to] : [from, index]);
      }}
    >
      {markers.map((_, i) => (
        <option key={i} value={i}>
          {markerName(i)}
        </option>
      ))}
    </select>
  );
  return (
    <section className="sim-card sim-analysis">
      <div className="sim-tabs">
        {modes.map(([id, name]) => (
          <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>
            {name}
          </button>
        ))}
        {!initial && <DetachCanvasButton onOpen={detach} plots />}
      </div>
      {blocked && (
        <p className="sim-note" role="alert">
          {t('Bitte Pop-ups für Filterstudio erlauben.', 'Allow pop-ups for Filterstudio.')}
        </p>
      )}
      {!off && (
        <>
          <div className="sim-tools">
            <select aria-label={t('Abgriff', 'Tap')} value={tap} onChange={(e) => setTap(e.target.value as Tap)}>
              <option value="both">{labels.join(' + ')}</option>
              <option value="in">{labels[0]}</option>
              <option value="out">{labels[1]}</option>
            </select>
            {tap === 'both' && (
              <div className="sim-operator" role="group" aria-label={t('Anordnung', 'Layout')}>
                {choices.map(
                  ({ id, label, Icon }) =>
                    !(waterfall && id === 'overlay') && (
                      <button
                        key={id}
                        title={label}
                        aria-label={label}
                        aria-pressed={layout === id}
                        onClick={() => setLayouts({ ...layouts, [view]: id })}
                      >
                        <Icon size={15} />
                      </button>
                    ),
                )}
              </div>
            )}
            <select aria-label={t('Kanal', 'Channel')} value={channel} onChange={(e) => setChannel(+e.target.value)}>
              <option value={0}>{t('Links', 'Left')}</option>
              <option value={1}>{t('Rechts', 'Right')}</option>
            </select>
            {!scope && (
              <>
                <button aria-pressed={log} onClick={changeFrequencyScale}>
                  Log Hz
                </button>
                <button aria-pressed={linear} onClick={() => setLinear(!linear)}>
                  {linear ? 'FS' : 'dBFS'}
                </button>
                {!waterfall && (
                  <button aria-pressed={reference} className="sim-reference" onClick={() => setReference(!reference)}>
                    Filter |S₂₁|
                  </button>
                )}
              </>
            )}
            <button
              aria-pressed={!!markers.length}
              onClick={() => {
                setPair([0, 1]);
                setMarkers(markers.length ? [] : [0.25, 0.75]);
              }}
            >
              <Ruler size={14} /> A/B
            </button>
            <button
              aria-label={t('Anzeige einfrieren', 'Freeze display')}
              title={t('Anzeige einfrieren', 'Freeze display')}
              disabled={!running}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button disabled={!measured} onClick={csv}>
              <Download size={14} />
              CSV
            </button>
          </div>
          {sweep && (
            <p className="sim-note">
              {sweepReady
                ? t(
                    '√2 × RMS über vollständige Eingangsperioden. Für tiefe Frequenzen die Samplezahl erhöhen.',
                    '√2 × RMS over full input cycles. Increase the sample count for low frequencies.',
                  )
                : t(
                    'Genau einen linearen oder logarithmischen Sweep einschalten.',
                    'Enable exactly one linear or logarithmic sweep.',
                  )}
            </p>
          )}
          <div className="sim-chart-area">
            <RangeZoom vertical label={t('Pegelbereich', 'Level range')} domain={levelDomains[mode]} view={levelWindow}
              minSpan={mode === 'db' ? 1 : .001} format={v => levelFormat(v * verticalScale)} onChange={changeLevels} />
            <div className={`sim-plots sim-${layout}`} ref={charts}>
              {panes.map((pane, i) => (
                <div className="sim-plot" key={pane}>
                  {panes.length > 1 && <strong>{labels[i]}</strong>}
                  <canvas
                    role="img"
                    aria-label={
                      modes.find(([id]) => id === view)?.[1] +
                      ' · ' +
                      (pane === 'both' ? labels.join(' + ') : labels[pane === 'in' ? 0 : 1])
                    }
                    onPointerDown={(e) => {
                      const { left, width, top, height } = bounds(e.currentTarget);
                      const x = Math.max(
                        0,
                        Math.min(
                          1,
                          horizontal
                            ? 1 - (e.nativeEvent.offsetY - top) / height
                            : (e.nativeEvent.offsetX - left) / width,
                        ),
                      );
                      setMarkers(moveNearest(markers, x));
                    }}
                  />
                  {!data && !peaks.current && (!sweep || sweepReady) && (
                    <span>
                      {running
                        ? t('Sammle Samples …', 'Collecting samples …')
                        : t('Zum Messen starten', 'Start to measure')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
          {!scope && <RangeZoom label={t('Frequenzbereich', 'Frequency range')} domain={frequencyDomain}
            view={{ min: low, max }} scale={log ? 'log' : 'linear'} minSpan={step}
            format={hz => formatEngineering(hz, 'Hz', 7)} onChange={changeBand} />}
          <div className="sim-legend">
            {labels.map((label, i) => {
              if (!shown(i)) return null;
              const reading = readings[i];
              return (
                <div key={i} className={i ? 'sim-reading sim-out' : 'sim-reading'}>
                  <b>{label}</b>
                  {!scope && (
                    <>
                      <output>{reading ? (reading.frequency / frequencyUnit.scale).toFixed(decimals) : '—'}</output>
                      <span>{frequencyUnit.symbol}</span>
                      <output>{reading ? gain(reading.amplitude, linear) : '—'}</output>
                      <span>{unit}</span>
                    </>
                  )}
                </div>
              );
            })}
            {curve && <span className="sim-curve">|S₂₁| · {linear ? '×' : 'dB'}</span>}
            {waterfall && (
              <span className="sim-scale">
                {levelFormat(levels.min)}
                <i style={{ background: gradient }} />
                {levelFormat(levels.max)} {unit}
              </span>
            )}
          </div>
          {!!markers.length && (
            <div className="sim-markers">
              {markers.map((x, i) => {
                const k = bin(plot, x);
                return (
                  <div className="sim-marker" key={i}>
                    <label style={{ color: 'var(--' + markerColor(i) + ')' }}>
                      {markerName(i)}
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="any"
                        value={x}
                        onChange={(e) => setMarkers(markers.map((v, j) => (i === j ? +e.target.value : v)))}
                      />
                    </label>
                    {markers.length > 2 && (
                      <button
                        className="sim-remove"
                        aria-label={t('Messpunkt entfernen', 'Remove marker') + ' ' + markerName(i)}
                        onClick={() => {
                          setMarkers(markers.filter((_, j) => i !== j));
                          setPair(i === from || i === to ? [0, 1] : [from > i ? from - 1 : from, to > i ? to - 1 : to]);
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                    {horizontal ? (
                      <strong>{levelAt(levels, x).toPrecision(4)} FS</strong>
                    ) : (
                      <>
                        <strong>{formatEngineering(k * step, scope ? 's' : 'Hz', 6)}</strong>
                        {labels.map(
                          (l, j) =>
                            shown(j) && (
                              <span key={j}>
                                {l} {readout(j, k)} {unit}
                              </span>
                            ),
                        )}
                        {measured && tap === 'both' && <span>Out − In {delta(measured[0][k], measured[1][k])}</span>}
                      </>
                    )}
                  </div>
                );
              })}
              <div>
                <button className="button secondary" onClick={() => setMarkers(addMarker(markers))}>
                  <Plus size={14} />
                  {t('Messpunkt', 'Marker')}
                </button>
                <strong className="sim-pair">
                  {pickMarker(false)} − {pickMarker(true)}
                </strong>
                {horizontal ? (
                  ((markers[to] - markers[from]) * (levels.max - levels.min)).toPrecision(4) + ' FS'
                ) : (
                  <>
                    {formatEngineering((b - a) * step, scope ? 's' : 'Hz', 6)}
                    {!scope && a !== b && (
                      <button
                        className="button secondary"
                        onClick={() => {
                          changeBand(analyzerBand(Math.min(a, b) * step, Math.max(a, b) * step, rate, step, log));
                        }}
                      >
                        Zoom {markerName(from)}/{markerName(to)}
                      </button>
                    )}
                    {scope && b !== a && <span>1/Δt · {formatEngineering(1 / Math.abs((b - a) * step), 'Hz')}</span>}
                    {measured &&
                      labels.map(
                        (l, j) =>
                          shown(j) && (
                            <span key={j}>
                              {l} {delta(measured[j][a], measured[j][b])}
                            </span>
                          ),
                      )}
                  </>
                )}
              </div>
            </div>
          )}
          {scope ? (
            <div className="sim-tools">
              <label>
                {t('Zeitfenster', 'Time span')}
                <select disabled={trackPeriod} value={duration} onChange={(e) => setDuration(+e.target.value)}>
                  {[64, 128, 256, 512, 1024, 2048, 4096, 8192].map((n) => (
                    <option key={n} value={n}>
                      {formatEngineering((n - 1) / rate, 's')} · {n}
                    </option>
                  ))}
                </select>
              </label>
              {!!markers.length && (
                <button aria-pressed={amplitude} onClick={() => setAmplitude(!amplitude)}>
                  {t('Amplitude messen', 'Measure amplitude')}
                </button>
              )}
              {sweepReady && (
                <button aria-pressed={autoTime} onClick={() => setAutoTime(!autoTime)}>
                  Auto T
                </button>
              )}
              <button aria-pressed={auto} onClick={() => setAuto(!auto)}>
                Auto Y
              </button>
              {!auto && (
                <label>
                  ± {scale} FS
                  <input
                    type="range"
                    min="-3"
                    max="0.3"
                    step=".01"
                    value={Math.log10(scale)}
                    onChange={(e) => setScale(+(10 ** +e.target.value).toPrecision(3))}
                  />
                </label>
              )}
            </div>
          ) : (
            <>
              <div className="sim-tools sim-fft">
                <label>
                  {sweep ? 'Samples' : 'FFT'}
                  <select value={config.size} onChange={(e) => fft({ size: +e.target.value })}>
                    {[512, 1024, 2048, 4096, 8192, 16384, 32768, 65536].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                {!sweep && (
                  <>
                    <label>
                      {t('Fenster', 'Window')}
                      <select
                        value={config.window}
                        onChange={(e) => fft({ window: e.target.value as WindowName, parameter: undefined })}
                      >
                        {windows.map((w) => (
                          <option key={w}>{w}</option>
                        ))}
                      </select>
                    </label>
                    <span>Δf {formatEngineering(step, 'Hz', 5)}</span>
                  </>
                )}
                <button aria-pressed={recording} disabled={!running} onClick={() => setRecording(!recording)}>
                  ● Peak Hold
                </button>
                <button disabled={!peaks.current} aria-pressed={held} onClick={() => setHeld(!held)}>
                  {t('Maxima messen', 'Measure peaks')}
                </button>
                <button
                  disabled={!sweep && !peaks.current && !recording}
                  aria-label={t('Maxima löschen', 'Clear peaks')}
                  onClick={clearHold}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <details>
                <summary>
                  {sweep
                    ? t('Frequenzbereich', 'Frequency range')
                    : t('Frequenzbereich und FFT-Einstellungen', 'Frequency range and FFT settings')}
                </summary>
                <div className="sim-tools">
                  <label>
                    Min
                    <PositiveInput label="Min" value={low} min={frequencyDomain.min} max={max - step} unit="Hz" onChange={min => changeBand({ min, max })} />
                  </label>
                  <label>
                    Max
                    <PositiveInput
                      label="Max"
                      value={max}
                      min={low + step}
                      max={rate / 2}
                      unit="Hz"
                      onChange={max => changeBand({ min: low, max })}
                    />
                  </label>
                  <button
                    onClick={() => changeBand(null)}
                  >
                    {t('Vollband', 'Full band')}
                  </button>
                  {!linear && (
                    <select
                      aria-label={t('Untergrenze', 'Floor')}
                      value={levelWindow.min}
                      onChange={(e) => changeLevels({ min: +e.target.value, max: levelWindow.max > +e.target.value ? levelWindow.max : 0 })}
                    >
                      {[...new Set([-60, -90, -120, -150, -180, levelWindow.min])].map((f) => (
                        <option key={f} value={f}>
                          {levelFormat(f)} dBFS
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {!sweep && (
                  <div className="sim-tools">
                    <label>
                      FFT Zoom
                      <select value={factor} onChange={(e) => setZoom(+e.target.value)}>
                        {[1, 2, 4, 8, 16]
                          .filter((n) => n * config.size * config.padding <= 131072)
                          .map((n) => (
                            <option key={n} value={n}>
                              {n}×
                            </option>
                          ))}
                      </select>
                    </label>
                    <span>
                      {transform.size} Samples · {formatEngineering(transform.size / rate, 's')}
                    </span>
                    <label>
                      Zero Padding
                      <select value={config.padding} onChange={(e) => fft({ padding: +e.target.value })}>
                        {[1, 2, 4, 8]
                          .filter((n) => n * config.size <= 65536)
                          .map((n) => (
                            <option key={n} value={n}>
                              {n}×
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      {t('Überlappung', 'Overlap')}
                      <select value={config.overlap} onChange={(e) => fft({ overlap: +e.target.value })}>
                        {[0, 25, 50, 75, 87.5].map((n) => (
                          <option key={n} value={n}>
                            {n} %
                          </option>
                        ))}
                      </select>
                    </label>
                    <button aria-pressed={config.removeDC} onClick={() => fft({ removeDC: !config.removeDC })}>
                      {t('DC entfernen', 'Remove DC')}
                    </button>
                    {fftParameter && (
                      <label>
                        {fftParameter[0]}
                        <PositiveInput
                          label={fftParameter[0]}
                          value={config.parameter ?? fftParameter[1]}
                          min={fftParameter[2]}
                          max={fftParameter[3]}
                          unit=""
                          onChange={(parameter) => fft({ parameter })}
                        />
                      </label>
                    )}
                  </div>
                )}
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
}
