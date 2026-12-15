import { transfer, difference } from '../lib/digital-formulas';
import { biquadRoots } from '../lib/biquad';
import { compactNumber, texNumber as value } from '../lib/digital-format';
import type { DigitalDesign } from '../lib/types';
import { bandDesign, type DigitalModel } from '../lib/digital';
import { butterworthOrder } from '../lib/digital-tolerance';
import { usePreferences } from '../lib/preferences';
import { MathView, Formula } from './MathView';
import { PoleZeroPlot } from './PoleZeroPlot';
import { FirConstruction } from './FirConstruction';
import './DigitalDetails.css';

const tex = String.raw;

function IirOrder({ design: d, count }: { design: DigitalDesign; count: number }) {
  const { t, number } = usePreferences();
  const band = bandDesign(d);
  const mask = d.tolerance;
  const calculation = mask && butterworthOrder(d.sampleRate, mask);
  // Imported filters may satisfy a mask with a different realization or order.
  const order = calculation?.order === d.order && (!band || d.bandMethod === 'butterworth') ? calculation : undefined;
  return <>
    <h3>{t('Vom Filtergrad zur Kaskade', 'From filter order to cascade')}</h3>
    {order && mask ? <>
      <p>{t('Für die Butterworth-Ordnung werden die Maskengrenzen vorverzerrt und auf einen Tiefpass abgebildet. Das Verhältnis R von Sperr- zu Durchlassgrenze des Prototyps ergibt sich aus dem engsten Übergang.',
        'For the Butterworth order, the mask edges are prewarped and mapped to a low-pass prototype. The tightest transition determines the prototype stopband-to-passband ratio R.')}</p>
      <Formula latex={tex`\Omega(f)=\tan(\pi f/f_s),\quad R\approx ${value(order.ratio)}`} />
      <Formula latex={tex`A_p=${value(mask.passbandLoss)}\,\mathrm{dB},\quad A_s=${value(mask.stopbandLoss)}\,\mathrm{dB}`} />
      <Formula latex={tex`n_*=\frac{\log\!\big((10^{A_s/10}-1)/(10^{A_p/10}-1)\big)}{2\log R}\approx ${value(order.required)}`} />
      <p>{band
        ? t(`Aufgerundet ergibt sich der Prototypgrad ${count}. Die Bandtransformation verdoppelt ihn auf N = ${d.order}.`,
          `Rounding up gives prototype order ${count}. The band transformation doubles it to N = ${d.order}.`)
        : t(`Die kleinste unterstützte gerade Ordnung ab ${number(order.required, 6)} ist N = ${d.order}.`,
          `The smallest supported even order at or above ${number(order.required, 6)} is N = ${d.order}.`)}</p>
    </> : <p>{band && d.bandMethod !== 'butterworth'
      ? t(`Für die vorgegebene Ordnung ${d.order} wird dieselbe Stufe ${count}-mal verwendet. Ihre Bandbreite ist so angepasst, dass die gesamte Kaskade an beiden Grenzfrequenzen die halbe Leistung überträgt.`,
        `For the specified order ${d.order}, the same section is used ${count} times. Its bandwidth is adjusted so the cascade reaches half power at both edges.`)
      : band
        ? t(`Bei der Bandtransformation verdoppelt sich der Butterworth-Prototypgrad ${count} zur vorgegebenen Ordnung N = ${d.order}.`,
          `The band transformation doubles Butterworth prototype order ${count} to the specified order N = ${d.order}.`)
        : t(`Die vorgegebene Butterworth-Ordnung N = ${d.order} legt die Anzahl der Pole fest.`,
          `The specified Butterworth order N = ${d.order} determines the number of poles.`)}</p>}
    <p>{t('Bei reellen Koeffizienten treten komplexe Wurzeln paarweise konjugiert auf. Jedes Paar ergibt einen reellen quadratischen Faktor. Auch zwei reelle Wurzeln lassen sich zusammenfassen. Ein Biquad enthält zwei Pole und zwei Nullstellen.',
      'With real coefficients, complex roots occur in conjugate pairs. Each pair forms a real quadratic factor. Two real roots can also be paired. Each biquad contains two poles and two zeros.')}</p>
    <Formula latex={tex`(1-pz^{-1})(1-\bar p z^{-1})=1-2\operatorname{Re}(p)z^{-1}+|p|^2z^{-2}`} />
  </>;
}

type Props = {
  design: DigitalDesign;
  model: DigitalModel;
  status?: string;
  stage: number;
  onStage: (index: number) => void;
};

