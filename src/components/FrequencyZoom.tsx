import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { usePreferences } from "../lib/preferences";
import { frequencyAt, frequencyPosition, zoomSteps as steps, type FrequencyScale, type FrequencySpan } from "../lib/plot-scales";
import type { Edge } from "../lib/tolerance";

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function FrequencyZoom({ label, domain, view, scale, edges, format, onChange }: {
  label: string;
  domain: FrequencySpan;
  view: FrequencySpan;
  scale: FrequencyScale;
  edges: Edge[];
  format: (hz: number) => string;
  onChange: (view: FrequencySpan | null) => void;
}) {
  const { t } = usePreferences();
  const pan = useRef<{ id: number; x: number; start: number; end: number } | null>(null);
  const position = (hz: number) => frequencyPosition(hz, domain.min, domain.max, scale) * steps;
  const frequency = (step: number) => frequencyAt(step / steps, domain.min, domain.max, scale);
  const start = position(view.min), end = position(view.max);
  const full = start === 0 && end === steps;
  const move = (lower: boolean, value: number) => {
    const min = lower ? frequency(clamp(value, 0, end - 1)) : view.min;
    const max = lower ? view.max : frequency(clamp(value, start + 1, steps));
    onChange(min === domain.min && max === domain.max ? null : { min, max });
  };
  function key(event: KeyboardEvent<HTMLInputElement>, lower: boolean) {
    const increment = event.shiftKey ? 1 : 100;
    const delta: Record<string, number> = {
      ArrowLeft: -increment, ArrowDown: -increment, ArrowRight: increment, ArrowUp: increment,
      PageDown: -5000, PageUp: 5000,
    };
    if (event.key in delta) {
      event.preventDefault();
      move(lower, (lower ? start : end) + delta[event.key]);
    }
  }
  function begin(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement || event.button !== 0 || !event.isPrimary) return;
    const rail = event.currentTarget;
    const rect = rail.getBoundingClientRect();
    const at = (event.clientX - rect.left) / rect.width * steps;
    if (at < start || at > end) {
      move(at < start, at);
      return;
    }
    pan.current = { id: event.pointerId, x: event.clientX, start, end };
    rail.setPointerCapture(event.pointerId);
  }
  function slide(event: PointerEvent<HTMLDivElement>) {
    const drag = pan.current;
    if (!drag || drag.id !== event.pointerId) return;
    const width = event.currentTarget.getBoundingClientRect().width;
    const delta = (event.clientX - drag.x) / width * steps;
    if (drag.start === 0 && drag.end === steps) {
      // Drag across the full track to select an interval in one gesture.
      const anchor = (drag.x - event.currentTarget.getBoundingClientRect().left) / width * steps;
      const cursor = clamp(anchor + delta, 0, steps);
      if (Math.abs(cursor - anchor) >= 1)
        onChange({ min: frequency(Math.min(anchor, cursor)), max: frequency(Math.max(anchor, cursor)) });
    } else {
      const shift = clamp(delta, -drag.start, steps - drag.end);
      onChange({ min: frequency(drag.start + shift), max: frequency(drag.end + shift) });
    }
  }
  return <div className="frequency-zoom" role="group" aria-label={label}>
    <span>{format(view.min)}</span>
    <div className="zoom-rail" onPointerDown={begin} onPointerMove={slide}
      onLostPointerCapture={() => { pan.current = null; }}>
      <div className="zoom-selection" style={{ left: start / steps * 100 + "%", right: (1 - end / steps) * 100 + "%" }}
        title={full ? t("Bereich aufziehen", "Drag to select a range") : t("Bereich verschieben", "Drag to pan")} />
      {edges.map(edge => <i key={edge.band + edge.index} className={edge.band}
        style={{ left: position(edge.frequency) / steps * 100 + "%" }} />)}
      {[true, false].map(lower => <input key={String(lower)} type="range"
        className={lower ? "zoom-start" : "zoom-end"}
        aria-label={lower ? t("Untere Zoomgrenze", "Lower zoom limit") : t("Obere Zoomgrenze", "Upper zoom limit")}
        aria-valuetext={format(lower ? view.min : view.max)}
        min={0} max={steps} step={1} value={lower ? start : end}
        onKeyDown={event => key(event, lower)}
        onChange={event => move(lower, +event.target.value)} />)}
    </div>
    <span>{format(view.max)}</span>
    <button disabled={full} onClick={() => onChange(null)} title={t("Zoom zurücksetzen", "Reset zoom")}>
      {t("Gesamt", "Full range")}
    </button>
  </div>;
}
