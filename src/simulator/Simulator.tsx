import { createPortal } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Play, Power, Square, Volume2, VolumeX } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Graph } from '../lib/playground';
import { compilePlayground, graphError } from '../lib/playground-analysis';
import type { Project } from '../lib/types';
import { formatEngineering } from '../lib/network';
import { blockRate, blockEdge, compileFilter, branchesFor, type CompiledBlock, type Compiled } from '../lib/filter-bank';
import { fileInfo, radioInfo, type MediaInfo } from './media-info';
import { Sources, newSource, OversamplingControl, useSourceNames, type LayerNames } from './Sources';
import { QuickSources } from './QuickSources';
import { FileSeek } from './FileSeek';
import { audioEngine, audioRates, canListen, constantValue, external, frame, sweep, tonal, type Source } from './audio';
import type { Factor } from './oversampling';
import { clockInput, incomplete, sourceTransition, signals, startSession, requestMicrophone } from './session';
import { db, level } from './analysis';
import { AnalyzerFeed } from './feed';
import { Analyzer } from './Analyzer';
import { blockKey, type BankTuning } from './tuning';
import { useLiveTuning } from './LiveTuning';
import { BankBlockSwitch } from '../components/BankBlockSwitch';
import { playbackFilter } from './processor';
import './Simulator.css';

export type SimulationTarget = 'filter' | 'bank' | 'playground';

type Props = {
  commit: (next: Project) => void;
  project: Project;
  graph: Graph;
  requestedTarget: SimulationTarget;
  setTarget: (target: SimulationTarget) => void;
  pending: boolean;
  filterLabel: string;
  onComposer: () => void;
  onSimulator: () => void;
  active: boolean;
  visible: boolean;
  transport: HTMLDivElement | null;
  tuningSlot: HTMLDivElement | null;
  targetSlot: HTMLSpanElement | null;
  onBankTuning: (tuning?: BankTuning) => void;
  onTunedBlock: (block?: CompiledBlock) => void;
  onPlaying: (target: SimulationTarget | null) => void;
};

// The live audio clock belongs to the session. A draft can change the next
// project's clock or temporarily disconnect the circuit while audio continues.
type Playback = { filterLabel: string; targetId: SimulationTarget; auto: boolean; projectRate: number; factor: Factor; compiled: Compiled };

