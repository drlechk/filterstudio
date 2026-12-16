import { ScreenshotButton } from './ScreenshotButton';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { DigitalExport } from '../lib/digital-export';
import { ArrowLeft, ArrowRight, Copy, FolderOpen, Network, Plus, Redo2, SlidersHorizontal, Undo2, X } from 'lucide-react';
import { blockKey, type BankTuning } from '../simulator/tuning';
import { usePreferences } from '../lib/preferences';
import type { Branch, DigitalDesign, FilterBlock, Project, ToleranceSpec } from '../lib/types';
import { blockRate, compileFilter, signalAnalysis, snapshotBlock, type CompiledBlock } from '../lib/filter-bank';
import { ManualStages } from './ManualStages';
import { bandDesign, designDigital, digitalReference, digitalResponse, parameterDesign, unityStage } from '../lib/digital';
import { formatEngineering } from '../lib/network';
import { downloadFile, parseProject } from '../lib/project';
import type { FrequencyScale, MagnitudeScale } from '../lib/plot-scales';
import type { PhaseMode } from '../lib/phase';
import { defaultDigitalTolerance, designDigitalTolerance, digitalMaskLimit } from '../lib/digital-tolerance';
import type { FrequencyUnit } from '../lib/frequency-units';
import { ToleranceInputs } from './ToleranceControls';
import { TolerancePlot } from './TolerancePlot';
import { PositiveInput } from './PositiveInput';
import { useResponseRange } from './useResponseRange';
import { ResponsePlot } from './ResponsePlot';
import { BiquadTable, DigitalDetails } from './DigitalDetails';
import { DigitalFlow } from './DigitalFlow';
import { BankBlockSwitch } from './BankBlockSwitch';
import './FilterDesigner.css';

type Props = {
  exportRef?: RefObject<DigitalExport | null>;
  project: Project;
  tunedBlock?: CompiledBlock;
  bankTuning?: BankTuning;
  bank: boolean;
  filterSelector: ReactNode;
  openFilters: () => Project[];
  commit: (next: Project) => void;
  undo?: () => void;
  redo?: () => void;
};
function useLabels() {
  const { t } = usePreferences();
  return {
    lowpass: t('Tiefpass', 'Low-pass'),
    highpass: t('Hochpass', 'High-pass'),
    bandpass: t('Bandpass', 'Band-pass'),
    bandstop: t('Bandsperre', 'Band-stop'),
  };
}
function Hz({ label, value, update }: { label: string; value: number; update: (x: number) => void }) {
  return (
    <label>
      {label}
      <PositiveInput label={label} unit="Hz" min={1} value={value} onChange={update} />
    </label>
  );
}
type MaskDraft = Pick<DigitalDesign, 'sampleRate' | 'window'> & { spec: ToleranceSpec };

function maskDraft(d?: DigitalDesign): MaskDraft | null {
  return d?.tolerance ? { sampleRate: d.sampleRate, window: d.window, spec: d.tolerance } : null;
}

