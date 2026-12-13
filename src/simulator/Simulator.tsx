import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Volume2, VolumeX } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Project } from '../lib/types';
import { formatEngineering } from '../lib/network';
import { blockRate, blockEdge, compileFilter, branchesFor, type Compiled } from '../lib/filter-bank';
import { fileInfo, radioInfo, type MediaInfo } from './media-info';
import { Sources, newSource, type LayerNames } from './Sources';
import { audioEngine, audioRates, canListen, external, frame, sweep, type Source } from './audio';
import { signals, startSession, requestMicrophone } from './session';
import { db, level } from './analysis';
import { AnalyzerFeed } from './feed';
import { Analyzer } from './Analyzer';
import './Simulator.css';

type Props = {
  project: Project;
  bank: boolean;
  setBank: (value: boolean) => void;
  pending: boolean;
  onComposer: () => void;
  active: boolean;
};

export default function Simulator({ project, pending, bank, setBank, onComposer, active }: Props) {
  const { t, translate } = usePreferences();
  const projectRate = bank ? project.bank!.sampleRate : blockRate(project);
  const target = bank ? t('Filterbank', 'Filter bank') : (project.digital?.kind ?? 'WDF');
  const [feed] = useState(() => new AnalyzerFeed());
  useEffect(() => {
    const poll = window.setInterval(() => feed.prune(), 2000);
    return () => {
      clearInterval(poll);
      feed.prune(true);
    };
  }, [feed]);
  const [override, setOverride] = useState(0);
  const prewarp = Math.max(...branchesFor(project, bank).flatMap((b) => b.blocks.map(blockEdge)));
  const auto = override === -1 && prewarp < 96000;
  const rate = auto
    ? audioRates.find((r) => r >= 48000 && r > 2 * prewarp)!
    : override > 2 * prewarp
      ? override
      : projectRate;
  const [settings, setSettings] = useState(() => ({ rate, sources: [newSource(rate)] }));
  const [layerNames, setLayerNames] = useState<LayerNames>({});
  if (settings.rate !== rate) {
    // Preserve selected streams and local files. Keep tones at their physical
    // frequency where possible, falling back to an in-band tone otherwise.

    setSettings({
      rate,
      sources: fitSources(settings.sources, rate),
    });
  }
  const result = useMemo(() => {
    try {
      return { compiled: compileFilter(project, bank, rate) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [
    project.nodes,
    project.wires,
    project.settings,
    project.z2,
    project.wdf,
    project.digital,
    project.bank,
    bank,
    rate,
  ]);
  return (
    <main className="sim" hidden={!active}>
      {project.bank && (
        <div className="sim-target">
          <label>
            {t('Simulation von', 'Simulate')}{' '}
            <select value={bank ? 'bank' : 'filter'} onChange={(e) => setBank(e.target.value === 'bank')}>
              <option value="filter">Composer · {project.digital?.kind ?? 'WDF'}</option>
              <option value="bank">
                {t('Filterbank', 'Filter bank')} · {project.bank.branches.length} Σ
              </option>
            </select>
          </label>
        </div>
      )}
      {pending && !bank && !project.digital && (
        <p className="sim-note">
          {t(
            'Der Simulator verwendet die zuletzt erzeugte Schaltung. Übernimm offene Änderungen im Composer.',
            'The simulator uses the last generated circuit. Apply pending changes in Composer.',
          )}
        </p>
      )}
      {result.compiled ? (
        <Runner
          key={String(bank) + ':' + rate + ':' + auto}
          base={result.compiled}
          bank={bank}
          auto={auto}
          target={target}
          feed={feed}
          project={project}
          active={active}
          cutoff={bank ? 0 : (project.digital?.cutoff ?? project.settings.cutoff)}
          sources={settings.sources}
          layerNames={layerNames}
          renameLayer={(id, name) => setLayerNames({ ...layerNames, [id]: name })}
          setSources={(sources) => {
            setSettings({ rate, sources });
            // A newly added layer may reuse a deleted layer's numeric ID.
            if (sources.length <= settings.sources.length && Object.keys(layerNames).length) {
              const ids = new Set(sources.map((s) => s.layer));
              if (Object.keys(layerNames).some((id) => !ids.has(+id))) {
                setLayerNames(Object.fromEntries(Object.entries(layerNames).filter(([id]) => ids.has(+id))));
              }
            }
          }}
          rateControl={
            <select
              aria-label={t('Abtastrate', 'Sample rate')}
              value={auto ? -1 : rate === projectRate ? 0 : rate}
              onChange={(e) => setOverride(+e.target.value)}
            >
              <option value={0}>
                {bank ? target : 'Composer'} · {formatEngineering(projectRate, 'Hz', 6)}
              </option>
              <option value={-1} disabled={prewarp >= 96000}>
                Audio · {t('Auto (Eingang)', 'Auto (input)')}
              </option>
              {audioRates
                .filter((r) => r !== projectRate)
                .map((r) => (
                  <option key={r} value={r} disabled={r <= 2 * prewarp}>
                    Audio · {formatEngineering(r, 'Hz', 6)}
                  </option>
                ))}
            </select>
          }
        />
      ) : (
        <div className="sim-note" role="alert">
          {translate(result.error!)}{' '}
          <button className="button secondary" onClick={onComposer}>
            Composer
          </button>
        </div>
      )}
    </main>
  );
}

const incomplete = (s: Source) =>
  (s.kind === 'file' && !s.file) || (s.kind === 'stream' && !/^https?:\/\//i.test(s.url));

function fitSources(sources: Source[], rate: number) {
  return sources.map((s) => ({
    ...s,
    frequency: s.frequency < rate / 2 ? s.frequency : sweep(s.kind) ? rate / 2400 : newSource(rate, s.id).frequency,
    end: s.end < rate / 2 ? s.end : rate * 0.4,
  }));
}

function clockInput(sources: Source[]) {
  return sources.find((s) => s.enabled && s.kind === 'mic') ?? sources.find((s) => s.enabled && external(s.kind));
}

function Runner({
  feed,
  project,
  base,
  auto,
  bank,
  target,
  rateControl,
  active,
  sources,
  setSources,
  layerNames,
  renameLayer,
  cutoff,
}: {
  feed: AnalyzerFeed;
  project: Project;
  cutoff: number;
  sources: Source[];
  setSources: (sources: Source[]) => void;
  layerNames: LayerNames;
  renameLayer: (id: number, name: string) => void;
  base: Compiled;
  auto: boolean;
  bank: boolean;
  target: string;
  rateControl: React.ReactNode;
  active: boolean;
}) {
  const { t } = usePreferences();
  const [detected, setDetected] = useState<{
    compiled: Compiled;
    label: string;
    radio?: { id: number; info: MediaInfo };
  }>();
  const { model, transfer: analysis } = detected?.compiled ?? base;
  const preparing = useRef<AbortController | null>(null);
  const rate = model.sampleRate;
  const audible = canListen(rate);
  const [dry, setDry] = useState(false);
  const [volume, setVolume] = useState(0.2);
  const [muted, setMuted] = useState(true);
  const [status, setStatus] = useState<'stopped' | 'starting' | 'live'>('stopped');
  const [error, setError] = useState('');
  const session = useRef<ReturnType<typeof startSession> | null>(null);

  const [levels, setLevels] = useState<ReturnType<typeof level>[]>([]);
  const controls = useMemo(() => ({ sources, dry, volume: muted ? 0 : volume }), [sources, dry, muted, volume]);
  const running = status !== 'stopped';
  const enabled = sources.filter((s) => s.enabled);
  const unavailable = !audible && enabled.some((s) => external(s.kind));
  const missing = enabled.some(incomplete);
  const stop = useCallback(() => {
    preparing.current?.abort();
    preparing.current = null;
    session.current?.stop();
    session.current = null;
    setStatus('stopped');
    setLevels([]);
  }, []);
  useEffect(() => {
    setDetected(undefined);
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop, base, active]);
  useEffect(() => {
    session.current?.update(controls);
  }, [controls]);

  const preview = useMemo(() => {
    if (!active || running || !sources.some((s) => s.enabled) || sources.some((s) => s.enabled && external(s.kind)))
      return;
    const block = frame(8192);
    const engine = audioEngine({ model, signals: signals(sources) });
    try {
      engine.render(block, 0, block[0].length, []);
      return block;
    } catch {
      return;
    }
  }, [active, running, model, sources]);
  const previewLevels = useMemo(() => preview?.map(level), [preview]);

  const snapshot = useMemo(() => {
    const selected = sources.filter((s) => s.enabled);
    return {
      name: project.name + ' · ' + target,
      rate,
      analysis,
      preview,
      running,
      transient: selected.some((s) => s.kind === 'impulse' || s.kind === 'step'),
      sweepReady: selected.length === 1 && sweep(selected[0].kind),
      sourceKey: selected.map((s) => [s.id, s.kind, s.layer, s.layerOp, s.op].join('.')).join(','),
    };
  }, [project.name, target, rate, analysis, model, preview, running, sources]);
  useLayoutEffect(() => {
    feed.publish(snapshot);
  }, [feed, snapshot]);
  useLayoutEffect(() => () => feed.publish(null), [feed]);

  async function start() {
    setError('');
    setStatus('starting');
    let last = 0;
    const fail = (message: string) => {
      stop();
      setError(message);
    };
    const controller = new AbortController();
    preparing.current = controller;
    let prepared: { id: number; stream: MediaStream } | undefined;
    const source = clockInput(sources);
    try {
      let compiled = base,
        adjusted = sources;
      if (auto) {
        let inputRate: number | undefined;
        let radio: { id: number; info: MediaInfo } | undefined;
        if (source?.kind === 'mic') {
          const stream = await requestMicrophone();
          prepared = { id: source.id, stream };
          inputRate = stream.getAudioTracks()[0]?.getSettings().sampleRate;
        } else if (source?.kind === 'file') inputRate = (await fileInfo(source.file!)).rate;
        else if (source?.kind === 'stream') {
          const info = await radioInfo(source.url, controller.signal).catch(() => undefined);
          if (info) radio = { id: source.id, info };
          inputRate = info?.rate;
        }
        if (controller.signal.aborted) return;
        const label = source ? 'S' + source.id + ' · ' : '';
        let note = label;
        if (!inputRate) {
          const probe = new AudioContext();
          inputRate = probe.sampleRate;
          void probe.close();
          note += 'Browser · ';
        }
        try {
          if (!canListen(inputRate)) throw Error();
          compiled = compileFilter(project, bank, inputRate);
        } catch {
          note += formatEngineering(inputRate, 'Hz', 6) + t(' nicht nutzbar → ', ' unavailable → ');
        }
        setDetected({ compiled, label: note, radio });
        adjusted = fitSources(sources, compiled.model.sampleRate);
        setSources(adjusted);
      }
      session.current = startSession(
        compiled.model,
        { ...controls, sources: adjusted },
        (block) => {
          feed.emit(block);
          const now = performance.now();
          if (now - last >= 80) {
            last = now;
            setLevels(block.map(level));
          }
        },
        fail,
        () => setStatus('live'),
        t,
        prepared,
      );
      prepared = undefined;
    } catch (e) {
      if (controller.signal.aborted) return;
      fail(
        source?.kind === 'mic' && !prepared
          ? t(
              'Kein Mikrofonzugriff. Prüfe Gerät und Berechtigung.',
              'Microphone unavailable. Check device and permission.',
            )
          : t(
              'Die Audioausgabe konnte nicht gestartet werden. Wähle eine andere Abtastrate.',
              'Audio could not start. Try another sample rate.',
            ) +
              ' ' +
              String(e),
      );
    } finally {
      prepared?.stream.getTracks().forEach((track) => track.stop());
      if (preparing.current === controller) preparing.current = null;
    }
  }
  function change(next: Source[]) {
    // External inputs have dedicated worklet ports, fixed at session creation.
    const rewire = next.some((s, i) => {
      const old = sources[i];
      return (
        (external(s.kind) && (s.id !== old?.id || s.kind !== old.kind || s.url !== old.url || s.file !== old.file)) ||
        (old && external(old.kind) && old.kind !== s.kind)
      );
    });
    const clockChanged = auto && (rewire || clockInput(next)?.id !== clockInput(sources)?.id);
    if (clockChanged) setDetected(undefined);
    if (
      preparing.current ||
      clockChanged ||
      rewire ||
      (sources.length !== next.length && sources.some((s) => external(s.kind))) ||
      !next.some((s) => s.enabled) ||
      next.some((s) => s.enabled && (incomplete(s) || (!audible && external(s.kind))))
    )
      stop();
    if (
      next.some(
        (s) =>
          s.kind === 'mic' && s.enabled && !sources.some((old) => old.id === s.id && old.kind === 'mic' && old.enabled),
      )
    )
      setMuted(true);
    setError('');
    setSources(clockChanged ? fitSources(next, base.model.sampleRate) : next);
  }
  const input = t('Eingang', 'Input'),
    output = t('Ausgang', 'Output');
  const meters = previewLevels ?? levels;
  const state = running
    ? status === 'live'
      ? 'Live'
      : t('Startet …', 'Starting …')
    : preview
      ? t('Vorschau', 'Preview')
      : t('Gestoppt', 'Stopped');
  return (
    <div className="studio-layout">
      <Sources
        radio={detected?.radio}
        live={status === 'live'}
        sources={sources}
        change={change}
        rate={rate}
        layerNames={layerNames}
        renameLayer={renameLayer}
      />
      <div className="sim-main">
        <section className="sim-card">
          <div className="sim-transport">
            <button
              className="button primary"
              disabled={!running && (!enabled.length || missing || unavailable)}
              onClick={running ? stop : start}
            >
              {running ? (
                <>
                  <Square size={13} fill="currentColor" />
                  {t('Stopp', 'Stop')}
                </>
              ) : (
                <>
                  <Play size={14} fill="currentColor" /> Start
                </>
              )}
            </button>
            <strong className={running ? 'sim-live' : ''}>{state}</strong>
            {rateControl}
            {auto && (
              <span>
                {detected?.label ?? t('Beim Start · ', 'On start · ')}
                {formatEngineering(rate, 'Hz', 6)}
              </span>
            )}
            <div className="sim-monitor">
              <select
                disabled={!audible}
                aria-label={t('Abhören', 'Monitor')}
                value={dry ? 'in' : 'out'}
                onChange={(e) => setDry(e.target.value === 'in')}
              >
                <option value="out">
                  {output} · {target}
                </option>
                <option value="in">
                  {input} · {t('Direkt', 'Dry')}
                </option>
              </select>
              <button
                disabled={!audible}
                className="icon-button"
                aria-label={muted ? t('Ton einschalten', 'Unmute') : t('Stummschalten', 'Mute')}
                onClick={() => setMuted(!muted)}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                disabled={!audible}
                aria-label={t('Lautstärke', 'Volume')}
                type="range"
                min="0"
                max="100"
                value={volume * 100}
                onChange={(e) => {
                  setVolume(+e.target.value / 100);
                  setMuted(false);
                }}
              />
              <output>{muted ? t('Stumm', 'Muted') : Math.round(volume * 100) + ' %'}</output>
            </div>
          </div>
          {!audible && (
            <p className="sim-note">
              {t(
                `Bei ${formatEngineering(rate, 'Hz')} läuft nur die Simulation. Für Ton, Dateien, Streams und Mikrofon eine Audio-Abtastrate wählen. Der Filter wird dafür neu berechnet.`,
                `Simulation only at ${formatEngineering(rate, 'Hz')}. Choose an audio sample rate for playback, files, streams or microphone. The filter will be recalculated.`,
              )}
              {('prewarpFrequency' in model ? (model.prewarpFrequency ?? 0) : 0) >= 24000 &&
                t(
                  ' Die Vorverzerrung muss unter der halben Abtastrate liegen.',
                  ' The prewarp frequency must be below half the sample rate.',
                )}
            </p>
          )}
          {audible && cutoff >= rate / 2 && (
            <p className="sim-note">
              {t(
                `Die Bezugsfrequenz liegt außerhalb des Audiobands bis ${formatEngineering(rate / 2, 'Hz')}. Für einen hörbaren Filtereffekt im Composer eine niedrigere Frequenz wählen.`,
                `The reference frequency is outside the audio range up to ${formatEngineering(rate / 2, 'Hz')}. Select a lower frequency in Composer for an audible filter effect.`,
              )}
            </p>
          )}
          {error && (
            <p className="sim-note" role="alert">
              {error}
            </p>
          )}
          {missing && (
            <p className="sim-note">{t('Bitte Datei oder Stream-URL wählen.', 'Select a file or stream URL.')}</p>
          )}
          <div className="sim-levels">
            {[input, output].map((name, side) => (
              <div key={side}>
                <div className="sim-row">
                  <strong>{name}</strong>
                  <small>RMS · dBFS</small>
                </div>
                {['L', 'R'].map((ch, index) => {
                  const m = meters[side * 2 + index];
                  const value = m ? db(m.rms) : -Infinity;
                  return (
                    <div className="sim-meter" key={ch}>
                      {ch}
                      <span>
                        <i style={{ width: Math.min(100, Math.max(0, 100 + (value * 100) / 60)) + '%' }} />
                      </span>
                      <output className={m?.peak >= 1 ? 'sim-clip' : ''}>
                        {m?.peak >= 1 ? 'CLIP' : !m ? '—' : !m.rms ? '−∞' : value.toFixed(1)}
                      </output>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
        <Analyzer {...snapshot} feed={feed} />
        <section className="sim-card sim-info">
          <div className="sim-row">
            <strong>{target} · S₂₁</strong>
            {formatEngineering(rate, 'Hz', 6)}
          </div>
          <p>
            {'adaptors' in model ? (
              <>
                {t('Wurzel', 'Root')} {model.adaptors.find((a) => a.id === model.rootId)?.label} ·{' '}
                {model.adaptors.length} {t('Adaptoren', 'adaptors')} · Prewarp{' '}
                {model.prewarpFrequency ? formatEngineering(model.prewarpFrequency, 'Hz') : t('aus', 'off')}
              </>
            ) : (
              model.branches
                .map((b) => b.blocks.map((m) => ('elements' in m ? 'WDF' : 'taps' in m ? 'FIR' : 'IIR')).join(' → '))
                .join(' | ')
            )}{' '}
            · Stereo
          </p>
        </section>
      </div>
    </div>
  );
}