export function DigitalDetails({ design, model, stage, onStage, status }: Props) {
  const { t } = usePreferences();
  if ('taps' in model) return <FirConstruction design={design} taps={model.taps} status={status} />;
  const { sections } = model;
  const count = sections.length;
  const product = sections.map((_, i) => `H_{${i + 1}}(z)`).join(tex`\,`);
  return <section className="digital-details">
    <div className="detail-caption">
      <h2>{t('Biquad-Kaskade', 'Biquad cascade')}{status && ' · ' + status}</h2>
      <strong>N = {count * 2} · {count} {count === 1 ? 'Biquad' : 'Biquads'}</strong>
    </div>
    <div className="cascade-grid">
      <div>
        <h3>{t('Gesamtübertragungsfunktion', 'Overall transfer function')}</h3>
        <p>{t('Jede Stufe hat Grad zwei. In Reihe addieren sich die Grade und die Übertragungsfunktionen werden multipliziert.',
          'Each stage has order two. In series the orders add and the transfer functions multiply.')}</p>
        <Formula latex={tex`K=\frac{N}{2}=\frac{${count * 2}}{2}=${count},\qquad H(z)=\prod_{k=1}^{${count}}H_k(z)`} />
        <div className="biquad-list" role="group" aria-label={t('Übertragungsfunktionen der Stufen', 'Stage transfer functions')}>
          {sections.map((row, i) => <button key={i} type="button" aria-pressed={i === stage}
            aria-label={t(`Biquad ${i + 1} auswählen`, `Select biquad ${i + 1}`)}
            onClick={() => onStage(i)}>
            <Formula latex={transfer(row, i)} />
          </button>)}
        </div>
        <p>{t('Wähle eine Stufe für Signalfluss, Pole und Gleichung. Die Anzeige ist gerundet. Alle Rechenwerte stehen unter Koeffizienten.',
          'Select a stage for its signal flow, roots and equation. Values shown are rounded. See Coefficients for full precision.')}</p>
        <details className="order-guide" open><summary>{t('Wie ergibt sich die Ordnung?', 'How is the order determined?')}</summary>
          <IirOrder design={design} count={count} />
        </details>
      </div>
      <PoleZeroPlot sections={sections} stage={stage} />
    </div>
    <MathView title={t('Wurzeln der gewählten Stufe', 'Roots of the selected stage') + ' · H' + (stage + 1)}
      description={t('Multipliziere Zähler und Nenner mit z². Die Nullstellen des Zählers ergeben die Kreise im Diagramm, die Nullstellen des Nenners die Pole (Kreuze).',
        'Multiply both polynomials by z². The numerator roots give the circles in the plot. The denominator roots give the poles (crosses).')}
      latex={tex`p_{1,2}=\frac{-a_1\pm\sqrt{a_1^2-4a_2}}{2},\qquad z_{1,2}=\frac{-b_1\pm\sqrt{b_1^2-4b_0b_2}}{2b_0}`} />
    <MathView title={t('Gesamtes H(z) in Faktorform', 'Full H(z) in factored form')}
      description={t('Für die Berechnung bleiben die Faktoren getrennt. Das vermeidet die empfindliche Auswertung eines Polynoms hohen Grades.',
        'The implementation keeps the factors separate to avoid evaluating a numerically sensitive high-order polynomial.')}
      latex={tex`\begin{aligned}H(z)&=${product}\\H_k(z)&=\frac{b_{0,k}+b_{1,k}z^{-1}+b_{2,k}z^{-2}}{1+a_{1,k}z^{-1}+a_{2,k}z^{-2}}\end{aligned}`} />
    <MathView title={t('Differenzengleichung', 'Difference equation') + ' · H' + (stage + 1)}
      description={t('v₀ = x ist der Eingang. Der Ausgang jeder Stufe speist die nächste. Die letzte Stufe liefert y. Die Rückkopplung hat die Vorzeichen −a₁ und −a₂.',
        'The input is v₀ = x. Each output feeds the next stage. The last stage produces y. The feedback gains are −a₁ and −a₂.')}
      latex={tex`\begin{aligned}v_k[n]&=\sum_{i=0}^2 b_{i,k}\,v_{k-1}[n-i]-\sum_{i=1}^2 a_{i,k}\,v_k[n-i]\\${difference(sections[stage], stage, count)}\end{aligned}`} />
  </section>;
}

export function BiquadTable({ sections, stage, onStage }: Pick<Props, 'stage' | 'onStage'> & { sections: number[][] }) {
  const { t, number } = usePreferences();
  return <div className="biquad-table">
    <table>
      <thead><tr>
        <th>{t('Stufe', 'Stage')}</th>
        <th>{t('Zähler', 'Numerator')}</th><th>{t('Nenner', 'Denominator')}</th>
        <th>{t('Pole', 'Poles')}</th><th>{t('Nullstellen', 'Zeros')}</th>
      </tr></thead>
      <tbody>{sections.map((row, i) => {
        const { poles, zeros } = biquadRoots(row);
        return <tr key={i} className={stage === i ? 'selected' : undefined}>
          <th><button type="button" onClick={() => onStage(i)} title={t('Zur Übertragungsfunktion', 'View transfer function')}>
            H<sub>{i + 1}</sub> ↗
          </button></th>
          {[row.slice(0, 3), row.slice(3)].map((values, j) => <td key={j}>
            {values.map((v, k) => <div key={k}>
              <b>{j ? 'a' : 'b'}<sub>{k + j}</sub></b> {v}
            </div>)}
          </td>)}
          {[poles, zeros].map((pair, j) => <td key={j}>{pair.map(({ re, im }, k) =>
            <div key={k} title={`${re} + (${im})j`}>{compactNumber(re, number)}
              {im !== 0 && (im < 0 ? ' − ' : ' + ') + compactNumber(Math.abs(im), number) + 'j'}
            </div>)}</td>)}
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