function DigitalControls({ design: d, stage, onStage, update, draft, setDraft, selectMode, applyButton, candidate, error: maskError }: {
  design: DigitalDesign;
  stage: number;
  onStage: (index: number) => void;
  update: (d: DigitalDesign) => void;
  draft: MaskDraft | null;
  setDraft: (draft: MaskDraft) => void;
  selectMode: (tolerance: boolean) => void;
  applyButton: ReactNode;
  candidate?: DigitalDesign;
  error?: string;
}) {
  const { t, translate } = usePreferences();
  const labels = useLabels();
  const [error, setError] = useState('');
  const [reset, setReset] = useState(0);
  const [frequencyUnit, onFrequencyUnitChange] = useState<FrequencyUnit>('Hz');
  const savedStages = useRef<Partial<Record<DigitalDesign['kind'], number[][]>>>({});
  const manual = d.manual && !draft;
  const rate = draft?.sampleRate ?? d.sampleRate;
  const response = draft?.spec.response ?? d.response;
  const window = draft?.window ?? d.window;
  function change(patch: Partial<DigitalDesign>) {
    const next = { ...d, tolerance: undefined, ...patch };
    try {
      if (draft) {
        if (patch.sampleRate && Math.max(...draft.spec.passband, ...draft.spec.stopband) >= next.sampleRate / 2)
          throw Error('Grenzfrequenzen müssen aufsteigend unter der halben Abtastrate liegen.');
        const spec = patch.response
          ? { ...defaultDigitalTolerance({ ...next, sampleRate: rate }),
              passbandLoss: draft.spec.passbandLoss, stopbandLoss: draft.spec.stopbandLoss }
          : draft.spec;
        setDraft({ spec, sampleRate: patch.sampleRate ?? rate, window: patch.window ?? window });
        setError('');
        return;
      }
      designDigital(next);
      setError('');
      update(next);
    } catch (e) {
      setReset(reset + 1);
      setError(translate((e as Error).message));
    }
  }
  return (
    <>
      <h2>
        {d.kind} ·{' '}
        {manual ? t('Eigene Stufen', 'Custom stages') : d.kind === 'FIR'
          ? t('Fenstermethode', 'Windowed sinc')
          : !draft && bandDesign(d) && d.bandMethod !== 'butterworth'
            ? t('Biquad-Kaskade', 'Biquad cascade')
            : 'Butterworth'}
      </h2>
      <div className="segmented design-mode" role="group" aria-label={t('Entwurfsmodus', 'Design mode')}>
        <button className={!draft && !manual ? 'active' : ''} aria-pressed={!draft && !manual}
          onClick={() => {
            setError('');
            selectMode(false);
            if (d.manual) {
              savedStages.current[d.kind] = d.manual;
              update(parameterDesign(d));
            }
          }}>{t('Parameter', 'Parameters')}</button>
        <button className={draft ? 'active' : ''} aria-pressed={!!draft} disabled={digitalMaskLimit(rate) <= 1}
          onClick={() => { setError(''); selectMode(true); }}>{t('Toleranzmaske', 'Tolerance mask')}</button>
        <button className={manual ? 'active' : ''} aria-pressed={!!manual}
          onClick={() => {
            if (manual) return;
            selectMode(false);
            setError('');
            if (!d.manual) {
              onStage(0);
              update({ ...(candidate ?? d), sampleRate: rate, tolerance: undefined, manual: savedStages.current[d.kind] ?? [unityStage(d.kind)] });
            }
          }}>{t('Manuell', 'Manual')}</button>
      </div>
      {applyButton}
      <Hz
        key={'rate' + reset}
        label={t('Abtastrate', 'Sample rate')}
        value={rate}
        update={(sampleRate) => change({ sampleRate })}
      />
      {manual ? <ManualStages key={d.kind + stage} design={d} stage={stage} onStage={onStage}
        update={manual => change({ manual })} importDesign={() => {
          try {
            const model = designDigital(parameterDesign(d));
            change({ manual: 'taps' in model ? [model.taps] : model.sections });
            onStage(0);
          } catch (e) { setError(translate((e as Error).message)); }
        }} /> : <>
      <label>
        {t('Filtertyp', 'Filter type')}
        <select
          value={response}
          onChange={(e) => {
            const response = e.target.value as DigitalDesign['response'];
            change({
              response,
              upper: d.upper > d.cutoff && d.upper < d.sampleRate / 2 ? d.upper : (d.cutoff + d.sampleRate / 2) / 2,
            });
          }}
        >
          {Object.entries(labels).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {d.kind === 'FIR' && (
        <label>
          {t('Fenster', 'Window')}
          <select value={window} onChange={(e) => change({ window: e.target.value as DigitalDesign['window'] })}>
            {['Hann', 'Hamming', 'Blackman'].map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
      )}
      {draft ? (
        <div className="tolerance-controls">
          <small>{t('Nyquist-Frequenz', 'Nyquist frequency')} · {formatEngineering(rate / 2, 'Hz', 6)}</small>
          <ToleranceInputs spec={draft.spec} maxFrequency={digitalMaskLimit(rate)}
            {...{ frequencyUnit, onFrequencyUnitChange }} onChange={spec => setDraft({ ...draft, spec })} />
          <div className={`tolerance-order ${maskError ? 'is-warning' : ''}`} role="status">
            {maskError && <p>{translate(maskError)}</p>}
            {candidate && <>
              <span>{t('Ordnung', 'Order')}<b>{d.kind === 'IIR' ? candidate.order : candidate.taps - 1}</b></span>
              {d.kind === 'FIR' && <>
                <span>{t('Koeffizienten', 'Taps')}<b>{candidate.taps}</b></span>
                <span>{t('Gruppenlaufzeit', 'Group delay')}<b>{(candidate.taps - 1) / 2} samples</b></span>
              </>}
              <small>{t('Grenzfrequenzen', 'Cutoff frequencies')} · {formatEngineering(candidate.cutoff, 'Hz', 6)}
                {bandDesign(candidate) && ' – ' + formatEngineering(candidate.upper, 'Hz', 6)}</small>
            </>}
          </div>
        </div>
      ) : (
        <>
          <Hz
            key={'edge' + reset}
            label={bandDesign(d) ? t('Untere Grenzfrequenz', 'Lower edge') : t('Grenzfrequenz', 'Cutoff')}
            value={d.cutoff}
            update={(cutoff) => change({ cutoff })}
          />
          {bandDesign(d) && (
            <Hz
              key={'high' + reset}
              label={t('Obere Grenzfrequenz', 'Upper edge')}
              value={d.upper}
              update={(upper) => change({ upper })}
            />
          )}
          {d.kind === 'IIR' && bandDesign(d) && (
            <label>
              {t('Bandtransformation', 'Band transformation')}
              <select value={d.bandMethod ?? 'cascade'} onChange={e => change({ bandMethod: e.target.value as DigitalDesign['bandMethod'] })}>
                <option value="cascade">{t('Biquad-Kaskade', 'Biquad cascade')}</option>
                <option value="butterworth">Butterworth</option>
              </select>
            </label>
          )}
          {d.kind === 'IIR' ? (
            <label>
              {t('Ordnung', 'Order')}
              <select value={d.order} onChange={(e) => change({ order: +e.target.value })}>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i}>{2 * (i + 1)}</option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                {t('Koeffizienten (ungerade)', 'Taps (odd)')}
                <PositiveInput
                  key={reset}
                  label="Taps"
                  value={d.taps}
                  unit=""
                  min={3}
                  max={1025}
                  step={2}
                  onChange={(taps) => change({ taps })}
                />
              </label>
              <p>
                {t('Gruppenlaufzeit', 'Group delay')} · {(d.taps - 1) / 2} samples ·{' '}
                {formatEngineering((d.taps - 1) / (2 * d.sampleRate), 's')}
              </p>
            </>
          )}
        </>
      )}
      </>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function HistoryActions({ undo, redo }: Pick<Props, 'undo' | 'redo'>) {
  const { t } = usePreferences();
  return <>
    <button className="icon-button" disabled={!undo} onClick={undo} title={t('Rückgängig', 'Undo')} aria-label={t('Rückgängig', 'Undo')}>
      <Undo2 size={16} />
    </button>
    <button className="icon-button" disabled={!redo} onClick={redo} title={t('Wiederholen', 'Redo')} aria-label={t('Wiederholen', 'Redo')}>
      <Redo2 size={16} />
    </button>
  </>;
}

function BankEditor({ project, commit, openFilters, undo, redo, bankTuning }: Props) {
  const { t, translate, language } = usePreferences();
  const labels = useLabels();
  const file = useRef<HTMLInputElement>(null);
  const [imported, setImported] = useState<Project[]>([]);
  const [choice, choose] = useState(0);
  const [error, setError] = useState('');
  const projects = [project, ...openFilters(), ...imported];
  const selected = projects[choice] ?? project;
  const branches = project.bank?.branches ?? [];
  const rate = project.bank?.sampleRate ?? blockRate(selected);
  const full = branches.flatMap((b) => b.blocks).length >= 32;
  function save(next: Branch[], sampleRate = rate) {
    commit({ ...project, bank: next.length ? { sampleRate, branches: next } : undefined });
  }
  function edit(i: number, patch: Partial<Branch>) {
    save(branches.map((b, j) => (i === j ? { ...b, ...patch } : b)).filter((b) => b.blocks.length));
  }
  function add(i?: number) {
    const block = structuredClone(snapshotBlock(selected));
    if (i === undefined) save([...branches, { gain: 1, blocks: [block] }]);
    else edit(i, { blocks: [...branches[i].blocks, block] });
  }
  const description = (block: FilterBlock) => {
    const d = block.digital ?? block.settings;
    return [block.digital?.kind ?? 'WDF', labels[d.response], formatEngineering(d.cutoff, 'Hz')].join(' · ');
  };
  async function load(files: File[]) {
    if (!files.length) return;
    try {
      const data = await Promise.all(
        files.map(async (f) => {
          if (f.size > 16e6) throw Error('Die Datei ist größer als 16 MB.');
          return parseProject(JSON.parse(await f.text()));
        }),
      );
      setImported([...imported, ...data]);
      choose(projects.length);
      setError('');
    } catch (e) {
      setError(translate((e as Error).message));
    }
  }
  return (
    <>
      <aside className="design-panel">
        <h2>{t('Filter hinzufügen', 'Add a filter')}</h2>
        <label>
          {t('Filter aus Projekt', 'Project filter')}
          <select value={choice} onChange={(e) => choose(+e.target.value)}>
            {projects.map((p, i) => (
              <option key={i} value={i}>
                {p.name} · {p.digital?.kind ?? 'WDF'}
                {i === 0 ? ' ●' : ''}
              </option>
            ))}
          </select>
        </label>
        <p>{description(selected)}</p>
        <input
          ref={file}
          hidden
          type="file"
          accept=".json"
          multiple
          onChange={(e) => {
            void load(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <button className="button secondary" onClick={() => file.current?.click()}>
          <FolderOpen size={15} />
          {t('Dateien laden', 'Load files')}
        </button>
        {error && <p role="alert">{error}</p>}
        <button className="button primary" disabled={full} onClick={() => add()}>
          <Plus size={14} />
          {branches.length ? t('Parallelzweig', 'Parallel branch') : t('Erster Block', 'First block')}
        </button>
        <p>
          {t(
            'Jeder Block übernimmt den aktuellen Entwurf als Kopie. Mit + in einem Zweig verlängerst du die Kaskade.',
            'Each block takes a snapshot of the current design. Use + in a branch to extend the cascade.',
          )}
        </p>
        {full && <p>{t('Maximal 32 Blöcke', 'Maximum 32 blocks')}</p>}
        {branches.length > 0 && (
          <>
            <Hz
              label={t('Gemeinsame Abtastrate', 'Shared sample rate')}
              value={rate}
              update={(r) => save(branches, r)}
            />
            <p>{t('Alle Blöcke werden für diese Rate neu berechnet.', 'All blocks are recalculated at this rate.')}</p>
          </>
        )}
      </aside>
      <section className="design-panel bank-flow">
        <div className="bank-heading">
          <h2>{t('Signalweg', 'Signal path')} <span>{branches.length ? 'IN → Σ → OUT' : 'IN → OUT · Bypass'}</span></h2>
          <div className="canvas-actions">
            {!!branches.length && <ScreenshotButton name={t('Filterbank', 'Filter bank')} scope=".bank-flow" />}
            <HistoryActions undo={undo} redo={redo} />
          </div>
        </div>
        {!branches.length && (
          <p>
            {t(
              'Die leere Filterbank gibt das Eingangssignal unverändert aus. Wähle einen geöffneten oder gespeicherten Filter für den ersten Zweig.',
              'The empty bank passes the input through unchanged. Choose an open or saved filter for the first branch.',
            )}
          </p>
        )}
        {branches.map(({ blocks, gain }, i) => {
          const title = t('Zweig ', 'Branch ') + (i + 1);
          function move(j: number, step: number) {
            const next = blocks.slice();
            [next[j], next[j + step]] = [next[j + step], next[j]];
            edit(i, { blocks: next });
          }
          return (
            <div key={i} className="bank-path">
              <div className="bank-operand">
                <strong>{title}</strong>
                <select
                  aria-label={title + ' ±'}
                  value={Math.sign(gain) || 1}
                  onChange={(e) => edit(i, { gain: +e.target.value * Math.abs(gain) })}
                >
                  <option value="1">+</option>
                  <option value="-1">−</option>
                </select>
                <PositiveInput
                  label={title + ' %'}
                  min={0}
                  max={400}
                  unit="%"
                  value={Math.abs(gain) * 100}
                  onChange={(n) => edit(i, { gain: ((gain < 0 ? -1 : 1) * n) / 100 })}
                />
              </div>
              <div className="bank-chain">
                {blocks.map((block, j) => {
                  const key = blockKey(i, j);
                  const index = bankTuning?.targets.findIndex(item => item.key === key) ?? -1;
                  const frequency = bankTuning?.adjustment?.frequencies.get(key);
                  const target = bankTuning?.targets[index];
                  const tune = t(`Zweig ${i + 1} · Block ${j + 1} abstimmen`, `Tune branch ${i + 1} · Block ${j + 1}`);
                  const copy = t(`Zweig ${i + 1} · Block ${j + 1} duplizieren`, `Duplicate branch ${i + 1} · Block ${j + 1}`);
                  const selected = bankTuning?.selected === key;
                  const design = block.digital ?? block.settings;
                  const label = target?.band ? t('Mittenfrequenz', 'Center') : t('Grenzfrequenz', 'Cutoff');
                  return <div className="bank-stage" key={j} data-bypassed={!!block.bypassed}>
                    <button className="bank-tune" disabled={!target} title={target ? tune : undefined}
                      aria-label={target ? tune : block.name} aria-pressed={selected}
                      onClick={() => bankTuning?.select(index)}>
                      <span className="bank-id">Block {j + 1} · {block.digital?.kind ?? 'WDF'} · {block.digital?.manual ? t('Manuell', 'Manual') : labels[design.response]}</span>
                      <strong>{block.name}</strong>
                      {target && <span className={frequency !== undefined ? 'bank-live' : undefined}>
                        {label} · {formatEngineering(frequency ?? target.reference, 'Hz', 6, language === 'de' ? 'de-DE' : 'en-US')}
                      </span>}
                      {target && <span className="bank-tune-action">
                        <SlidersHorizontal size={13} />
                        {selected ? t('Ausgewählt', 'Selected') : t('Abstimmen', 'Tune block')}
                        {frequency !== undefined && <b>Live</b>}
                      </span>}
                    </button>
                    <div>
                      <BankBlockSwitch project={project} commit={commit} path={i} index={j} compact />
                      <button disabled={full} aria-label={copy} title={copy} onClick={() => {
                        const next = blocks.slice();
                        next.splice(j + 1, 0, structuredClone(block));
                        edit(i, { blocks: next });
                      }}><Copy size={14} /></button>
                      <button disabled={!j} aria-label={t('Nach links', 'Move left')} onClick={() => move(j, -1)}>
                        <ArrowLeft size={14} />
                      </button>
                      <button
                        disabled={j === blocks.length - 1}
                        aria-label={t('Nach rechts', 'Move right')}
                        onClick={() => move(j, 1)}
                      >
                        <ArrowRight size={14} />
                      </button>
                      <button
                        aria-label={t('Block entfernen', 'Remove block')}
                        onClick={() => edit(i, { blocks: blocks.filter((_, k) => k !== j) })}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>;
                })}
                <button
                  className="button secondary"
                  disabled={full}
                  aria-label={title + ' · ' + t('In Reihe', 'In series')}
                  onClick={() => add(i)}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}

export default function FilterDesigner(props: Props) {
  const { project, bank, commit, undo, redo } = props;
  const { t, translate } = usePreferences();
  const [frequencyScale, onFrequencyScaleChange] = useState<FrequencyScale>('linear');
  const [magnitudeScale, onMagnitudeScaleChange] = useState<MagnitudeScale>('db');
  const [phaseMode, onPhaseModeChange] = useState<PhaseMode>('unwrapped');
  const [dbRange, onDbRangeChange] = useState(0);
  const liveBank = bank ? props.bankTuning?.adjustment?.compiled : undefined;
  const rate = bank ? liveBank?.model.sampleRate ?? project.bank?.sampleRate : blockRate(project);
  const [path, setPath] = useState(-1);
  const selection = bank && project.bank?.branches[path] ? path : -1;
  const [span, setSpan] = useState<{ min: number; max: number }>();
  const result = useMemo(() => {
    if (!rate) return {};
    try {
      const { model, transfer, branchTransfers } = liveBank ?? compileFilter(project, bank, rate, true);
      return {
        analysis: { ...signalAnalysis(transfer), fRef: !bank && project.digital && !project.digital.manual ? digitalReference(project.digital) : undefined },
        branches: branchTransfers.map(signalAnalysis),
        block: 'branches' in model ? model.branches[0].blocks[0] : undefined,
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [project, bank, rate, liveBank]);
  const block = result.block;
  const design = project.digital;
  const [normalized, onNormalizedChange] = useState(false);
  const [showActual, onShowActualChange] = useState(false);
  const [showLive, setShowLive] = useState(true);
  const controls = useRef<HTMLDivElement>(null);
  const [previous, setPrevious] = useState(design);
  const [draft, setDraft] = useState(() => maskDraft(design));
  const [view, setView] = useState<'response' | 'tolerance' | 'construction' | 'coefficients'>(design?.tolerance ? 'tolerance' : 'response');
  const [choice, setChoice] = useState(0);
  const [showFlow, setShowFlow] = useState(true);
  if (previous !== design) {
    setPrevious(design);
    if (design?.kind !== previous?.kind) setChoice(0);
    // Keep an open mask for comparison when switching IIR ↔ FIR.
    const next = design?.kind !== previous?.kind && !design?.tolerance && !design?.manual ? draft : maskDraft(design);
    setDraft(next);
    if (!!next !== !!draft) setView(next ? 'tolerance' : 'response');
  }
  const mask = bank ? null : draft;
  function selectMode(tolerance: boolean) {
    if (!design) return;
    if (!tolerance) setDraft(null);
    else if (!draft) setDraft(maskDraft(design) ?? {
      sampleRate: design.sampleRate, window: design.window, spec: defaultDigitalTolerance(design),
    });
    setView(tolerance ? 'tolerance' : 'response');
  }
  const preview = useMemo(() => {
    if (!mask || !design) return {};
    try {
      const { spec, sampleRate, window } = mask;
      const applied = design.tolerance === spec && design.sampleRate === sampleRate && design.window === window;
      const candidate = applied ? design : designDigitalTolerance({ ...parameterDesign(design), sampleRate, window }, spec);
      const model = designDigital(candidate);
      return { applied, candidate, model, analysis: {
        ...signalAnalysis(f => digitalResponse(model, 2 * Math.PI * f / sampleRate)),
        fRef: digitalReference(candidate),
      } };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [mask, design]);
  const pending = !!mask && !preview.applied;
  const live = !bank && design && !design.manual && props.tunedBlock?.digital?.kind === design.kind ? props.tunedBlock : undefined;
  const liveAnalysis = useMemo(() => live?.digital && {
    ...signalAnalysis(live.transfer), fRef: digitalReference(live.digital),
  }, [live]);
  // The mask retains its draft. Every other view and export follows the auditioned block.
  const compareLive = !!liveAnalysis && live?.digital?.sampleRate === mask?.sampleRate;
  const nyquist = (live?.digital?.sampleRate ?? mask?.sampleRate ?? rate ?? 48000) / 2;
  const baseMax = span && span.max <= nyquist ? span.max : nyquist;
  const defaultMin = (end: number) => frequencyScale === 'linear' ? 0 : end / 10000;
  const baseMin = span && span.min < baseMax && (span.min > 0 || frequencyScale === 'linear')
    ? span.min : defaultMin(baseMax);
  const active = bank ? undefined : live?.digital ?? (mask ? preview.candidate : design);
  const selectedBlock = live?.model ?? (mask ? preview.model : block);
  const model = selectedBlock && !('elements' in selectedBlock) ? selectedBlock : undefined;
  const analysis = live ? liveAnalysis : mask ? preview.analysis : result.branches?.[selection] ?? result.analysis;
  const band = active && !active.manual && bandDesign(active) ? { lower: active.cutoff, upper: active.upper } : undefined;
  const center = active && !active.manual ? digitalReference(active) : -1;
  const tunedCenter = live && design && center !== digitalReference(design) ? center : undefined;
  const { range: { min, max }, override } = useResponseRange(
    { min: baseMin, max: baseMax }, frequencyScale, tunedCenter, band, nyquist);
  const editSpan = override ?? setSpan;
  const status = live || liveBank ? 'Live' : pending ? t('Vorschau', 'Preview') : undefined;
  const { exportRef } = props;
  useLayoutEffect(() => {
    if (!exportRef) return;
    exportRef.current = active && model ? { design: active, min, max, frequencyScale, magnitudeScale, phaseMode, status } : null;
    return () => { exportRef.current = null; };
  }, [exportRef, active, model, min, max, frequencyScale, magnitudeScale, phaseMode, status]);
  // Keep the plot in place if dragging a mask edge makes the draft infeasible.
  const flowModel = model ?? (block && !('elements' in block) ? block : undefined);
  const flowStatus = model ? status : t('Aktueller Filter', 'Current filter');
  const stages = flowModel && 'sections' in flowModel ? flowModel.sections.length : flowModel?.stages?.length ?? 1;
  const stage = Math.min(choice, stages - 1);
  const currentView = bank ? 'response' : view;
  const flowLabel = t('Signalflussgraph', 'Signal-flow graph');
  const scales = { frequencyScale, onFrequencyScaleChange, magnitudeScale, onMagnitudeScaleChange, phaseMode, onPhaseModeChange };
  const response = (mode: 'magnitude' | 'phase') => analysis && (
    <ResponsePlot signal allowGaps={!!active?.manual} {...scales} {...{ mode, analysis, min, max, band, dbRange, onDbRangeChange }}
      points={1201} cutoff={center} onExport={csv => downloadFile(project.name + '.csv', csv, 'text/csv')} />
  );
  return (
    <main className="studio-layout filter-design">
      {bank ? (
        <BankEditor {...props} />
      ) : (
        <aside className="sidebar">
          {props.filterSelector}
          <div className="design-panel" ref={controls}>
            <DigitalControls design={project.digital!} update={(digital) => commit({ ...project, digital })}
              stage={stage} onStage={setChoice} {...{ draft, setDraft, selectMode }} candidate={preview.candidate} error={preview.error}
              applyButton={mask && (
                <button className={preview.applied ? 'button secondary' : 'button primary'}
                  disabled={!preview.candidate || preview.applied}
                  onClick={() => {
                    const invalid = controls.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
                    if (invalid) invalid.focus();
                    else if (preview.candidate) commit({ ...project, digital: preview.candidate });
                  }}>
                  {preview.applied ? t('Entwurf übernommen', 'Design applied') : t('Entwurf übernehmen', 'Apply design')}
                </button>
              )} />
          </div>
        </aside>
      )}
      <div className="digital-workspace">
      {!bank && <section className="circuit-panel digital-structure">
        <div className="panel-toolbar">
          <div className="panel-title">
            <button className="flow-toggle" aria-label={flowLabel} title={flowLabel}
              aria-pressed={showFlow} onClick={() => setShowFlow(!showFlow)}>
              <Network size={16} /><span>{flowLabel}</span>
            </button>
            {flowModel && !(active?.manual && 'sections' in flowModel) && <strong>{t('Ordnung', 'Order')} {'sections' in flowModel ? stages * 2 : flowModel.taps.length - 1}</strong>}
            {flowModel && 'sections' in flowModel && <span>{stages} {stages === 1 ? 'Biquad' : 'Biquads'}</span>}
          </div>
          <div className="canvas-actions"><HistoryActions undo={undo} redo={redo} /></div>
        </div>
        {showFlow && flowModel && <DigitalFlow model={flowModel} status={flowStatus} stage={stage} onStage={setChoice} />}
      </section>}
      {(!bank || project.bank) && <section className="results-panel">
        {!bank && <div className="results-toolbar">
          <div className="result-tabs" role="tablist" aria-label={t('Ergebnisse', 'Results')}>
            <button role="tab" className={currentView === 'response' ? 'active' : ''} aria-selected={currentView === 'response'}
              onClick={() => setView('response')}>{t('S-Parameter', 'S-parameters')}</button>
            {design && <>
              <button role="tab" className={view === 'tolerance' ? 'active' : ''} aria-selected={view === 'tolerance'}
                disabled={!mask && digitalMaskLimit(design.sampleRate) <= 1} onClick={() => selectMode(true)}>{t('Toleranzmaske', 'Tolerance mask')}</button>
              <button role="tab" className={view === 'construction' ? 'active' : ''} aria-selected={view === 'construction'}
                onClick={() => setView('construction')}>{design.kind === 'IIR' ? 'Biquads · H(z)' : t('Impulsantwort', 'Impulse response')}</button>
              <button role="tab" className={view === 'coefficients' ? 'active' : ''} aria-selected={view === 'coefficients'}
                onClick={() => setView('coefficients')}>{t('Koeffizienten', 'Coefficients')}</button>
            </>}
          </div>
        </div>}
        {currentView === 'construction' && active && model &&
          <DigitalDetails design={active} model={model} status={status} stage={stage} onStage={setChoice} />}
        {currentView === 'tolerance' && mask && (
          <TolerancePlot key={mask.spec.response} spec={mask.spec} nyquist={mask.sampleRate / 2} applied={preview.applied}
              preview={preview.analysis ?? null} previewError={preview.error ?? null}
              live={compareLive} actual={compareLive ? liveAnalysis : mask.sampleRate === rate && pending ? result.analysis ?? null : null}
              showActual={compareLive ? showLive : showActual} onShowActualChange={compareLive ? setShowLive : onShowActualChange}
              onChange={spec => setDraft({ ...mask, spec })}
              {...scales} {...{ normalized, onNormalizedChange }} />
        )}
        {currentView !== 'tolerance' && !live && (preview.error || result.error) &&
          <p role="alert">{translate(preview.error ?? result.error!)}</p>}
        {currentView === 'response' && analysis && (
          <div className="response-content">
            <div className="response-heading">
              <div>
                <h2>{t('Betragsgang der S-Parameter', 'S-parameter magnitude response')}
                  {status && ' · ' + status}</h2>
                <p>{t('S₂₁ ist die Gesamtübertragung. Bei angepassten Anschlüssen sind S₁₁, S₂₂ und S₁₂ im Modell null.',
                  'S₂₁ is the total transfer. With matched ports S₁₁, S₂₂ and S₁₂ are zero in this model.')}</p>
              </div>
            </div>
            {response('magnitude')}
            <div className="response-footer">
              <div className="design-span">
                {bank && (
                  <label>
                    {t('Signalweg', 'Signal path')}
                    <select value={selection} onChange={(e) => setPath(+e.target.value)}>
                      <option value={-1}>{t('Gesamtausgang', 'Total output')}</option>
                      {project.bank!.branches.map((_, i) => (
                        <option key={i} value={i}>
                          {t('Zweig ', 'Branch ')}
                          {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Min
                  <PositiveInput
                    label="Min"
                    min={frequencyScale === 'linear' ? 0 : 1e-12}
                    value={min}
                    max={max * (1 - 1e-8)}
                    unit="Hz"
                    onChange={(min) => editSpan({ min, max })}
                  />
                </label>
                <label>
                  Max
                  <PositiveInput
                    label="Max"
                    value={max}
                    min={Math.max(1e-12, min * (1 + 1e-8))}
                    max={nyquist}
                    unit="Hz"
                    onChange={(max) => editSpan({ min, max })}
                  />
                </label>
                <button className="button secondary" onClick={() => override ? override({ min: defaultMin(nyquist), max: nyquist }) : setSpan(undefined)}>
                  {t('Volles Band', 'Full band')}
                </button>
              </div>
            </div>
            <section className="frequency-response-section">
              <div className="response-heading">
                <h2>{t('Phasengang der S-Parameter', 'S-parameter phase response')}</h2>
              </div>
              {response('phase')}
            </section>
          </div>
        )}
        {currentView === 'coefficients' && model && (
          <div className="response-content">
            <div className="response-heading">
              <h2>{t('Koeffizienten', 'Coefficients')} · {'taps' in model ? 'n  h[n]' : 'a₀ = 1'}
                {status && ' · ' + status}</h2>
            </div>
            {'taps' in model
              ? <>
                  {model.stages && model.stages.length > 1 && <>
                    <h3>{t('Stufe', 'Stage')} {stage + 1}</h3>
                    <pre>{model.stages[stage].map((v, i) => [i, v].join('  ')).join('\n')}</pre>
                    <h3>{t('Gesamte Kaskade', 'Entire cascade')}</h3>
                  </>}
                  <pre>{model.taps.map((v, i) => [i, v].join('  ')).join('\n')}</pre>
                </>
              : <BiquadTable sections={model.sections} stage={stage} onStage={i => {
                  setChoice(i);
                  setView('construction');
                }} />}
          </div>
        )}
      </section>}
      </div>
    </main>
  );
}
