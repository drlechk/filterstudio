import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, FolderOpen, Play, Plus, Redo2, Undo2, X } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Branch, DigitalDesign, FilterBlock, Project, ToleranceSpec } from '../lib/types';
import { blockRate, compileFilter, signalAnalysis, snapshotBlock } from '../lib/filter-bank';
import { bandDesign, designDigital, digitalReference, digitalResponse } from '../lib/digital';
import { formatEngineering } from '../lib/network';
import { downloadFile, parseProject } from '../lib/project';
import type { FrequencyScale, MagnitudeScale } from '../lib/plot-scales';
import type { PhaseMode } from '../lib/phase';
import { defaultDigitalTolerance, designDigitalTolerance, digitalMaskLimit } from '../lib/digital-tolerance';
import type { FrequencyUnit } from '../lib/frequency-units';
import { ToleranceInputs } from './ToleranceControls';
import { TolerancePlot } from './TolerancePlot';
import { PositiveInput } from './PositiveInput';
import { ResponsePlot } from './ResponsePlot';
import './FilterDesigner.css';

type Props = {
  project: Project;
  bank: boolean;
  filterSelector: ReactNode;
  openFilters: () => Project[];
  commit: (next: Project) => void;
  undo?: () => void;
  redo?: () => void;
  simulate: () => void;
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

function DigitalControls({ design: d, update, draft, setDraft, candidate, error: maskError }: {
  design: DigitalDesign;
  update: (d: DigitalDesign) => void;
  draft: MaskDraft | null;
  setDraft: (draft: MaskDraft | null) => void;
  candidate?: DigitalDesign;
  error?: string;
}) {
  const { t, translate } = usePreferences();
  const labels = useLabels();
  const [error, setError] = useState('');
  const [reset, setReset] = useState(0);
  const [frequencyUnit, onFrequencyUnitChange] = useState<FrequencyUnit>('Hz');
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
        {d.kind === 'FIR'
          ? t('Fenstermethode', 'Windowed sinc')
          : !draft && bandDesign(d) && d.bandMethod !== 'butterworth'
            ? t('Biquad-Kaskade', 'Biquad cascade')
            : 'Butterworth'}
      </h2>
      <div className="segmented design-mode" role="group" aria-label={t('Entwurfsmodus', 'Design mode')}>
        <button className={!draft ? 'active' : ''} aria-pressed={!draft}
          onClick={() => { setError(''); setDraft(null); }}>{t('Parameter', 'Parameters')}</button>
        <button className={draft ? 'active' : ''} aria-pressed={!!draft} disabled={digitalMaskLimit(rate) <= 1}
          onClick={() => {
            setError('');
            if (!draft) setDraft(maskDraft(d) ?? { sampleRate: rate, window, spec: defaultDigitalTolerance(d) });
          }}>{t('Toleranzmaske', 'Tolerance mask')}</button>
      </div>
      <Hz
        key={'rate' + reset}
        label={t('Abtastrate', 'Sample rate')}
        value={rate}
        update={(sampleRate) => change({ sampleRate })}
      />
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
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function BankEditor({ project, commit, openFilters }: Props) {
  const { t, translate } = usePreferences();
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
    const block = snapshotBlock(selected);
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
        <h2>
          {t('Signalweg', 'Signal path')} <span>IN → Σ → OUT</span>
        </h2>
        {!branches.length && (
          <p>
            {t(
              'Wähle einen geöffneten oder gespeicherten Filter für den ersten Zweig.',
              'Choose an open or saved filter for the first branch.',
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
                {blocks.map((block, j) => (
                  <div className="bank-stage" key={j}>
                    <strong>{block.name}</strong>
                    <span>{description(block)}</span>
                    <div>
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
                  </div>
                ))}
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
  const { project, bank, commit, undo, redo, simulate } = props;
  const { t, translate } = usePreferences();
  const [frequencyScale, onFrequencyScaleChange] = useState<FrequencyScale>('linear');
  const [magnitudeScale, onMagnitudeScaleChange] = useState<MagnitudeScale>('db');
  const [phaseMode, onPhaseModeChange] = useState<PhaseMode>('unwrapped');
  const [dbRange, onDbRangeChange] = useState(100);
  const rate = bank ? project.bank?.sampleRate : blockRate(project);
  const [path, setPath] = useState(-1);
  const selection = bank && project.bank?.branches[path] ? path : -1;
  const [span, setSpan] = useState<{ min: number; max: number }>();
  const result = useMemo(() => {
    if (!rate) return {};
    try {
      const { model, transfer, branchTransfers } = compileFilter(project, bank, rate);
      return {
        analysis: signalAnalysis(transfer),
        branches: branchTransfers.map(signalAnalysis),
        block: 'branches' in model ? model.branches[0].blocks[0] : undefined,
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [project, bank, rate]);
  const block = result.block;
  const nyquist = (rate ?? 48000) / 2;
  const max = span && span.max <= nyquist ? span.max : nyquist;
  const min =
    span && span.min < max && (span.min > 0 || frequencyScale === 'linear')
      ? span.min
      : frequencyScale === 'linear'
        ? 0
        : max / 10000;
  const design = project.digital;
  const [normalized, onNormalizedChange] = useState(false);
  const [showActual, onShowActualChange] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const [previous, setPrevious] = useState(design);
  const [draft, setDraft] = useState(() => maskDraft(design));
  if (previous !== design) {
    setPrevious(design);
    // Keep an open mask for comparison when switching IIR ↔ FIR.
    setDraft(design?.kind !== previous?.kind && !design?.tolerance ? draft : maskDraft(design));
  }
  const mask = bank ? null : draft;
  const preview = useMemo(() => {
    if (!mask || !design) return {};
    try {
      const { spec, sampleRate, window } = mask;
      const applied = design.tolerance === spec && design.sampleRate === sampleRate && design.window === window;
      const candidate = applied ? design : designDigitalTolerance({ ...design, sampleRate, window }, spec);
      const model = designDigital(candidate);
      return { applied, candidate, analysis: signalAnalysis(f => digitalResponse(model, 2 * Math.PI * f / sampleRate)) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [mask, design]);
  const band = !bank && design && bandDesign(design) ? { lower: design.cutoff, upper: design.upper } : undefined;
  const center = !bank && design ? digitalReference(design) : -1;
  return (
    <main className="studio-layout filter-design">
      {bank ? (
        <BankEditor {...props} />
      ) : (
        <aside className="sidebar">
          {props.filterSelector}
          <div className="design-panel" ref={controls}>
            <DigitalControls design={project.digital!} update={(digital) => commit({ ...project, digital })}
              draft={draft} setDraft={setDraft} candidate={preview.candidate} error={preview.error} />
          </div>
        </aside>
      )}
      <div className="design-results">
        <div className="design-actions">
          <button className="icon-button" disabled={!undo} onClick={undo} aria-label={t('Rückgängig', 'Undo')}>
            <Undo2 size={16} />
          </button>
          <button className="icon-button" disabled={!redo} onClick={redo} aria-label={t('Wiederholen', 'Redo')}>
            <Redo2 size={16} />
          </button>
          {mask && !preview.applied ? (
            <button className="button primary" disabled={!preview.candidate}
              onClick={() => {
                const invalid = controls.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]');
                if (invalid) invalid.focus();
                else if (preview.candidate) commit({ ...project, digital: preview.candidate });
              }}>
              {t('Entwurf übernehmen', 'Apply design')}
            </button>
          ) : <button className="button primary" disabled={!result.analysis} onClick={simulate}>
            <Play size={14} />
            {t('Simulieren', 'Simulate')}
          </button>}
        </div>
        {mask && (
          <section className="digital-mask">
            <TolerancePlot spec={mask.spec} nyquist={mask.sampleRate / 2} applied={preview.applied}
              preview={preview.analysis ?? null} previewError={preview.error ?? null}
              actual={mask.sampleRate === rate && !preview.applied ? result.analysis ?? null : null}
              onChange={spec => setDraft({ ...mask, spec })}
              {...{ normalized, onNormalizedChange, showActual, onShowActualChange,
                frequencyScale, onFrequencyScaleChange, magnitudeScale, onMagnitudeScaleChange, phaseMode, onPhaseModeChange }} />
          </section>
        )}
        {result.error && <p role="alert">{translate(result.error)}</p>}
        {(!mask || preview.applied) && result.analysis && rate && (
          <section className="design-panel">
            <h2>{t('S-Parameter und Phase', 'S-parameters and phase')}</h2>
            <p>
              {t(
                'Entkoppelte Signalblöcke mit angepassten Anschlüssen. S₂₁ ist die Gesamtübertragung. S₁₁, S₂₂ und S₁₂ sind im Modell null.',
                'Isolated signal blocks with matched ports. S₂₁ is the total transfer. S₁₁, S₂₂ and S₁₂ are zero in this model.',
              )}
            </p>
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
                  onChange={(min) => setSpan({ min, max })}
                />
              </label>
              <label>
                Max
                <PositiveInput
                  label="Max"
                  value={max}
                  min={min * (1 + 1e-8)}
                  max={nyquist}
                  unit="Hz"
                  onChange={(max) => setSpan({ min, max })}
                />
              </label>
              <button className="button secondary" onClick={() => setSpan(undefined)}>
                {t('Volles Band', 'Full band')}
              </button>
            </div>
            {(['magnitude', 'phase'] as const).map((mode) => (
              <ResponsePlot
                key={mode}
                signal
                mode={mode}
                analysis={result.branches?.[selection] ?? result.analysis!}
                min={min}
                max={max}
                points={1201}
                band={band}
                cutoff={center}
                {...{
                  dbRange,
                  onDbRangeChange,
                  frequencyScale,
                  onFrequencyScaleChange,
                  magnitudeScale,
                  onMagnitudeScaleChange,
                  phaseMode,
                  onPhaseModeChange,
                }}
                onExport={(csv) => downloadFile(project.name + '.csv', csv, 'text/csv')}
              />
            ))}
            {!bank && block && !('elements' in block) && (
              <details>
                <summary>
                  {t('Koeffizienten', 'Coefficients')} · {'taps' in block ? 'h[n]' : 'b₀ b₁ b₂ a₁ a₂'}
                </summary>
                <pre>
                  {('taps' in block ? block.taps.map((v, i) => [i, v]) : block.sections)
                    .map((row) => row.join('  '))
                    .join('\n')}
                </pre>
              </details>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
