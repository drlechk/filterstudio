import { compactNumber } from '../lib/digital-format';
import type { Complex } from '../lib/network';
import { biquadRoots } from '../lib/biquad';
import { usePreferences } from '../lib/preferences';
import { ScreenshotButton } from './ScreenshotButton';

type Root = Complex & { indices: number[] };
function group(points: Complex[][]) {
  const groups = new Map<string, Root>();
  points.forEach((pair, i) => pair.forEach(point => {
    const key = [point.re, point.im].join(',');
    if (!groups.has(key)) groups.set(key, { ...point, indices: [] });
    groups.get(key)!.indices.push(i);
  }));
  return Array.from(groups.values());
}

export function PoleZeroPlot({ sections, stage }: { sections: number[][]; stage: number }) {
  return <RootDiagram roots={sections.map(biquadRoots)} stage={stage} />;
}

export function RootDiagram({ roots, stage = 0, custom = false }: {
  roots: { poles: Complex[]; zeros: Complex[] }[]; stage?: number; custom?: boolean;
}) {
  const { t, number } = usePreferences();
  const suffix = custom ? 'H(z)' : 'H' + (stage + 1);
  const title = t('Pole und Nullstellen', 'Poles and zeros');
  const label = (p: Complex) => compactNumber(p.re, number) + (p.im ? (p.im < 0 ? ' − ' : ' + ') + compactNumber(Math.abs(p.im), number) + 'j' : '');
  const radius = (p: Complex) => Math.hypot(p.re, p.im);
  const radiusText = (r: number) => r !== 1 && Number(r.toPrecision(7)) === 1 ? String(r) : compactNumber(r, number);
  const largest = Math.max(0, ...roots.flatMap(r => r.poles.map(radius)));
  const scale = 116 / Math.max(1, largest, ...roots.flatMap(r => r.zeros.map(radius)));
  function marks(kind: 'poles' | 'zeros') {
    const points = group(roots.map(r => r[kind]));
    return points.sort((a, b) => Number(a.indices.includes(stage)) - Number(b.indices.includes(stage))).map((p, i) => {
      const current = p.indices.includes(stage);
      const pole = kind === 'poles';
      return <g key={i} transform={`translate(${156 + scale * p.re} ${144 - scale * p.im})`}
        color={pole ? 'var(--trace-s21)' : 'var(--trace-s11)'} opacity={current ? 1 : 0.4}>
        <title>{label(p)} · {p.indices.map(j => 'H' + (j + 1)).join(', ')}</title>
        {current && <circle r="10" fill="currentColor" opacity=".12" />}
        {pole ? <path d="M-5 -5L5 5M-5 5L5 -5" stroke="currentColor" strokeWidth="2.4" />
          : <circle r="6" stroke="currentColor" strokeWidth="2.3" fill="none" />}
        {p.indices.length > 1 && <text x={p.re < 0 ? -10 : 10} y={p.im < 0 ? 13 : -8}
          textAnchor={p.re < 0 ? 'end' : 'start'} fill="currentColor">×{p.indices.length}</text>}
      </g>;
    });
  }
  return <aside className="roots-panel">
    <div className="roots-diagram">
      <div className="detail-caption">
        <h3>{title} · {suffix}</h3>
        <ScreenshotButton name={title + ' ' + suffix} scope=".roots-diagram" />
      </div>
      <svg viewBox="0 0 312 288" role="img" aria-label={t('z-Ebene mit Einheitskreis', 'z-plane with unit circle')}>
        <circle cx="156" cy="144" r={scale} fill="var(--surface-subtle)" stroke="var(--text-faint)" />
        <circle cx="156" cy="144" r={scale / 2} fill="none" stroke="var(--border-strong)" strokeDasharray="3 4" />
        <path d="M14 144H298m-4 -3l4 3 -4 3M156 278V10m-3 4l3 -4 3 4" fill="none" stroke="var(--text-faint)" />
        <g fill="var(--text-muted)">
          <text x="284" y="133">Re</text><text x="166" y="15">Im</text>
          <text x={144 - scale} y="164">−1</text><text x={153 + scale} y="164">1</text>
          <text x="164" y={150 - scale}>j</text><text x="164" y={148 + scale}>−j</text>
          <text x="143" y="159">0</text>
        </g>
        {marks('zeros')}{marks('poles')}
      </svg>
      <div className="roots-legend"><span>× {t('Pole', 'Poles')}</span><span>○ {t('Nullstellen', 'Zeros')}</span></div>
      <p>{custom ? t('Der Kreis zeigt |z| = 1. ×m markiert mehrfache Wurzeln.', 'The circle shows |z| = 1. ×m marks repeated roots.') : t('Kräftig markiert ist die gewählte Stufe. ×m zählt gleiche Wurzeln der gesamten Kaskade.',
        'The selected stage is highlighted. ×m counts repeated roots across the cascade.')}</p>
    </div>
    <table><caption>{suffix} · {t('Koordinaten', 'Coordinates')}</caption>
      <tbody>{(['poles', 'zeros'] as const).map(kind => roots[stage][kind].map((p, i) =>
        <tr key={kind + i}>
          <th>{kind === 'poles' ? 'p' : 'z'}<sub>{i + 1}</sub></th>
          <td title={`${p.re} + (${p.im})j`}>{label(p)}</td>
          <td title={String(radius(p))}>r = {radiusText(radius(p))}</td>
        </tr>))}</tbody>
    </table>
    {custom || largest >= 1 ? <p>{largest >= 1 ? t('Pol auf oder außerhalb des Einheitskreises. Das Filter ist nicht BIBO-stabil.', 'Pole on or outside the unit circle. The filter is not BIBO stable.') : t('Das Filter ist stabil.', 'The filter is stable.')}</p> :
    <p>{t('Alle Pole liegen innerhalb des Einheitskreises. Die Kaskade ist stabil.',
      'All poles lie inside the unit circle. The cascade is stable.')}</p>}
    {roots[stage].poles.length > 0 && <strong title={String(largest)} style={largest >= 1 ? {color:'var(--danger)'} : undefined}>max |p| = {radiusText(largest)}</strong>}
  </aside>;
}
