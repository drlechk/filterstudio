import { compactNumber, texNumber } from '../lib/digital-format';
import { useMemo, useState, useRef, useEffect } from 'react';
import { firKernel } from '../lib/digital';
import type { DigitalDesign } from '../lib/types';
import { usePreferences } from '../lib/preferences';
import { Formula, MathView } from './MathView';
import { ScreenshotButton } from './ScreenshotButton';

const tex = String.raw;
const windows = {
  Hann: tex`0.5+0.5\cos\theta`,
  Hamming: tex`0.54+0.46\cos\theta`,
  Blackman: tex`0.42+0.5\cos\theta+0.08\cos(2\theta)`,
};

function idealFormula(d: DigitalDesign) {
  const low = (f: number) => `g_{${texNumber(f)}}(m)`;
  const a = low(d.cutoff), b = low(d.upper);
  return {
    lowpass: a, highpass: tex`\delta[m]-${a}`,
    bandpass: `${b}-${a}`, bandstop: tex`\delta[m]-${b}+${a}`,
  }[d.response];
}

export function Sequence({ values, title, symbol, color, index, select, width }: {
  width: number; values: number[]; title: string; symbol: string; color: string; index: number; select: (n: number) => void;
}) {
  const { number } = usePreferences();
  const last = values.length - 1;
  const left = 64, span = width - left - 32;
  const { hi, lo, ticks, stems, dots, baseline, y } = useMemo(() => {
    const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
    const y = (v: number) => 112 - (v - lo) / (hi - lo || 1) * 96;
    const mid = Math.floor(last / 2);
    const ticks = Array.from(new Set([0, Math.round(mid / 2), mid, Math.round(1.5 * mid), last]));
    const points = values.map((v, i) => `M${(left + span * i / last).toFixed(2)} ${y(v).toFixed(2)}`);
    const baseline = y(0);
    const stems = points.map(p => p + 'V' + baseline.toFixed(2)).join('');
    const dots = points.map(p => p + 'h0.01').join('');
    return { hi, lo, ticks, stems, dots, baseline, y };
  }, [values, last, span]);
  const x = (n: number) => left + span * n / last;
  function point(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = ((event.clientX - rect.left) / rect.width * width - left) / span;
    select(Math.round(Math.min(1, Math.max(0, relative)) * last));
  }
  return <section className="sequence-plot">
    <div className="detail-caption">
      <h3 style={{ color }}>{title}</h3>
      <output title={String(values[index])}>{symbol}[{index}] = {compactNumber(values[index], number)}</output>
      <ScreenshotButton name={title} scope=".sequence-plot" />
    </div>
    <svg viewBox={`0 0 ${width} 140`} role="img" aria-label={title}
      onPointerMove={event => { if (event.pointerType === 'mouse') point(event); }} onClick={point}>
      {ticks.map(n => <g key={n}>
        <path d={`M${x(n)} 12V116`} stroke="var(--plot-grid)" strokeDasharray="3 4" />
        <text x={x(n)} y="133" textAnchor="middle">{n}</text>
      </g>)}
      <text x={width - 10} y="133">n</text>
      {[hi, lo].map((v, i) => <g key={i}>
        <text x="58" y={y(v) + 4} textAnchor="end">{compactNumber(Math.abs(v) < 1e-14 ? 0 : v, number, 3)}</text>
        <path d={`M${left} ${y(v)}H${x(last)}`} stroke="var(--plot-grid)" strokeDasharray="3 4" />
      </g>)}
      <path d={`M${left} ${baseline}H${x(last)}`} stroke="var(--text-faint)" />
      <path stroke={color} strokeWidth={last > 340 ? 1 : 1.5} d={stems} />
      <path fill="none" stroke={color} strokeLinecap="round" strokeWidth={Math.min(5, span / last * 0.85)} d={dots} />
      <path d={`M${x(index)} 8V118`} stroke="var(--text)" strokeDasharray="4 3" />
      <circle cx={x(index)} cy={y(values[index])} r="4.3" fill={color} stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  </section>;
}

