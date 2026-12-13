import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Volume2, VolumeX } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Project } from '../lib/types';
import { formatEngineering, type NetworkAnalysis } from '../lib/network';
import { buildWdf, defaultWdfSampleRate, type WdfModel } from '../lib/wdf';
import { Sources, newSource } from './Sources';
import { audioEngine, audioRates, canListen, external, frame, sweep, type Frame, type Source } from './audio';
import { signals, startSession } from './session';
import { db, level } from './analysis';
import { Analyzer } from './Analyzer';
import './Simulator.css';

type Props = {
  project: Project;
  analysis: NetworkAnalysis | null;
  pending: boolean;
  onComposer: () => void;
  active: boolean;
};

export default function Simulator({ project, pending, analysis, onComposer, active }: Props) {
  const { t, translate } = usePreferences();
  const projectRate = project.wdf?.sampleRate ?? defaultWdfSampleRate(project.settings);
  const [override, setOverride] = useState(0);
  const prewarp = project.wdf?.prewarpFrequency ?? 0;
  const rate = override > 2 * prewarp ? override : projectRate;
  const [settings, setSettings] = useState(() => ({ rate, sources: [newSource(rate)] }));
  if (settings.rate !== rate) {
    // Preserve selected streams and local files. Keep tones at their physical
    // frequency where possible, falling back to an in-band tone otherwise.

    setSettings({
      rate,
      sources: settings.sources.map((s) => ({
        ...s,
        frequency: s.frequency < rate / 2 ? s.frequency : sweep(s.kind) ? rate / 2400 : newSource(rate, s.id).frequency,
        end: s.end < rate / 2 ? s.end : rate * 0.4,
      })),
    });
  }
  const result = useMemo(() => {
    try {
      return { model: buildWdf(project, rate, project.wdf?.rootId) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [project.nodes, project.wires, project.settings, project.z2, project.wdf, rate]);
  return (
    <main className="sim" hidden={!active}>
      {pending && (
        <p className="sim-note">
          {t(
            'Der Simulator verwendet die zuletzt erzeugte Schaltung. Übernimm offene Änderungen im Composer.',
            'The simulator uses the last generated circuit. Apply pending changes in Composer.',
          )}
        </p>
      )}
      {result.model ? (
        <Runner
          key={rate}
          model={result.model}
          analysis={analysis}
          active={active}
          cutoff={project.settings.cutoff}
          sources={settings.sources}
          setSources={(sources) => setSettings({ rate, sources })}
          rateControl={
            <select
              aria-label={t('Abtastrate', 'Sample rate')}
              value={rate === projectRate ? 0 : rate}
              onChange={(e) => setOverride(+e.target.value)}
            >
              <option value={0}>Composer · {formatEngineering(projectRate, 'Hz', 6)}</option>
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

function Runner({
  model,
  analysis,
  rateControl,
  active,
  sources,
  setSources,
  cutoff,
}: {
  cutoff: number;
  sources: Source[];
  setSources: (sources: Source[]) => void;
  model: WdfModel;
  analysis: Props['analysis'];
  rateControl: React.ReactNode;
  active: boolean;
}) {
  const { t } = usePreferences();
  const rate = model.sampleRate;
  const audible = canListen(rate);
  const [dry, setDry] = useState(false);
  const [volume, setVolume] = useState(0.2);
  const [muted, setMuted] = useState(true);
  const [status, setStatus] = useState<'stopped' | 'starting' | 'live'>('stopped');
  const [error, setError] = useState('');
  const session = useRef<ReturnType<typeof startSession> | null>(null);
  const receive = useRef<(block: Frame) => void>(() => {});
  const [levels, setLevels] = useState<ReturnType<typeof level>[]>([]);
  const controls = useMemo(() => ({ sources, dry, volume: muted ? 0 : volume }), [sources, dry, muted, volume]);
  const running = status !== 'stopped';
  const enabled = sources.filter((s) => s.enabled);
  const unavailable = !audible && enabled.some((s) => external(s.kind));
  const missing = enabled.some(incomplete);
  const stop = useCallback(() => {
    session.current?.stop();
    session.current = null;
    setStatus('stopped');
    setLevels([]);
  }, []);
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop, model, active]);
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

  function start() {
    setError('');
    setStatus('starting');
    let last = 0;
    const fail = (message: string) => {
      stop();
      setError(message);
    };
    try {
      session.current = startSession(
        model,
        controls,
        (block) => {
          receive.current(block);
          const now = performance.now();
          if (now - last >= 80) {
            last = now;
            setLevels(block.map(level));
          }
        },
        fail,
        () => setStatus('live'),
        t,
      );
    } catch (e) {
      fail(
        t(
          'Die Audioausgabe konnte nicht gestartet werden. Wähle eine andere Abtastrate.',
          'Audio could not start. Try another sample rate.',
        ) +
          ' ' +
          String(e),
      );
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
    if (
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
    setSources(next);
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
      <Sources sources={sources} change={change} rate={rate} />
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
            <div className="sim-monitor">
              <select
                disabled={!audible}
                aria-label={t('Abhören', 'Monitor')}
                value={dry ? 'in' : 'out'}
                onChange={(e) => setDry(e.target.value === 'in')}
              >
                <option value="out">{output} · WDF</option>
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
                `Bei ${formatEngineering(rate, 'Hz')} läuft nur die Simulation. Für Ton, Dateien, Streams und Mikrofon eine Audio-Abtastrate wählen. Der WDF wird dafür neu berechnet.`,
                `Simulation only at ${formatEngineering(rate, 'Hz')}. Choose an audio sample rate for playback, files, streams or microphone. The WDF will be recalculated.`,
              )}
              {(model.prewarpFrequency ?? 0) >= 24000 &&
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
        <Analyzer
          rate={rate}
          transient={enabled.some((s) => s.kind === 'impulse' || s.kind === 'step')}
          sweepReady={enabled.length === 1 && sweep(enabled[0].kind)}
          sourceKey={sources
            .map((s) => (s.enabled ? [s.id, s.kind, s.layer, s.layerOp, s.op].join('.') : '-'))
            .join(',')}
          analysis={analysis}
          prewarp={model.prewarpFrequency}
          preview={preview}
          receive={receive}
          running={running}
        />
        <section className="sim-card sim-info">
          <div className="sim-row">
            <strong>{t('Wellen-Digitalfilter', 'Wave digital filter')} · S₂₁</strong>
            {formatEngineering(rate, 'Hz', 6)}
          </div>
          <p>
            {t('Wurzel', 'Root')} {model.adaptors.find((a) => a.id === model.rootId)?.label} · {model.adaptors.length}{' '}
            {t('Adaptoren', 'adaptors')} · Prewarp{' '}
            {model.prewarpFrequency ? formatEngineering(model.prewarpFrequency, 'Hz') : t('aus', 'off')} · Stereo
          </p>
        </section>
      </div>
    </div>
  );
}
