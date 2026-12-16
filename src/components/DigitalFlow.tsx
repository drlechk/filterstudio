import { ScreenshotButton } from './ScreenshotButton';
import { useId, type CSSProperties } from 'react';
import { usePreferences } from '../lib/preferences';
import type { DigitalModel } from '../lib/digital';

function Sum({ x, y }: { x: number; y: number }) {
  return <g>
    <circle className="flow-sum" cx={x} cy={y} r={13} />
    <text x={x} y={y}>+</text>
  </g>;
}

function Delay({ x, y }: { x: number; y: number }) {
  return <g>
    <rect className="flow-delay" x={x - 20} y={y - 12} width={40} height={24} rx={4} />
    <text x={x} y={y}>z⁻¹</text>
  </g>;
}

function Gain({ x, y, label, value }: { x: number; y: number; label: string; value: number }) {
  const { number, language } = usePreferences();
  const formatted = value !== 0 && Math.abs(value) < 1e-4
    ? value.toExponential(4).replace('.', language === 'de' ? ',' : '.')
    : number(value === 0 ? 0 : value, 5);
  return <g>
    <title>{`${label} = ${value}`}</title>
    <rect className="flow-gain" x={x - 53} y={y - 18} width={106} height={36} rx={5} />
    <text className="flow-symbol" x={x} y={y - 7}>{label}</text>
    <text className="flow-value" x={x} y={y + 8}>{formatted}</text>
  </g>;
}

function Wire({ d }: { d: string }) {
  return <path className="flow-wire" d={d} />;
}

// The simulator uses transposed direct form II. Each delay holds the sum
// directly below it. The feedback multipliers include their minus signs.
function Biquad({ row, index, count }: { row: number[]; index: number; count: number }) {
  const [b0, b1, b2, a1, a2] = row;
  return <>
    <text x={38} y={26}>{index ? `v${index}[n]` : 'x[n]'}</text>
    <text x={682} y={26}>{index + 1 === count ? 'y[n]' : `v${index + 1}[n]`}</text>
    <path className="flow-bus" d="M92 26 V162 M628 26 V162" />
    {[26, 94, 162].map((y, i) => <g key={y}>
      <Wire d={`M${i ? 92 : 67} ${y} H168`} />
      <Gain x={221} y={y} label={['b₀', 'b₁', 'b₂'][i]} value={[b0, b1, b2][i]} />
      <Wire d={`M274 ${y} H347`} />
      <Sum x={360} y={y} />
      {i === 0 ? <Wire d="M373 26 H651" /> : <>
        <Wire d={`M628 ${y} H552`} />
        <Gain x={499} y={y} label={i === 1 ? '−a₁' : '−a₂'} value={i === 1 ? -a1 : -a2} />
        <Wire d={`M446 ${y} H373`} />
        <Wire d={`M360 ${y - 13} v-9`} />
        <Delay x={360} y={y - 34} />
        <Wire d={`M360 ${y - 46} v-9`} />
      </>}
      {i < 2 && <><circle cx={92} cy={y} r={3.5} /><circle cx={628} cy={y} r={3.5} /></>}
    </g>)}
  </>;
}