export function FirConstruction({ design: d, taps, status }: { design: DigitalDesign; taps: number[]; status?: string }) {
  const { t, number } = usePreferences();
  const [offset, setOffset] = useState(0);
  const { ideal, window, norm, m, reference } = useMemo(() => {
    const kernel = firKernel(d);
    const ideal = taps.map((_, n) => kernel.ideal(n));
    const window = taps.map((_, n) => kernel.window(n));
    return { ideal, window, norm: kernel.norm(ideal.map((v, i) => v * window[i])), m: kernel.m, reference: kernel.reference };
  }, [d, taps]);
  const index = Math.max(0, Math.min(m * 2, m + offset));
  const select = (n: number) => setOffset(n - m);
  const stack = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(756);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.min(900, Math.max(360, Math.round(entry.contentRect.width - 24))));
    });
    observer.observe(stack.current!);
    return () => observer.disconnect();
  }, []);
  const marker = { index, select, width };
  return <section className="digital-details">
    <div className="detail-caption">
      <h2>{t('Vom idealen Filter zu h[n]', 'From ideal filter to h[n]')}{status && ' · ' + status}</h2>
      <strong>N = {2 * m} · {taps.length} Taps · {d.window}</strong>
    </div>
    <p>{d.tolerance
      ? t('Die Grenzfrequenzen liegen in der Mitte der Übergänge. Mit diesem Fenster ist dies die erste geprüfte ungerade Länge, die die Maske erfüllt.',
        'Cutoffs lie at transition midpoints. With this window this is the first tested odd length to satisfy the mask.')
      : t('Die eingestellte Länge L legt den Grad N = L − 1 fest.', 'The selected length L sets the order N = L − 1.')}
      {' '}{t(`Die Symmetrie um M = ${m} ergibt eine Gruppenlaufzeit von ${m} Abtastschritten.`,
        `Symmetry around M = ${m} gives a group delay of ${m} samples.`)}</p>
    <label className="sample-index">
      {t('Abtastwert', 'Sample')} n
      <input type="range" min={0} max={2 * m} value={index} onChange={event => select(+event.target.value)} />
      <output>{index}</output>
    </label>
    <div className="sequence-stack" ref={stack}>
      <Sequence title={t('Ideale Impulsantwort · Ausschnitt', 'Ideal impulse response · excerpt')} values={ideal}
        color="var(--trace-s11)" symbol="hᵢ" {...marker} />
      <Sequence title={d.window + t('-Fenster', ' window')} values={window} color="var(--trace-s22)" symbol="w" {...marker} />
      <Sequence title={t('Normierte Impulsantwort', 'Normalized impulse response')} values={taps}
        color="var(--trace-s21)" symbol="h" {...marker} />
    </div>
    <div className="sample-equation">
      <strong>h[{index}] = hᵢ[{index}] · w[{index}] / C</strong>
      <span>{compactNumber(ideal[index], number)} × {compactNumber(window[index], number)} / {compactNumber(norm, number)} ≈ {compactNumber(taps[index], number)}</span>
    </div>
    <MathView title={t('Ideale Impulsantwort und Fensterung', 'Ideal impulse response and windowing')}
      description={t('g ist die ideale Tiefpassantwort für die Frequenz f in Hz. δ ist der Einheitsimpuls. Das Fenster begrenzt den unendlich langen Verlauf auf L Werte.',
        'g is the ideal low-pass response for frequency f in Hz. δ is the unit impulse. The window limits the infinite response to L samples.')}
      latex={tex`\begin{aligned}
        m&=n-${m},\quad f_s=${texNumber(d.sampleRate)}\,\mathrm{Hz}\\
        g_f(m)&=\begin{cases}\sin(2\pi fm/f_s)/(\pi m)&m\ne0\\2f/f_s&m=0\end{cases}\\
        h_i[n]&=${idealFormula(d)}\\
        w[n]&=${windows[d.window]},\qquad \theta=\pi m/${m}
      \end{aligned}`} />
    <h3 className="normalization-title">{t('Normierung im Durchlassbereich', 'Passband normalization')}</h3>
    <p>{t(`Damit der Betrag bei ${number(reference, 8)} Hz eins ist, wird durch den Verstärkungsfaktor C geteilt.`,
      `Divide by gain C to get unit magnitude at ${number(reference, 8)} Hz.`)}</p>
    <Formula latex={tex`C=\sum_{k=0}^{${2 * m}} h_i[k]\,w[k]\cos(2\pi f_\mathrm{ref}(k-${m})/f_s)\approx ${texNumber(norm)}`} />
    <MathView title={t('Übertragungsfunktion und Differenzengleichung', 'Transfer function and difference equation')}
      latex={tex`h[n]=\frac{h_i[n]w[n]}{C},\quad H(z)=\sum_{k=0}^{${2 * m}}h[k]z^{-k},\quad y[n]=\sum_{k=0}^{${2 * m}}h[k]x[n-k]`} />
  </section>;
}
