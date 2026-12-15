import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, AudioLines, ChevronDown, Power, X } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { constantValue, type Source } from './audio';
import { SourceFields, useSourceNames, type LayerNames } from './Sources';

export function QuickSources({ sources, rate, change, layerNames, onSimulator }: {
  sources: Source[];
  rate: number;
  change: (next: Source[]) => void;
  layerNames: LayerNames;
  onSimulator?: () => void;
}) {
  const { t, number } = usePreferences();
  const names = useSourceNames();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number>();
  const source = sources.find((s) => s.id === selected) ?? sources.find((s) => s.enabled) ?? sources[0];
  const label = t('Eingangssignal', 'Input signal');
  const summary = sources.length > 1
    ? t(`${sources.length} Quellen`, `${sources.length} sources`)
    : !source.enabled ? t('Aus', 'Off')
    : source.kind === 'constant' ? names.constant + ' · ' + number(constantValue(source), 7) : names[source.kind];
  function set(patch: Partial<Source>) {
    change(sources.map((s) => s === source ? { ...s, ...patch } : s));
  }

  useLayoutEffect(() => {
    if (!open) return;
    const panel = card.current!;
    const button = trigger.current!;
    function position() {
      const anchor = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const below = height - anchor.bottom - 20;
      const above = anchor.top - 20;
      const flip = below < 300 && above > below;
      panel.style.maxHeight = Math.min(height - 24, Math.max(220, flip ? above : below)) + 'px';
      const left = Math.min(anchor.right - panel.offsetWidth, width - panel.offsetWidth - 12);
      const preferredTop = flip ? anchor.top - panel.offsetHeight - 8 : anchor.bottom + 8;
      const top = Math.min(preferredTop, height - panel.offsetHeight - 12);
      panel.style.left = Math.max(12, left) + 'px';
      panel.style.top = Math.max(12, top) + 'px';
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    observer.observe(button);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="source-trigger"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label + ' · ' + summary}
        title={label + ' · ' + summary}
      >
        <AudioLines size={16} />
        <span>{summary}</span>
        <ChevronDown size={14} />
      </button>
      <section
        id={id}
        ref={card}
        className="sim quick-sources"
        popover="auto"
        role="dialog"
        aria-label={label}
        onBeforeToggle={(event) => {
          const opening = event.newState === 'open';
          if (opening) setSelected(source.id);
          setOpen(opening);
        }}
      >
        {open && <>
          <div className="sim-row quick-source-head">
            <AudioLines size={17} />
            <strong>{label}</strong>
            <button
              className="sim-switch"
              aria-label={t('Quelle ', 'Source ') + source.id}
              aria-pressed={source.enabled}
              onClick={() => set({ enabled: !source.enabled })}
            >
              <Power size={13} />
              {source.enabled ? t('Ein', 'On') : t('Aus', 'Off')}
            </button>
            <button className="icon-button" aria-label={t('Schließen', 'Close')} popoverTarget={id} popoverTargetAction="hide">
              <X size={15} />
            </button>
          </div>
          <div className="quick-source-fields">
            {sources.length > 1 && (
              <select aria-label={t('Quelle bearbeiten', 'Edit source')} value={source.id} onChange={(e) => setSelected(+e.target.value)}>
                {sources.map((s) => (
                  <option value={s.id} key={s.id}>
                    S{s.id} · {layerNames[s.layer] || 'Layer ' + s.layer} · {names[s.kind]}{!s.enabled && t(' (aus)', ' (off)')}
                  </option>
                ))}
              </select>
            )}
            <SourceFields key={source.id} source={source} rate={rate} set={set} />
          </div>
          {onSimulator && (
            <button className="quick-source-more" onClick={() => {
              card.current?.hidePopover();
              onSimulator();
            }}>
              {t('Weitere Optionen und Analyse im Simulator', 'More options and analysis in Simulator')}
              <ArrowRight size={15} />
            </button>
          )}
        </>}
      </section>
    </>
  );
}
