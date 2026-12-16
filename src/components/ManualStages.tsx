import { useState } from 'react';
import { ArrowLeft, ArrowRight, Copy, Plus, Trash2, X } from 'lucide-react';
import { maxFirOrder, maxStages, stableSection, unityStage } from '../lib/digital';
import { usePreferences } from '../lib/preferences';
import type { DigitalDesign } from '../lib/types';

function Coefficient({ name, value, save }: { name: string; value: number; save: (v: number) => void }) {
  const { t } = usePreferences();
  const [draft, setDraft] = useState<string>();
  const input = draft ?? String(value);
  const number = Number(input.trim().replace(',', '.').replace('−', '-'));
  const invalid = !input.trim() || !Number.isFinite(number) || Math.abs(number) > 1e6;
  return <label>
    {name}
    <input aria-label={name} value={input} spellCheck={false} aria-invalid={invalid}
      onFocus={e => e.target.select()} onChange={e => setDraft(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(undefined);
      }}
      onBlur={() => {
        if (invalid) return;
        setDraft(undefined);
        if (number !== value) save(number);
      }} />
    {invalid && <small role="alert">{t('Zahl von −10⁶ bis 10⁶ eingeben.', 'Enter a number from −10⁶ to 10⁶.')}</small>}
  </label>;
}

export function ManualStages({ design, stage, onStage, update, importDesign }: {
  design: DigitalDesign; stage: number; onStage: (index: number) => void;
  update: (rows: number[][]) => void; importDesign: () => void;
}) {
  const { t } = usePreferences();
  const rows = design.manual!;
  const row = rows[stage];
  const fir = design.kind === 'FIR';
  const full = rows.length >= maxStages;
  const order = rows.reduce((n, r) => n + r.length - 1, 0);
  const unstable = fir ? -1 : rows.findIndex(r => !stableSection(r));
  const [list, setList] = useState('');
  function replace(next: number[]) {
    update(rows.map((r, i) => i === stage ? next : r));
  }
  function insert(next: number[], index: number) {
    const copy = rows.slice();
    copy.splice(index, 0, next);
    update(copy);
    onStage(index);
  }
  function move(to: number) {
    const copy = rows.slice();
    copy.splice(stage, 1);
    copy.splice(to, 0, row);
    update(copy);
    onStage(to);
  }
  const action = (label: string, icon: React.ReactNode, disabled: boolean, click: () => void) =>
    <button className="icon-button" disabled={disabled} title={label} aria-label={label} onClick={click}>{icon}</button>;
  const content = list.trim().replace(/^\[|\]$/g, '').trim().replaceAll('−', '-');
  const parsed = content.split(/\s*[,;]\s*|\s+/).map(token => token ? Number(token) : NaN);
  const valid = (fir ? order - row.length + parsed.length <= maxFirOrder : parsed.length === 5)
    && parsed.every(n => Number.isFinite(n) && Math.abs(n) <= 1e6);
  return <div className="manual-stages">
    <div className="stage-actions">
      <select aria-label={t('Stufe bearbeiten', 'Edit stage')} value={stage} onChange={e => onStage(+e.target.value)}>
        {rows.map((_, i) => <option key={i} value={i}>{t('Stufe', 'Stage')} {i+1} / {rows.length}</option>)}
      </select>
      {action(t('Nach vorne', 'Move earlier'), <ArrowLeft size={15}/>, !stage, () => move(stage-1))}
      {action(t('Nach hinten', 'Move later'), <ArrowRight size={15}/>, stage === rows.length-1, () => move(stage+1))}
      {action(t('Stufe duplizieren', 'Duplicate stage'), <Copy size={15}/>, full || (fir && order + row.length - 1 > maxFirOrder),
        () => insert(row.slice(), stage+1))}
      {action(t('Stufe entfernen', 'Remove stage'), <Trash2 size={15}/>, rows.length === 1, () => {
        update(rows.filter((_, i) => i !== stage));
        onStage(Math.min(stage, rows.length - 2));
      })}
    </div>
    <button className="button secondary" disabled={full} onClick={() => insert(unityStage(design.kind), rows.length)}>
      <Plus size={15}/> {t('Stufe hinzufügen', 'Add stage')}
    </button>
    {full && <small>{t('Maximal', 'Maximum')} {maxStages} {t('Stufen', 'stages')}</small>}
    {fir && order >= maxFirOrder && <small>{t('Maximale FIR-Ordnung erreicht.', 'Maximum FIR order reached.')}</small>}
    <p>{fir ? t('h[0] wirkt direkt. Jeder weitere Tap verzögert um ein zusätzliches Sample.',
      'h[0] acts immediately. Each subsequent tap adds one sample of delay.')
      : t('a₀ = 1 · Rückkopplung mit −a₁ und −a₂.', 'a₀ = 1 · Feedback gains are −a₁ and −a₂.')}</p>
    {unstable >= 0 && <p role="alert">{t(`Stufe ${unstable+1} ist instabil. Wiedergabe dieses Entwurfs gesperrt.`,
      `Stage ${unstable+1} is unstable. Playback disabled for this design.`)}</p>}
    <div className="coefficient-inputs">
      {row.map((v, i) => <div key={i}>
        <Coefficient name={fir ? 'h[' + i + ']' : ['b0','b1','b2','a1','a2'][i]} value={v}
          save={value => replace(row.map((x, j) => i === j ? value : x))} />
        {fir && action(t(`Tap ${i} entfernen`, `Remove tap ${i}`), <X size={14}/>, row.length === 1,
          () => replace(row.filter((_, j) => j !== i)))}
      </div>)}
    </div>
    {fir && <button className="button secondary" disabled={order >= maxFirOrder} onClick={() => replace([...row, 0])}>
      <Plus size={15}/> {t('Tap hinzufügen', 'Add tap')}
    </button>}
    <details>
      <summary>{t('Koeffizienten einfügen', 'Paste coefficients')}</summary>
      <label>{fir ? 'h[0], h[1], …' : 'b0, b1, b2, a1, a2'}
        <textarea value={list} rows={3} onChange={e => setList(e.target.value)}
          placeholder={fir ? '0.5, 0.5' : '0.5, 0, 0, -0.5, 0'} />
      </label>
      <p>{t('Dezimalpunkt verwenden. Werte durch Komma oder Leerzeichen trennen.',
        'Use decimal points. Separate values with commas or spaces.')}</p>
      {list.trim() && !valid && <p role="alert">{fir
        ? t('Werte und Länge prüfen. Maximal 1024 Verzögerungen insgesamt.', 'Check values and length. At most 1024 delays in total.')
        : t('Fünf gültige Zahlen eingeben.', 'Enter five valid numbers.')}</p>}
      <button className="button secondary" disabled={!valid} onClick={() => { replace(parsed); setList(''); }}>
        {t('Stufe ersetzen', 'Replace stage')}
      </button>
    </details>
    <button className="button secondary" onClick={importDesign}>
      {t('Alle Stufen aus Parametern laden', 'Load all stages from parameters')}
    </button>
  </div>;
}