export default function Simulator({
  commit,
  project,
  pending,
  filterLabel,
  graph,
  requestedTarget,
  setTarget,
  onComposer,
  onSimulator,
  active,
  visible,
  transport,
  tuningSlot,
  targetSlot,
  onPlaying,
  onTunedBlock,
  onBankTuning,
}: Props) {
  const { t, translate } = usePreferences();
  const [playback, setPlayback] = useState<Playback>();
  // A populated bank can be inspected without redirecting the running
  // session. An empty bank always selects its direct input-to-output path.
  const keepPlaying = playback && project.bank && !visible && requestedTarget !== 'playground' &&
    (requestedTarget === 'bank' || playback.targetId === 'bank');
  const targetId = keepPlaying ? playback.targetId : requestedTarget;
  const bank = targetId === 'bank';
  const playground = targetId === 'playground';
  const composerRate = blockRate(project);
  const nextRate = playground ? graph.rate : bank
    ? project.bank?.sampleRate ?? (canListen(composerRate) ? composerRate : 48000)
    : composerRate;
  const projectRate = playback?.projectRate ?? nextRate;
  useLayoutEffect(() => onPlaying(playback?.targetId ?? null), [playback?.targetId, onPlaying]);
  const target = playground ? 'Digital Playground' : bank ? t('Filterbank', 'Filter bank') : (project.digital?.kind ?? 'WDF');
  const [visited, setVisited] = useState(visible);
  useEffect(() => {
    if (visible && active) setVisited(true);
  }, [visible, active]);
  const [feed] = useState(() => new AnalyzerFeed());
  useEffect(() => {
    const poll = window.setInterval(() => feed.prune(), 2000);
    return () => {
      clearInterval(poll);
      feed.prune(true);
    };
  }, [feed]);
  const [override, setOverride] = useState(0);
  const [factor, setFactor] = useState<Factor>(1);
  const prewarp = playground ? 0 : Math.max(0, ...branchesFor(project, bank).flatMap((b) => b.blocks.map(blockEdge)));
  // Keep the source and output clock fixed while changing the filter clock.
  const minimumRate = 2 * prewarp / factor;
  const fallbackRate = audioRates.find((r) => r >= 48000 && r > minimumRate);
  const auto = playback?.auto ?? (override === -1 && fallbackRate !== undefined);
  const rate = playback ? playback.compiled.model.sampleRate / playback.factor
    : auto ? fallbackRate! : override > minimumRate ? override : projectRate;
  const filterRate = rate * factor;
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
  // Keep the bank available for block selection even when the Composer
  // is currently playing. All targets share the internal filter clock.
  const bankResult = useMemo(() => {
    try {
      return { compiled: compileFilter(project, true, filterRate) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [project.bank, filterRate]);
  const composerResult = useMemo(() => {
    try {
      return { compiled: compileFilter(project, false, filterRate) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [project.nodes, project.wires, project.settings, project.z2, project.wdf, project.digital, filterRate]);
  // Positions are editor metadata. Dragging a node must not reset its audio state.
  const signalKey = useMemo(() => JSON.stringify([
    graph.blocks.map(({ id, type, factor }) => [id, type, factor]), graph.links,
  ]), [graph]);
  const needsGraph = playground || visible;
  const graphResult = useMemo(() => {
    if (!needsGraph) return {};
    try {
      return { compiled: compilePlayground(graph, filterRate) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [needsGraph, signalKey, filterRate]);
  const playgroundResult = useMemo(() => graphResult.error
    ? { error: graphError(graphResult.error, t) } : graphResult, [graphResult, t]);
  const result = playground ? playgroundResult : bank ? bankResult : composerResult;
  const [switchError, setSwitchError] = useState('');
  useEffect(() => setSwitchError(''), [bankResult, composerResult, playgroundResult, targetId]);
  const switchTarget = useCallback((next: SimulationTarget) => {
    const candidate = next === 'playground' ? playgroundResult : next === 'bank' ? bankResult : composerResult;
    if (playback && !candidate.compiled) {
      setSwitchError(candidate.error ?? '');
      return;
    }
    setSwitchError('');
    if (playback && candidate.compiled) {
      setPlayback({ ...playback, factor, targetId: next, filterLabel, compiled: candidate.compiled });
    }
    setTarget(next);
  }, [playback, bankResult, composerResult, playgroundResult, filterLabel, factor, setTarget]);
  const previous = playback?.targetId === targetId ? playback : undefined;
  const compiled = result.compiled ?? previous?.compiled;
  useLayoutEffect(() => {
    if (playback && result.compiled && result.compiled !== playback.compiled)
      setPlayback({ ...playback, factor, targetId, filterLabel, compiled: result.compiled });
  }, [playback, targetId, result.compiled, filterLabel, factor]);
  const notice =
    previous && result.error
      ? t('Letzter gültiger Filter läuft. ', 'Last valid filter is running. ') + translate(result.error)
      : playback && !override && nextRate !== projectRate
        ? t('Neue Abtastrate ab dem nächsten Start.', 'New sample rate applies on next start.')
        : '';
  const targetControl = (
    <select
      title={t('Simulation von', 'Simulate')}
      aria-label={t('Simulation von', 'Simulate')}
      value={targetId}
      onChange={e => switchTarget(e.target.value as SimulationTarget)}
    >
      <option value="filter">Composer · {project.digital?.kind ?? 'WDF'}</option>
      <option value="playground">Digital Playground</option>
      <option value="bank">
        {t('Filterbank', 'Filter bank')} · {project.bank ? project.bank.branches.length + ' Σ' : 'Bypass'}
      </option>
    </select>
  );
  const rateControl = (
    <select
      title={t('Abtastrate', 'Sample rate')}
      aria-label={t('Abtastrate', 'Sample rate')}
      value={auto ? -1 : rate === projectRate ? 0 : rate}
      onChange={(e) => {
        setPlayback(undefined);
        setOverride(+e.target.value);
      }}
    >
      <option value={0}>
        {formatEngineering(projectRate, 'Hz', 6)}
      </option>
      <option value={-1} disabled={!fallbackRate}>
        {t('Auto (Eingang)', 'Auto (input)')}
      </option>
      {audioRates
        .filter((r) => r !== projectRate)
        .map((r) => (
          <option key={r} value={r} disabled={r <= minimumRate}>
            {formatEngineering(r, 'Hz', 6)}
          </option>
        ))}
    </select>
  );
  const oversamplingControl = (
    <OversamplingControl factor={factor} change={setFactor} rate={rate} filterRate={compiled?.model.sampleRate} paused={bank && !project.bank} />
  );
  return (
    <main className="sim" hidden={!visible || !active}>
      {pending && !bank && !playground && !project.digital && (
        <p className="sim-note">
          {t(
            'Der Simulator verwendet die zuletzt erzeugte Schaltung. Übernimm offene Änderungen im Composer.',
            'The simulator uses the last generated circuit. Apply pending changes in Composer.',
          )}
        </p>
      )}
      {switchError && <p className="sim-note" role="alert">{translate(switchError)}</p>}
      {notice && (
        <p className="sim-note" role="status">
          {notice}
        </p>
      )}
      {compiled ? (
        <Runner
          commit={commit}
          key={override}
          targetSlot={targetSlot}
          editingBank={!visible && requestedTarget === 'bank'}
          graph={graph}
          targetId={targetId}
          bankBase={bankResult.compiled}
          composerBase={playground ? compiled : composerResult.compiled}
          switchTarget={switchTarget}
          base={compiled}
          filterLabel={result.compiled ? filterLabel : playback!.filterLabel}
          onBankTuning={onBankTuning}
          onTunedBlock={onTunedBlock}
          visited={visited}
          visible={visible}
          projectRate={projectRate}
          setPlayback={setPlayback}
          notice={switchError ? translate(switchError) : notice}
          transport={transport}
          tuningSlot={tuningSlot}
          onSimulator={onSimulator}
          auto={auto}
          target={target}
          feed={feed}
          project={project}
          active={active}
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
          targetControl={targetControl}
          rateControl={rateControl}
          factor={result.compiled ? factor : playback!.factor}
          oversamplingControl={oversamplingControl}
        />
      ) : (
        <>
          {active &&
            transport &&
            createPortal(
              <>
                <div className="composer-playback" role="group" aria-label={t('Wiedergabe', 'Playback')}>
                  <div className="playback-row">
                    {visible && <div className="sim-transport">{targetControl}{rateControl}</div>}
                    <div className="composer-controls">
                      <QuickSources sources={settings.sources} rate={rate} layerNames={layerNames}
                        change={sources => setSettings({ rate, sources })} onSimulator={visible ? undefined : onSimulator} />
                      <button className="button primary" disabled>
                        <Play size={14} /> Start
                      </button>
                    </div>
                  </div>
                  <FileSeek sources={settings.sources} />
                </div>
                {!visible && <small role="status">{translate(result.error!)}</small>}
              </>,
              transport,
            )}
          <div className="sim-note" role="alert">
            {oversamplingControl}
            {translate(result.error!)}{' '}
            <button className="button secondary" onClick={onComposer}>
              Composer
            </button>
          </div>
        </>
      )}
    </main>
  );
}

function fitSources(sources: Source[], rate: number) {
  return sources.map((s) => ({
    ...s,
    frequency: s.frequency < rate / 2 ? s.frequency : sweep(s.kind) ? rate / 2400 : newSource(rate, s.id).frequency,
    end: s.end < rate / 2 ? s.end : rate * 0.4,
  }));
}

function Runner({
  composerBase,
  bankBase,
  editingBank,
  switchTarget,
  onTunedBlock,
  onBankTuning,
  setPlayback,
  projectRate,
  visible,
  transport,
  tuningSlot,
  targetSlot,
  onSimulator,
  notice,
  visited,
  feed,
  commit,
  project,
  base,
  filterLabel,
  auto,
  graph,
  targetId,
  target,
  targetControl,
  rateControl,
  factor,
  oversamplingControl,
  active,
  sources,
  setSources,
  layerNames,
  renameLayer,
}: {
  composerBase?: Compiled;
  bankBase?: Compiled;
  editingBank: boolean;
  switchTarget: Props['setTarget'];
  targetSlot: Props['targetSlot'];
  onBankTuning: Props['onBankTuning'];
  onTunedBlock: Props['onTunedBlock'];
  setPlayback: (playback?: Playback) => void;
  projectRate: number;
  visible: boolean;
  visited: boolean;
  transport: Props['transport'];
  tuningSlot: Props['tuningSlot'];
  onSimulator: Props['onSimulator'];
  notice: string;
  feed: AnalyzerFeed;
  commit: Props['commit'];
  project: Project;
  sources: Source[];
  setSources: (sources: Source[]) => void;
  layerNames: LayerNames;
  renameLayer: (id: number, name: string) => void;
  base: Compiled;
  filterLabel: string;
  auto: boolean;
  graph: Graph;
  targetId: SimulationTarget;
  target: string;
  targetControl: React.ReactNode;
  rateControl: React.ReactNode;
  factor: Factor;
  oversamplingControl: React.ReactNode;
  active: boolean;
}) {
  const { t } = usePreferences();
  const [detected, setDetected] = useState<{
    label: string;
    fallback: boolean;
    radio?: { id: number; info: MediaInfo };
  }>();
  const bank = targetId === 'bank';
  const playground = targetId === 'playground';
  const solo = useLiveTuning(composerBase ?? base);
  const group = useLiveTuning(bankBase ?? base, bankBase ? project.bank : undefined);
  const tuning = bank ? group : solo;
  // Source probing may finish after a block edit or a target switch.
  const latest = useRef({ project, graph, targetId, base, filterLabel, factor, compiled: tuning.compiled });
  useLayoutEffect(() => {
    latest.current = { project, graph, targetId, base, filterLabel, factor, compiled: tuning.compiled };
  }, [project, graph, targetId, base, filterLabel, factor, tuning.compiled]);
  const bankAdjustments = tuning.bankTuning?.adjustment;
  // A block click explicitly selects the populated bank without restarting the source.
  useLayoutEffect(() => {
    const controls = group.bankTuning;
    if (!active || !editingBank || !controls) return;
    onBankTuning({
      ...controls,
      selected: bank ? controls.selected : undefined,
      select: index => {
        if (!bank) switchTarget('bank');
        controls.select(index);
      },
    });
    return () => onBankTuning(undefined);
  }, [active, editingBank, bank, group.bankTuning, onBankTuning, switchTarget]);
  const { model, transfer: analysis } = tuning.compiled;
  // Share the actual auditioned block without committing temporary settings.
  const tuned = active && targetId === 'filter' && tuning.enabled ? tuning.compiled.paths[0]?.chain[0] : undefined;
  useLayoutEffect(() => {
    if (!tuned) return;
    onTunedBlock(tuned);
    return () => onTunedBlock(undefined);
  }, [tuned, onTunedBlock]);
  const preparing = useRef<AbortController | null>(null);
  const rate = model.sampleRate / factor;
  const audible = canListen(rate);
  const emptyBank = 'emptyBank' in model;
  const [manualBypass, setBypass] = useState(false);
  const bypass = manualBypass || emptyBank;
  const [dry, setDry] = useState(false);
  const [volume, setVolume] = useState(0.2);
  const [muted, setMuted] = useState(true);
  const [status, setStatus] = useState<'stopped' | 'starting' | 'waiting' | 'live'>('stopped');
  const [error, setError] = useState('');
  const session = useRef<ReturnType<typeof startSession> | null>(null);

  const [levels, setLevels] = useState<ReturnType<typeof level>[]>([]);
  const controls = useMemo(() => ({ sources, dry, volume: muted ? 0 : volume }), [sources, dry, muted, volume]);
  const running = status !== 'stopped';
  const enabled = sources.filter((s) => s.enabled);
  const unavailable = !audible && enabled.some((s) => external(s.kind));
  const missing = enabled.some(incomplete);
  const disconnect = useCallback(() => {
    preparing.current?.abort();
    preparing.current = null;
    session.current?.stop();
    session.current = null;
    setDetected(undefined);
    setLevels([]);
  }, []);
  const stop = useCallback(() => {
    disconnect();
    setBypass(false);
    setStatus('stopped');
    setPlayback(undefined);
  }, [disconnect, setPlayback]);
  useEffect(() => {
    if (!active) return;
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop, active]);
  useEffect(() => {
    const next = playbackFilter(model, factor, bypass);
    session.current?.replaceFilter(next.model, next.factor);
  }, [model, factor, bypass, status]);
  useEffect(() => {
    session.current?.update(controls);
  }, [controls]);

  const preview = useMemo(() => {
    if (
      !active ||
      (!visited && !visible) ||
      running ||
      !sources.some((s) => s.enabled) ||
      sources.some((s) => s.enabled && external(s.kind))
    )
      return;
    const block = frame(8192);
    const engine = audioEngine({ model, factor, signals: signals(sources) });
    try {
      engine.render(block, 0, block[0].length, []);
      return block;
    } catch {
      return;
    }
  }, [active, visited, visible, running, model, factor, sources]);
  const previewLevels = useMemo(() => preview?.map(level), [preview]);

  const sourceNames = useSourceNames();
  const snapshot = useMemo(() => {
    const selected = sources.filter((s) => s.enabled);
    const hz = (f: number) => formatEngineering(f, 'Hz', 6);
    const sourceLabel = selected.map(s => {
      if (s.kind === 'constant') return sourceNames.constant + ' · ' + constantValue(s);
      const tone = sweep(s.kind) ? ` · ${hz(s.frequency)} → ${hz(s.end)} · ${s.seconds} s`
        : tonal(s.kind) ? ' · ' + hz(s.frequency) : '';
      return sourceNames[s.kind] + tone + ' · ' + +(s.level * 100).toPrecision(4) + '%';
    }).join(' / ');
    const stage = tuning.compiled.paths[0]?.chain[0];
    const d = stage?.digital;
    const filter = playground ? target : bank ? tuning.compiled.paths.map(({ chain, gain, bypassed }, path) =>
      gain + ' × [' + chain.map((b, index) => {
        const frequency = bankAdjustments?.frequencies.get(blockKey(path, index));
        const name = b.digital ? b.digital.kind + ' ' + (b.digital.manual ? t('Manuell', 'Manual') : b.digital.response) : b.block.name;
        if (bypassed[index]) return name + ' (Bypass)';
        if (frequency !== undefined) return name + ' · Live ' + hz(frequency);
        return b.digital && !b.digital.manual ? name + ' ' + hz(b.digital.cutoff) : name;
      }).join(' → ') + ']',
    ).join(' + ') : d
      ? d.manual ? filterLabel + ' · ' + t('Stufen', 'Stages') + ' ' + d.manual.length
      : [filterLabel, d.kind === 'FIR' ? d.taps + ' taps · ' + d.window : 'n = ' + d.order,
          hz(d.cutoff) + (d.response.startsWith('band') ? ' – ' + hz(d.upper) : '')].join(' · ')
      : [filterLabel, hz(stage.block.settings.cutoff), stage.block.settings.impedance + ' Ω'].join(' · ');
    return {
      filterLabel: bypass ? 'Bypass' : filter + (!bank && tuning.compiled !== base && tuning.frequency ? ' · ' + t('Live-Abstimmung', 'Live tuning') + ' ' + hz(tuning.frequency) : ''),
      sourceLabel,
      responseLabel: playground ? '|H(z)|' : '|S₂₁|',
      name: project.name + ' · ' + target,
      rate,
      analysis: bypass ? () => ({ re: 1, im: 0 }) : analysis,
      preview,
      running,
      hasConstant: selected.some(s => s.kind === 'constant'),
      transient: selected.some((s) => s.kind === 'impulse' || s.kind === 'step'),
      sweepReady: selected.length === 1 && sweep(selected[0].kind),
      sourceKey: selected.map((s) => [s.id, s.kind, s.layer, s.layerOp, s.op].join('.')).join(','),
    };
  }, [project.name, target, rate, analysis, bypass, preview, running, sources, bank, playground, bankAdjustments, filterLabel, tuning.compiled, base, tuning.frequency, t]);
  useLayoutEffect(() => {
    feed.publish(snapshot);
  }, [feed, snapshot]);
  useLayoutEffect(() => () => feed.publish(null), [feed]);

  async function start(initial = controls) {
    setError('');
    setStatus('starting');
    setPlayback({ filterLabel, targetId, auto, projectRate, factor, compiled: base });
    let last = 0;
    const fail = (message: string) => {
      stop();
      setError(message);
    };
    const controller = new AbortController();
    preparing.current = controller;
    let prepared: { id: number; stream: MediaStream } | undefined;
    const source = clockInput(initial.sources);
    try {
      let multiple = factor,
        compiled = tuning.compiled,
        adjusted = initial.sources;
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
        const current = latest.current;
        compiled = current.compiled;
        multiple = current.factor;
        const label = source ? 'S' + source.id + ' · ' : '';
        let note = label;
        if (!inputRate) {
          const probe = new AudioContext();
          inputRate = probe.sampleRate;
          void probe.close();
          note += 'Browser · ';
        }
        let fallback = false;
        try {
          if (!canListen(inputRate)) throw Error();
          if (inputRate !== rate) compiled = current.targetId === 'playground'
            ? compilePlayground(current.graph, inputRate * multiple)
            : compileFilter(current.project, current.targetId === 'bank', inputRate * multiple);
        } catch {
          fallback = true;
          note += formatEngineering(inputRate, 'Hz', 6) + t(' nicht nutzbar → ', ' unavailable → ');
        }
        setDetected({ label: note, fallback, radio });
        const detectedRate = compiled.model.sampleRate / multiple;
        setPlayback({ filterLabel: current.filterLabel, targetId: current.targetId, auto, projectRate, factor: multiple,
          compiled: detectedRate === rate ? current.base : compiled });
        adjusted = fitSources(initial.sources, detectedRate);
        setSources(adjusted);
      }
      const initialFilter = playbackFilter(compiled.model, multiple, bypass);
      session.current = startSession(
        initialFilter.model,
        initialFilter.factor,
        { ...initial, sources: adjusted },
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
    const newMic = next.some(
      (s) => s.kind === 'mic' && s.enabled &&
        !sources.some((old) => old.id === s.id && old.kind === 'mic' && old.enabled),
    );
    if (newMic) setMuted(true);
    setError('');
    setSources(next);
    if (!running) return;

    const action = sourceTransition(sources, next, { audible, auto, pending: !!preparing.current || status === 'waiting' });
    if (action === 'stop') stop();
    if (action === 'wait') {
      disconnect();
      setStatus('waiting');
    }
    if (action === 'restart') {
      disconnect();
      void start({ sources: next, dry, volume: newMic ? 0 : controls.volume });
    }
    // For an in-place switch the controls effect updates the existing session.
  }
  const input = t('Eingang', 'Input'),
    output = t('Ausgang', 'Output');
  const rateText = formatEngineering(rate, 'Hz', 6);
  const filterRateText = emptyBank ? rateText : formatEngineering(model.sampleRate, 'Hz', 6) + (factor > 1 ? ' · ' + factor + '×' : '');
  const clockHint = auto && detected ? detected.label + rateText : rateText;
  const meters = previewLevels ?? levels;
  const state = {
    live: 'Live',
    waiting: t('Wartet auf Quelle', 'Waiting for source'),
    starting: t('Startet …', 'Starting …'),
    stopped: preview ? t('Vorschau', 'Preview') : t('Gestoppt', 'Stopped'),
  }[status];
  const targetName = bank || playground ? target : 'Composer';
  const toggle = (
    <button
      className="button primary"
      disabled={!running && (!enabled.length || missing || unavailable)}
      title={running ? t('Wiedergabe stoppen', 'Stop playback') : t('Wiedergabe starten', 'Start playback')}
      onClick={running ? stop : () => void start()}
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
  );
  const muteLabel = muted ? t('Ton einschalten', 'Unmute') : t('Stummschalten', 'Mute');
  const mute = (
    <button
      disabled={!audible}
      className="icon-button monitor-mute"
      title={muteLabel}
      aria-label={muteLabel}
      onClick={() => setMuted(!muted)}
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
  );
  const hint =
    error ||
    notice ||
    (missing
      ? t('Datei oder Stream-URL wählen.', 'Select a file or stream URL.')
      : unavailable
        ? t('Audio-Abtastrate im Simulator wählen.', 'Choose an audio rate in Simulator.')
        : !enabled.length
          ? t('Quelle aktivieren.', 'Enable a source.')
          : !audible
            ? t('Nur Simulation', 'Simulation only')
            : '');
  return (
    <div className="studio-layout">
      {active && (project.bank || bank) && targetSlot && createPortal(
        <span className="playback-badge" data-status={status} role="status">
          {targetName} · {state}
        </span>, targetSlot,
      )}
      {active &&
        transport &&
        createPortal(
          <>
            <div className="composer-playback" role="group" aria-label={t('Wiedergabe und Abstimmung', 'Playback and tuning')}>
              <div className="playback-row">
                <div className="composer-status" aria-live="polite" title={target + ' · ' + clockHint}>
                  <strong className={status === 'live' ? 'sim-live' : ''}>{visible || running ? state : 'Simulator'}</strong>
                  <span>
                    {visible ? (auto || playground ? rateText : target) : target + ' · ' + filterRateText}
                    {running && enabled.some((s) => s.kind === 'mic') ? ' · Mic' : ''}
                  </span>
                </div>
                {editingBank && !bank ? (
                  <button type="button" className="button secondary switch-bank" onClick={() => switchTarget('bank')}>
                    {t('Filterbank aktivieren', 'Use filter bank')}
                  </button>
                ) : tuning.toggle}
                <div className="sim-monitor">
                  {mute}
                  <input
                    disabled={!audible}
                    aria-label={t('Lautstärke', 'Volume')}
                    title={t('Lautstärke', 'Volume') + ' · ' + Math.round(volume * 100) + ' %'}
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
                {visible && (
                  <div className="sim-transport">
                    {targetControl}
                    {rateControl}
                    <select
                      disabled={!audible}
                      aria-label={t('Abhören', 'Monitor')}
                      title={t('Abhören', 'Monitor') + ' · ' + (dry ? t('Direkt', 'Dry') : target)}
                      value={dry ? 'in' : 'out'}
                      onChange={(e) => setDry(e.target.value === 'in')}
                    >
                      <option value="out">{output}</option>
                      <option value="in">{input}</option>
                    </select>
                  </div>
                )}
                <div className="composer-controls">
                  <QuickSources
                    sources={sources}
                    rate={rate}
                    change={change}
                    layerNames={layerNames}
                    onSimulator={visible ? undefined : onSimulator}
                  />
                  {running && <button type="button" disabled={emptyBank} className="filter-power" role="switch" aria-checked={!bypass}
                    aria-label={t('Filterverarbeitung', 'Filter processing')}
                    title={emptyBank ? t('Leere Filterbank · direkter Signalweg', 'Empty filter bank · direct signal path') : bypass ? t('Filter einschalten', 'Enable filter') : t('Filter ausschalten · Bypass', 'Bypass filter')}
                    onClick={() => setBypass(value => !value)}>
                    <Power size={15} />{bypass ? 'Bypass' : 'Filter'}
                  </button>}
                  {toggle}
                </div>
              </div>
              <FileSeek sources={sources} running={running} />
            </div>
            {!tuning.panel && visible && bank && group.picker}
            {!visible && hint && <small role="status">{hint}</small>}
          </>,
          transport,
        )}
      {active && tuningSlot && (!editingBank || bank) && tuning.panel && createPortal(tuning.panel, tuningSlot)}
      <Sources
        oversamplingControl={oversamplingControl}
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
          {auto && detected?.fallback && (
            <p className="sim-note" role="status">
              {t('Automatische Abtastrate', 'Automatic sample rate')} · {clockHint}
            </p>
          )}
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
          {audible && !bank && !playground && (tuning.frequency ?? project.settings.cutoff) >= rate / 2 && (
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
        {(visited || visible) && <Analyzer {...snapshot} feed={feed} visible={visible && active} />}
        <section className="sim-card sim-info">
          <div className="sim-row">
            <strong>{target} · {playground ? 'H(z)' : 'S₂₁'}</strong>
            {filterRateText}
          </div>
          <p>
            {emptyBank ? t('Leere Filterbank · Bypass', 'Empty filter bank · Bypass') : manualBypass ? 'Bypass' : 'adaptors' in model ? (
              <>
                {t('Wurzel', 'Root')} {model.adaptors.find((a) => a.id === model.rootId)?.label} ·{' '}
                {model.adaptors.length} {t('Adaptoren', 'adaptors')} · Prewarp{' '}
                {model.prewarpFrequency ? formatEngineering(model.prewarpFrequency, 'Hz') : t('aus', 'off')}
              </>
            ) : 'stateSpace' in model ? (
              <>{model.stateSpace.a.length} {t('Verzögerer', model.stateSpace.a.length === 1 ? 'delay' : 'delays')}</>
            ) : (
              model.branches
                .map((b) => b.blocks.map((m) => ('elements' in m ? 'WDF' : 'taps' in m ? 'FIR' : 'IIR')).join(' → ') || 'Bypass')
                .join(' | ')
            )}{' '}
            · Stereo
          </p>
          {bank && visible && <div className="sim-blocks">
            {project.bank?.branches.map(({ blocks }, path) => blocks.map((_, index) =>
              <BankBlockSwitch key={blockKey(path, index)} project={project} commit={commit} path={path} index={index} />
            ))}
          </div>}
        </section>
      </div>
    </div>
  );
}