function FirChain({ taps, index, count }: { taps: number[]; index: number; count: number }) {
  const last = taps.length - 1;
  const indices = last <= 4 ? taps.map((_, i) => i) : [0, 1, Math.floor(last / 2), last - 1, last];
  const stride = 540 / Math.max(1, indices.length - 1);
  return <>
    <text x={36} y={28}>{index ? 'v' + index + '[n]' : 'x[n]'}</text>
    <Wire d="M58 28 H90" />
    {indices.map((tap, i) => {
      const x = 90 + stride * i;
      const skipped = tap - indices[i - 1] > 1;
      const mid = x - stride / 2;
      return <g key={tap}>
        {i > 0 && <>
          <Wire d={`M${x - stride} 28 H${mid - 20}`} />
          <Delay x={mid} y={28} />
          {skipped && <text className="flow-dots" x={mid + 38} y={28}>⋯</text>}
          <Wire d={`M${mid + (skipped ? 51 : 20)} 28 H${x}`} />
          {skipped && <text className="flow-dots" x={mid} y={144}>⋯</text>}
          <Wire d={`M${x - stride + (i > 1 ? 13 : 0)} 144 ${skipped ? `H${mid - 14} M${mid + 14} 144` : ''} H${x - 13}`} />
        </>}
        {i < indices.length - 1 && <circle cx={x} cy={28} r={3.5} />}
        <Wire d={`M${x} 28 V67`} />
        <Gain x={x} y={85} label={`h[${tap}]`} value={taps[tap]} />
        <Wire d={`M${x} 103 V${i ? 131 : 144}`} />
        {i > 0 && <Sum x={x} y={144} />}
      </g>;
    })}
    <Wire d={last ? "M643 144 H666" : "M90 144 H666"} />
    <text x={689} y={144}>{index + 1 === count ? 'y[n]' : 'v' + (index + 1) + '[n]'}</text>
  </>;
}

export function DigitalFlow({ model, status, stage = 0, onStage }: {
  model: DigitalModel; status?: string; stage?: number; onStage?: (index: number) => void;
}) {
  const { t } = usePreferences();
  const id = useId().replace(/:/g, '');
  const iir = 'sections' in model;
  const sections = iir ? model.sections : model.stages;
  const index = Math.min(stage, (sections?.length ?? 1) - 1);
  const label = iir ? t('Biquad-Kaskade', 'Biquad cascade') : t('FIR-Verzögerungskette', 'FIR delay line');
  return <section className="digital-flow" aria-label={t('Signalflussgraph', 'Signal-flow graph')}>
    <div className="flow-description">
      <div className="flow-caption">
        <strong>{label}</strong>
        <ScreenshotButton name={label} scope=".digital-flow" />
      </div>
      {sections ? <>
        <span>{iir ? t('Direktform II, transponiert', 'Transposed direct form II') : sections[index].length + ' taps'}</span>
        <select aria-label={iir ? t('Biquad-Stufe', 'Biquad stage') : t('FIR-Stufe', 'FIR stage')} value={index} onChange={e => onStage?.(+e.target.value)}>
          {sections.map((_, i) => <option key={i} value={i}>{t('Stufe', 'Stage')} {i + 1} / {sections.length}</option>)}
        </select>
      </> : 'taps' in model && <span>{model.taps.length} {t('Koeffizienten', 'taps')}</span>}
      {status && <span className="live-badge">{status}</span>}
    </div>
    <div className="flow-scroll">
      {sections && <div className="cascade-strip" role="group" aria-label={iir ? t('Gesamte Biquad-Kaskade', 'Complete biquad cascade') : t('Gesamte FIR-Kaskade', 'Complete FIR cascade')}>
        <span>x[n]</span>
        {sections.map((_, i) => <button type="button" key={i} aria-pressed={i === index}
          title={t('Stufe ', 'Stage ') + (i + 1)} onClick={() => onStage?.(i)}>
          H<sub>{i + 1}</sub>
        </button>)}
        <span>y[n]</span>
      </div>}
      <svg viewBox={iir ? '0 0 720 188' : '0 0 720 172'} role="img" aria-label={label}
        style={{ '--flow-arrow': `url(#${id})` } as CSSProperties}>
        <defs>
          <marker id={id} markerWidth="5" markerHeight="5" refX="5" refY="2.5" orient="auto">
            <path d="M0 0 L5 2.5 L0 5Z" />
          </marker>
        </defs>
        {'taps' in model ? <FirChain index={index} count={sections?.length ?? 1} taps={model.stages?.[index] ?? model.taps} />
          : <Biquad row={model.sections[index]} index={index} count={model.sections.length} />}
      </svg>
    </div>
  </section>;
}
