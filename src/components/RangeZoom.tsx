import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { usePreferences } from "../lib/preferences";
import { frequencyAt, frequencyPosition, zoomSteps as steps, type FrequencyScale, type FrequencySpan } from "../lib/plot-scales";
import type { Edge } from "../lib/tolerance";

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function RangeZoom({ label, domain, view, scale = "linear", edges = [], vertical = false, minSpan = 0, format, onChange }: {
  label: string;
  domain: FrequencySpan;
  view: FrequencySpan;
  scale?: FrequencyScale;
  edges?: Edge[];
  vertical?: boolean;
  minSpan?: number;
  format: (value: number) => string;
  onChange: (view: FrequencySpan | null) => void;
}) {
  const { t } = usePreferences();
  const pan = useRef<{ id: number; anchor: number; start: number; end: number; select: typeof select } | null>(null);
  const position = (value: number) => frequencyPosition(value, domain.min, domain.max, scale) * steps;
  const valueAt = (step: number) => frequencyAt(step / steps, domain.min, domain.max, scale);
  const start = position(view.min), end = position(view.max);
  const full = view.min === domain.min && view.max === domain.max;
  function select(min: number, max: number) {
    // Limit zoom to the data resolution, including when panning on a log axis.
    const upper = Math.min(domain.max, Math.max(max, min + minSpan));
    const lower = Math.max(domain.min, Math.min(min, upper - minSpan));
    onChange(lower === domain.min && upper === domain.max ? null : { min: lower, max: upper });
  }
  const move = (lower: boolean, value: number) => {
    const min = lower ? valueAt(clamp(value, 0, end - 1)) : view.min;
    const max = lower ? view.max : valueAt(clamp(value, start + 1, steps));
    select(lower ? Math.min(min, max - minSpan) : min, max);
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
  function pointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = vertical ? (rect.bottom - event.clientY) / rect.height : (event.clientX - rect.left) / rect.width;
    return clamp(ratio, 0, 1) * steps;
  }
  function begin(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement || event.button !== 0 || !event.isPrimary) return;
    const rail = event.currentTarget;
    const at = pointer(event);
    if (at < start || at > end) {
      move(at < start, at);
      return;
    }
    // Keep the original bounds and marker positions throughout a drag.
    pan.current = { id: event.pointerId, anchor: at, start, end, select };
    rail.setPointerCapture(event.pointerId);
  }
  function slide(event: PointerEvent<HTMLDivElement>) {
    const drag = pan.current;
    if (!drag || drag.id !== event.pointerId) return;
    const cursor = pointer(event);
    const delta = cursor - drag.anchor;
    if (drag.start === 0 && drag.end === steps) {
      // Drag across the full track to select an interval in one gesture.
      const anchor = drag.anchor;
      if (Math.abs(cursor - anchor) >= 1)
        drag.select(valueAt(Math.min(anchor, cursor)), valueAt(Math.max(anchor, cursor)));
    } else {
      const shift = clamp(delta, -drag.start, steps - drag.end);
      drag.select(valueAt(drag.start + shift), valueAt(drag.end + shift));
    }
  }
  const lowerLabel = vertical ? t("Untere Pegelgrenze", "Lower level limit") : t("Untere Zoomgrenze", "Lower zoom limit");
  const upperLabel = vertical ? t("Obere Pegelgrenze", "Upper level limit") : t("Obere Zoomgrenze", "Upper zoom limit");
  const rail = (
    <div className="zoom-rail" onPointerDown={begin} onPointerMove={slide}
      onLostPointerCapture={() => { pan.current = null; }}>
      <div className="zoom-selection" style={{ left: start / steps * 100 + "%", right: (1 - end / steps) * 100 + "%" }}
        title={full ? t("Bereich aufziehen", "Drag to select a range") : t("Bereich verschieben", "Drag to pan")} />
      {edges.map(edge => <i key={edge.band + edge.index} className={edge.band}
        style={{ left: position(edge.frequency) / steps * 100 + "%" }} />)}
      {[true, false].map(lower => <input key={String(lower)} type="range"
        className={lower ? "zoom-start" : "zoom-end"}
        aria-label={lower ? lowerLabel : upperLabel}
        aria-orientation={vertical ? "vertical" : "horizontal"} aria-valuetext={format(lower ? view.min : view.max)}
        min={0} max={steps} step={1} value={lower ? start : end}
        onKeyDown={event => key(event, lower)}
        onChange={event => move(lower, +event.target.value)} />)}
    </div>
  );
  if (vertical) return <div className="level-zoom" role="group" aria-label={label}>
    <span>{format(view.max)}</span>
    <div className="level-track">{rail}</div>
    <span>{format(view.min)}</span>
    <button disabled={full} onClick={() => onChange(null)} aria-label={t("Pegelzoom zurücksetzen", "Reset level zoom")}
      title={t("Pegelzoom zurücksetzen", "Reset level zoom")}>↺</button>
  </div>;
  return <div className="frequency-zoom" role="group" aria-label={label}>
    <span>{format(view.min)}</span>
    {rail}
    <span>{format(view.max)}</span>
    <button disabled={full} onClick={() => onChange(null)} title={t("Zoom zurücksetzen", "Reset zoom")}>
      {t("Gesamt", "Full range")}
    </button>
  </div>;
}
