import { ScreenshotButton } from './ScreenshotButton';
import { MIN_PASSBAND_RIPPLE, MAX_PASSBAND_RIPPLE } from "../lib/filter-limits";
import { validPhase, phaseValues, phaseAxis } from "../lib/phase";
import { useId, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  decibels,
  magnitude,
  formatEngineering,
  type Complex,
} from "../lib/network";
import { usePreferences } from "../lib/preferences";
import { digitalMaskLimit } from "../lib/digital-tolerance";
import { isBandResponse } from "../lib/frequency";
import {
  moveToleranceEdge,
  toleranceEdges,
  toleranceFrequencySpan,
  toleranceRegions,
  type Edge,
  type ToleranceDesign,
} from "../lib/tolerance";
import type { ToleranceSpec } from "../lib/types";
import { toleranceIssueLabels } from "./ToleranceControls";
import { attenuationAt, attenuationDb, attenuationPosition, attenuationValue, frequencyAt, frequencyPosition, frequencyTicks, linearTicks, lossRange, visibleFrequencySpan, type FrequencySpan } from "../lib/plot-scales";
import { RangeZoom } from "./RangeZoom";
import { PlotScaleControls, type PlotScaleProps } from "./PlotScaleControls";

type Response = { fRef?: number; evaluate: (f: number) => { s21: Complex } };

type Drag = {
  edge?: Edge;
  loss?: "passbandLoss" | "stopbandLoss";
  min: number;
  max: number;
  maximumLoss: number;
  lossHeight: number;
  separateHandles: boolean;
};

export function TolerancePlot({
  spec,
  design,
  nyquist,
  applied,
  live,
  liveBand,
  preview,
  previewError,
  actual,
  onChange,
  normalized,
  onNormalizedChange: setNormalized,
  showActual,
  onShowActualChange: setShowActual,
  ...scales
}: {
  spec: ToleranceSpec;
  design?: ToleranceDesign;
  nyquist?: number;
  applied?: boolean;
  live?: boolean;
  liveBand?: { lower: number; upper: number };
  preview: Response | null;
  previewError: string | null;
  actual: Response | null;
  onChange: (spec: ToleranceSpec) => void;
  normalized: boolean;
  onNormalizedChange: (value: boolean) => void;
  showActual: boolean;
  onShowActualChange: (value: boolean) => void;
} & PlotScaleProps) {
  const { t, language, number, translate } = usePreferences();
  const { frequencyScale, magnitudeScale, phaseMode = "unwrapped" } = scales;
  const [drag, setDrag] = useState<Drag | null>(null),
    [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null),
    id = useId().replace(/:/g, "");
  const edges = toleranceEdges(spec);
  const limit = nyquist ? digitalMaskLimit(2 * nyquist) : 1e12;
  const [zoom, setZoom] = useState<(FrequencySpan & { liveRef?: number }) | null>(null);
  const domain = nyquist ? {
    min: frequencyScale === "linear" ? 0 : edges[0].frequency / 2,
    max: nyquist,
  } : toleranceFrequencySpan(edges, liveBand);
  // A deliberate zoom can inspect any detail. Only widen it when further
  // tuning would move a cutoff or band edge outside the selected interval.
  const follow = zoom && liveBand && zoom.liveRef !== actual?.fRef;
  const view = visibleFrequencySpan(domain, follow ? {
    min: liveBand.lower < zoom.min ? liveBand.lower / 2 : zoom.min,
    max: liveBand.upper > zoom.max ? liveBand.upper * 2 : zoom.max,
  } : zoom, frequencyScale);
  const { min, max } = drag ?? view;
  const zoomed = view.min > domain.min || view.max < domain.max;
  const visibleEdges = edges.filter(edge => edge.frequency >= min && edge.frequency <= max);
  const currentLabel = live ? t("Live-Abstimmung", "Live tuning") : nyquist ? t("Aktueller Filter", "Current filter") : t("Aktuelle Schaltung", "Current circuit");
  const reference = isBandResponse(spec.response)
    ? Math.sqrt(spec.passband[0] * spec.passband[1])
    : spec.passband[0];
  const width = 820,
    height = 340,
    left = magnitudeScale === "linear" ? 90 : 65,
    right = 20,
    top = 42,
    bottom = 50;
  const plotW = width - left - right,
    plotH = height - top - bottom;
  const x = (f: number) =>
    left + frequencyPosition(Math.max(min, Math.min(max, f)), min, max, frequencyScale) * plotW;
  const lossText = (loss: number) => magnitudeScale === "db" ? `${number(loss)} dB` : `${number(attenuationValue(loss, "linear"), 5)}×`;
  const readLoss = (response: Response, f: number) => {
    const value = response.evaluate(f).s21;
    return magnitudeScale === "db" ? `${number(-decibels(value, -Infinity), 5)} dB` : `${number(1 / magnitude(value), 6)}×`;
  };
  const digits = Math.max(4, Math.ceil(Math.log10(max / (max - min))) + 2);
  const engineering = (v: number, precision = digits) =>
    formatEngineering(v, "Hz", precision, language === "de" ? "de-DE" : "en-US");
  const tickLabel = (f: number) => normalized ? number(f / reference, digits) : engineering(f);
  const zoomControl = (label: string) => (
    <RangeZoom label={label} domain={domain} view={view} scale={frequencyScale} edges={edges}
      format={f => normalized ? "Ω " + number(f / reference, 8) : engineering(f, 8)}
      onChange={next => {
        setHover(null);
        setZoom(next && { ...next, liveRef: liveBand ? actual?.fRef : undefined });
      }} />
  );
  const regions = toleranceRegions(spec, min, max);
  const samples = useMemo(() => {
    const frequencies: number[] = [];
    function sampleRange(from: number, to: number, until = Infinity) {
      for (let i = 0; i <= 700; i++) {
        const f = frequencyAt(i / 700, from, to, frequencyScale);
        if (f >= until) break;
        frequencies.push(f);
      }
      if (nyquist && frequencyScale === "log") {
        // Retain enough high-frequency samples for long, linear-phase FIR filters.
        for (let i = 1; i < 1024; i++) {
          const f = from + i * (to - from) / 1024;
          if (f >= until) break;
          frequencies.push(f);
        }
      }
    }
    // Unwrap from the same origin when zoomed, then discard the prefix.
    // Only the visible samples contribute to plot limits and cursor readouts.
    const origin = phaseMode === "unwrapped" ? Math.min(domain.min, min) : min;
    if (origin < min) sampleRange(origin, domain.max, min);
    sampleRange(min, max);
    const markers = [...spec.passband, ...spec.stopband, preview?.fRef, showActual ? actual?.fRef : undefined,
      liveBand?.lower, liveBand?.upper];
    for (const f of markers) if (f !== undefined && f >= origin && f <= max) frequencies.push(f);
    const sorted = [...new Set(frequencies)].sort((a, b) => a - b);
    const raw = sorted.map((f) => {
      const proposed = preview?.evaluate(f).s21;
      const current = showActual ? actual?.evaluate(f).s21 : undefined;
      return {
        f,
        proposed: proposed ? -decibels(proposed, -Infinity) : null,
        actual: current ? -decibels(current, -Infinity) : null,
        proposedPhase: validPhase(proposed),
        actualPhase: validPhase(current),
      };
    });
    const proposed = phaseValues(raw.map(sample => sample.proposedPhase), phaseMode);
    const current = phaseValues(raw.map(sample => sample.actualPhase), phaseMode);
    return raw.map((sample, i) => ({ ...sample, proposedPhase: proposed[i], actualPhase: current[i] }))
      .filter(sample => sample.f >= min);
  }, [min, max, domain.min, domain.max, nyquist, preview, actual, showActual, liveBand?.lower, liveBand?.upper,
    spec.passband, spec.stopband, frequencyScale, phaseMode]);
  const losses = samples.flatMap(sample => [sample.proposed, sample.actual]);
  const range = lossRange(magnitudeScale === "db" ? losses : [], spec.stopbandLoss + 20);
  // A moving loss handle must keep the same pointer-to-dB mapping until release.
  const maximumLoss = drag?.loss ? drag.maximumLoss : range.maximum;
  const padding = losses.some(loss => loss !== null && loss <= 1) ? 6 : 0;
  const lossHeight = drag?.loss ? drag.lossHeight : (plotH - padding) / (1 - range.minimum / maximumLoss);
  const y = (loss: number) => loss === Infinity && magnitudeScale === "db" ? top + 1.5
    : top + lossHeight * (1 - attenuationPosition(magnitudeScale === "db" ? loss : Math.min(loss, 160), maximumLoss, magnitudeScale));
  const yTicks = magnitudeScale === "db" ? linearTicks(0, maximumLoss, 8)
    : [...new Set([1, ...linearTicks(1, attenuationValue(maximumLoss, "linear"))])];
  const axis = phaseAxis(samples.flatMap(sample => [sample.proposedPhase, sample.actualPhase]), phaseMode);
  const phaseY = (value: number) => top + plotH * (axis.upper - value) / (axis.upper - axis.lower);
  const path = (key: "proposed" | "actual" | "proposedPhase" | "actualPhase", ordinate = y, wrapPhase = false) =>
    samples
      .map((sample, i) => {
        const value = sample[key], previous = samples[i - 1]?.[key];
        if (value === null || Number.isNaN(value) || value === -Infinity) return "";
        const move = previous == null || Number.isNaN(previous) || previous === -Infinity
          || (wrapPhase && phaseMode === "wrapped" && Math.abs(value - previous) > 180);
        return `${move ? "M" : "L"}${x(sample.f).toFixed(2)},${ordinate(value).toFixed(2)}`;
      })
      .join(" ");
  const tickReference = normalized ? reference : 1;
  const visibleTicks = frequencyTicks(min / tickReference, max / tickReference, frequencyScale).map(tick => tick * tickReference);
  const frequencyAxisLabel = normalized
    ? `Ω = f / f_ref · f_ref = ${engineering(reference)} · ${frequencyScale === "log" ? t("logarithmisch", "logarithmic") : "linear"}`
    : frequencyScale === "log" ? t("Frequenz f · logarithmisch", "Frequency f · logarithmic") : t("Frequenz f · linear", "Frequency f · linear");
  const hoveredSample = hover === null ? null : samples.reduce((nearest, sample) =>
    Math.abs(frequencyPosition(sample.f, min, max, frequencyScale) - frequencyPosition(hover, min, max, frequencyScale))
      < Math.abs(frequencyPosition(nearest.f, min, max, frequencyScale) - frequencyPosition(hover, min, max, frequencyScale)) ? sample : nearest);
  const beginDrag = (
    event: PointerEvent<SVGGElement>,
    handle: Pick<Drag, "edge" | "loss">,
  ) => {
    event.preventDefault();
    svg.current?.setPointerCapture(event.pointerId);
    setDrag({ ...handle, min, max, maximumLoss, lossHeight, separateHandles: closeLossHandles });
  };
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect(),
      scale = Math.min(rect.width / width, rect.height / height);
    return {
      x: (event.clientX - rect.left - (rect.width - width * scale) / 2) / scale,
      y:
        (event.clientY - rect.top - (rect.height - height * scale) / 2) / scale,
    };
  };
  const finishDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    setDrag(null);
  };
  const closeLossHandles = drag?.loss ? drag.separateHandles : y(spec.passbandLoss) - y(spec.stopbandLoss) < 16;
  return (
    <div className="tolerance-content">
      <div className="response-heading">
        <div>
          <h2>
            {t("Toleranzmaske und Dämpfungsverlauf", "Tolerance mask and attenuation response")}
          </h2>
          <p>
            {t(
              "Grenzen verschieben und den zulässigen Dämpfungsverlauf festlegen.",
              "Move the boundaries to specify the allowed attenuation response.",
            )}
          </p>
        </div>
        <div
          className="segmented tolerance-axis"
          aria-label={t("Frequenzachse", "Frequency axis")}
        >
          <button
            className={!normalized ? "active" : ""}
            aria-pressed={!normalized}
            onClick={() => setNormalized(false)}
          >
            f / Hz
          </button>
          <button
            className={normalized ? "active" : ""}
            aria-pressed={normalized}
            onClick={() => setNormalized(true)}
          >
            Ω = f/fᵣₑ𝒻
          </button>
        </div>
      </div>
      <PlotScaleControls {...scales} quantity="attenuation" />
      <div className="plot-capture">
      <div className="tolerance-legend">
        <span>
          <i className="mask-swatch" />
          {t("Schraffiert: unzulässig", "Hatched: forbidden")}
        </span>
        <span>
          <i className="preview-swatch" />
          {t("Vorschau des Entwurfs", "Design preview")}
        </span>
        {(!nyquist || actual) && <label>
          <input
            type="checkbox"
            checked={showActual}
            onChange={(e) => setShowActual(e.target.checked)}
          />
          {showActual && actual && <i className="actual-swatch" />}
          {live ? t("Live-Abstimmung vergleichen", "Compare live tuning") : nyquist ? t("Aktuellen Filter vergleichen", "Compare current filter") : t("Aktuelle Schaltung vergleichen", "Compare current circuit")}
        </label>}
        <ScreenshotButton name={t('Toleranzmaske', 'Tolerance mask')} />
      </div>
      <svg
        ref={svg}
        className="tolerance-plot"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={t(
          `Interaktive Toleranzmaske: Dämpfung ${magnitudeScale === "db" ? "in dB" : "als linearer Faktor"} über ${frequencyScale === "log" ? "logarithmischer" : "linearer"} Frequenz`,
          `Interactive tolerance mask: attenuation ${magnitudeScale === "db" ? "in dB" : "as a linear factor"} versus ${frequencyScale === "log" ? "logarithmic" : "linear"} frequency`,
        )}
        onPointerMove={(event) => {
          const p = point(event),
            ratio = Math.max(0, Math.min(1, (p.x - left) / plotW));
          const frequency = frequencyAt(ratio, min, max, frequencyScale);
          if (drag?.edge)
            onChange(
              moveToleranceEdge(
                spec,
                drag.edge.band,
                drag.edge.index,
                frequency,
                limit,
              ),
            );
          else if (drag?.loss) {
            const low = drag.loss === "passbandLoss" ? MIN_PASSBAND_RIPPLE : 20,
              high = drag.loss === "passbandLoss" ? MAX_PASSBAND_RIPPLE : 80;
            const raw = attenuationAt((top + lossHeight - p.y) / lossHeight, maximumLoss, magnitudeScale);
            const precision = drag.loss === "passbandLoss" ? 1e7 : 100;
            const loss = Math.max(low, Math.min(high, Math.round(raw * precision) / precision));
            onChange({ ...spec, [drag.loss]: loss });
          } else setHover(frequency);
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={() => setDrag(null)}
        onPointerLeave={() => {
          if (!drag) setHover(null);
        }}
      >
        <defs>
          <pattern
            id={`${id}-hatch`}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <rect width="7" height="7" fill="var(--warning-soft)" />
            <path d="M0 0V7" stroke="var(--warning)" opacity=".32" />
          </pattern>
          <clipPath id={`${id}-clip`}>
            <rect x={left} y={top} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-clip)`}>
          {regions.passband.map(([from, to], i) => (
            <rect
              key={`p${i}`}
              x={x(from)}
              y={top}
              width={Math.max(0, x(to) - x(from))}
              height={y(spec.passbandLoss) - top}
              fill={`url(#${id}-hatch)`}
            />
          ))}
          {regions.stopband.map(([from, to], i) => (
            <rect
              key={`s${i}`}
              x={x(from)}
              y={y(spec.stopbandLoss)}
              width={Math.max(0, x(to) - x(from))}
              height={top + plotH - y(spec.stopbandLoss)}
              fill={`url(#${id}-hatch)`}
            />
          ))}
          {yTicks.map(
            (tick) => (
              <line
                key={tick}
                x1={left}
                x2={width - right}
                y1={y(attenuationDb(tick, magnitudeScale))}
                y2={y(attenuationDb(tick, magnitudeScale))}
                stroke="var(--plot-grid)"
                strokeDasharray="3 5"
              />
            ),
          )}
          {visibleTicks.map((f) => (
            <line
              key={f}
              x1={x(f)}
              x2={x(f)}
              y1={top}
              y2={top + plotH}
              stroke="var(--plot-grid-minor)"
            />
          ))}
          <line
            x1={left}
            x2={width - right}
            y1={y(spec.passbandLoss)}
            y2={y(spec.passbandLoss)}
            stroke="var(--success-text)"
            strokeDasharray="5 4"
          />
          <line
            x1={left}
            x2={width - right}
            y1={y(spec.stopbandLoss)}
            y2={y(spec.stopbandLoss)}
            stroke="var(--trace-s22)"
            strokeDasharray="5 4"
          />
          {preview && (
            <path
              d={path("proposed")}
              fill="none"
              stroke="var(--trace-s21)"
              strokeWidth="2.2"
            />
          )}
          {showActual && actual && (
            <path
              d={path("actual")}
              fill="none"
              stroke="var(--trace-s11)"
              strokeWidth="1.6"
              strokeDasharray="5 4"
            />
          )}
        </g>
        <text x="9" y="17" className="mask-axis-label">
          {magnitudeScale === "db" ? "A / dB" : "A = 1/|S₂₁|"}
        </text>
        {yTicks.map(
          (tick) => (
            <text
              key={tick}
              x={left - 32}
              y={y(attenuationDb(tick, magnitudeScale)) + 4}
              textAnchor="end"
              className="mask-tick"
            >
              {number(tick, 5)}
            </text>
          ),
        )}
        {visibleTicks.map((f) => (
          <text
            key={f}
            x={Math.min(width - 42, x(f))}
            y={height - bottom + 22}
            textAnchor="middle"
            className="mask-tick"
          >
            {tickLabel(f)}
          </text>
        ))}
        <text
          x={left + plotW / 2}
          y={height - 7}
          textAnchor="middle"
          className="mask-axis-label"
        >
          {frequencyAxisLabel}
        </text>
        {visibleEdges.map((edge, i) => (
          <g
            key={`${edge.band}-${edge.index}`}
            role="slider"
            aria-orientation="horizontal"
            tabIndex={0}
            aria-label={`${edge.band === "passband" ? t("Grenzfrequenz", "Passband edge") : t("Sperrfrequenz", "Stopband edge")} ${edge.symbol}`}
            aria-valuemin={zoomed ? Math.max(min, 1) : 1}
            aria-valuemax={zoomed ? Math.min(limit, max) : limit}
            aria-valuenow={edge.frequency}
            aria-valuetext={engineering(edge.frequency)}
            className="mask-frequency-handle"
            onPointerDown={(event) => beginDrag(event, { edge })}
            onKeyDown={(event) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                event.preventDefault();
                const step = event.shiftKey ? .001 : .01;
                const position = frequencyPosition(edge.frequency, min, max, frequencyScale);
                const next = event.key === "Home" ? 1 : event.key === "End" ? limit
                  : frequencyAt(position + (event.key === "ArrowLeft" ? -step : step), min, max, frequencyScale);
                onChange(moveToleranceEdge(spec, edge.band, edge.index,
                  zoomed ? Math.max(min, Math.min(max, next)) : next, limit));
              }
            }}
          >
            <line
              x1={x(edge.frequency)}
              x2={x(edge.frequency)}
              y1={top - 4}
              y2={top + plotH}
              stroke={
                edge.band === "passband"
                  ? "var(--success-text)"
                  : "var(--trace-s22)"
              }
              strokeDasharray="4 4"
            />
            <line
              x1={x(edge.frequency)}
              x2={x(edge.frequency)}
              y1={top - 20}
              y2={top + plotH + 4}
              stroke="transparent"
              strokeWidth="16"
            />
            <circle
              cx={x(edge.frequency)}
              cy={top + plotH}
              r="5"
              fill="var(--surface)"
              stroke={
                edge.band === "passband"
                  ? "var(--success-text)"
                  : "var(--trace-s22)"
              }
              strokeWidth="2"
            />
            <text
              x={Math.min(width - 62, Math.max(left + 40, x(edge.frequency)))}
              y={i % 2 ? top - 11 : top - 26}
              textAnchor="middle"
              className="mask-edge-label"
            >
              {edge.symbol} ={" "}
              {normalized
                ? number(edge.frequency / reference, digits)
                : engineering(edge.frequency)}
            </text>
          </g>
        ))}
        {(["passbandLoss", "stopbandLoss"] as const).map((key) => {
          const pass = key === "passbandLoss",
            color = pass ? "var(--success-text)" : "var(--trace-s22)",
            onRight = !pass && closeLossHandles,
            handleX = onRight ? width - right + 10 : left - 14;
          return (
            <g
              key={key}
              role="slider"
              aria-orientation="vertical"
              tabIndex={0}
              aria-label={
                pass
                  ? t("Maximale Durchlassdämpfung", "Maximum passband loss")
                  : t("Minimale Sperrdämpfung", "Minimum stopband attenuation")
              }
              aria-valuemin={pass ? MIN_PASSBAND_RIPPLE : 20}
              aria-valuemax={pass ? 3 : 80}
              aria-valuenow={spec[key]}
              aria-valuetext={magnitudeScale === "db" ? lossText(spec[key]) : `${lossText(spec[key])} (${number(spec[key])} dB)`}
              className="mask-loss-handle"
              onPointerDown={(event) => beginDrag(event, { loss: key })}
              onKeyDown={(event) => {
                if (
                  ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const min = pass ? MIN_PASSBAND_RIPPLE : 20,
                    max = pass ? 3 : 80;
                  onChange({
                    ...spec,
                    [key]:
                      event.key === "Home"
                        ? min
                        : event.key === "End"
                          ? max
                          : Math.max(
                              min,
                              Math.min(
                                max,
                                Math.round(
                                  (spec[key] +
                                    (event.key === "ArrowUp" ? 1 : -1) *
                                      (pass ? 0.05 : 1)) *
                                    100,
                                ) / 100,
                              ),
                            ),
                  });
                }
              }}
            >
              <circle
                cx={handleX}
                cy={y(spec[key])}
                r="13"
                fill="transparent"
              />
              <circle
                cx={handleX}
                cy={y(spec[key])}
                r="5"
                fill="var(--surface)"
                stroke={color}
                strokeWidth="2"
              />
              <text
                x={onRight ? width - right - 8 : left + 8}
                textAnchor={onRight ? "end" : "start"}
                y={y(spec[key]) - 8}
                className="mask-edge-label"
                fill={color}
              >
                {pass ? "Aₚ" : "Aₛ"} = {lossText(spec[key])}
              </text>
            </g>
          );
        })}
      </svg>
      </div>
      {zoomControl(t("Frequenzzoom Dämpfung", "Attenuation frequency zoom"))}
      <div className="mask-readout">
        {hover !== null && (preview || (showActual && actual)) ? (
          <span>
            f = {engineering(hover)}
            {preview && <> · {showActual && actual ? t("Entwurf", "Design") : "A"} = {readLoss(preview, hover)}</>}
            {showActual && actual && <> · {currentLabel} = {readLoss(actual, hover)}</>}
          </span>
        ) : (
          <span>
            {t(
              "Linien und Kreise ziehen · Pfeiltasten für fokussierte Grenzen · Schieber links für genaue Vorgaben.",
              "Drag lines and circles · arrow keys adjust focused boundaries · use the sliders on the left for precise requirements.",
            )}
          </span>
        )}
      </div>
      <p className="mask-equation">
        {magnitudeScale === "db" ? "A(f) = −20 log₁₀|S₂₁(f)|" : "A(f) = 1/|S₂₁(f)|"} ·{" "}
        {t(
          "Durchlass: A ≤ Aₚ · Sperrbereich: A ≥ Aₛ",
          "Passband: A ≤ Aₚ · stopband: A ≥ Aₛ",
        )}
      </p>
      {design?.issue ? (
        <p className="band-validation" role="status">
          {t(...toleranceIssueLabels[design.issue])}
        </p>
      ) : previewError ? (
        <p className="band-validation" role="status">
          {translate(previewError)}
        </p>
      ) : nyquist ? (
        <p className="mask-footnote">
          {applied ? t("Der übernommene Entwurf erfüllt die Toleranzmaske.", "The applied design meets the mask.")
            : t("„Entwurf übernehmen“ speichert die Maske und den Filter im Projekt.",
                "Choose “Apply design” to store the mask and filter in the project.")}
        </p>
      ) : (
        <p className="mask-footnote">
          {t(
            "Die Vorschau zeigt den Entwurf. Erst „Schaltung generieren“ übernimmt ihn in den Editor.",
            "The preview shows the design. Choose “Generate circuit” to apply it to the editor.",
          )}
        </p>
      )}
      {!nyquist && isBandResponse(spec.response) && (
        <p className="mask-footnote">
          {t(
            "Für die Bandtransformation bleiben beide Durchlassgrenzen fest; die strengere Sperrseite bestimmt den Prototypgrad. Übergangsbereiche sind frei.",
            "The band transformation keeps both passband edges fixed; the stricter stopband edge determines the prototype order. Transition bands are unconstrained.",
          )}
        </p>
      )}
      <section className="frequency-response-section" aria-label={t("Phasenverlauf S₂₁", "S₂₁ phase response")}>
        <div className="response-heading">
          <div>
            <h2>{t("Phasenverlauf S₂₁", "S₂₁ phase response")}</h2>
            <p>{nyquist ? t("Phase der digitalen Übertragung in Grad.", "Digital transfer phase in degrees.") : t(
              "Phase der Übertragung in Grad. Frequenzachse und Schaltungsvergleich gelten für beide Diagramme.",
              "Transmission phase in degrees. Both plots share the frequency axis and circuit comparison.",
            )}</p>
          </div>
        </div>
        <PlotScaleControls {...scales} quantity="phase" />
        <div className="plot-capture">
        <div className="tolerance-legend">
          <span><i className="preview-swatch" />{t("Vorschau des Entwurfs", "Design preview")}</span>
          {showActual && actual && <span><i className="actual-swatch" />{currentLabel}</span>}
          <ScreenshotButton name={t('Toleranzmaske Phase', 'Tolerance mask phase')} />
        </div>
        <svg
          className="tolerance-plot"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t(
            `Phasenverlauf S₂₁ in Grad über ${frequencyScale === "log" ? "logarithmischer" : "linearer"} Frequenz`,
            `S₂₁ phase response in degrees versus ${frequencyScale === "log" ? "logarithmic" : "linear"} frequency`,
          )}
          onPointerMove={event => setHover(frequencyAt(Math.max(0, Math.min(1, (point(event).x - left) / plotW)), min, max, frequencyScale))}
          onPointerLeave={() => setHover(null)}
        >
          <defs><clipPath id={`${id}-phase-clip`}><rect x={left} y={top - 1} width={plotW} height={plotH + 2} /></clipPath></defs>
          {axis.ticks.map(tick => <g key={tick}>
            <line x1={left} x2={width - right} y1={phaseY(tick)} y2={phaseY(tick)} stroke="var(--plot-grid)" strokeDasharray={tick === 0 ? undefined : "3 5"} />
            <text x={left - 16} y={phaseY(tick) + 4} textAnchor="end" className="mask-tick">{number(tick)}</text>
          </g>)}
          {visibleTicks.map(f => <g key={f}>
            <line x1={x(f)} x2={x(f)} y1={top} y2={top + plotH} stroke="var(--plot-grid-minor)" />
            <text x={Math.min(width - 42, x(f))} y={height - bottom + 22} textAnchor="middle" className="mask-tick">{tickLabel(f)}</text>
          </g>)}
          <g clipPath={`url(#${id}-phase-clip)`}>
            {visibleEdges.map(edge => <line key={`${edge.band}-${edge.index}`} x1={x(edge.frequency)} x2={x(edge.frequency)} y1={top} y2={top + plotH}
              stroke={edge.band === "passband" ? "var(--success-text)" : "var(--trace-s22)"} strokeDasharray="4 4" />)}
            {preview && <path d={path("proposedPhase", phaseY, true)} fill="none" stroke="var(--trace-s21)" strokeWidth="2.2" />}
            {showActual && actual && <path d={path("actualPhase", phaseY, true)} fill="none" stroke="var(--trace-s11)" strokeWidth="1.6" strokeDasharray="5 4" />}
            {hoveredSample && <>
              <line x1={x(hoveredSample.f)} x2={x(hoveredSample.f)} y1={top} y2={top + plotH} stroke="var(--plot-cursor)" strokeDasharray="3 3" />
              {hoveredSample.proposedPhase !== null && <circle cx={x(hoveredSample.f)} cy={phaseY(hoveredSample.proposedPhase)} r="4" fill="var(--trace-s21)" />}
              {hoveredSample.actualPhase !== null && <circle cx={x(hoveredSample.f)} cy={phaseY(hoveredSample.actualPhase)} r="4" fill="var(--trace-s11)" />}
            </>}
          </g>
          <text x="9" y="17" className="mask-axis-label">φ₂₁ / °</text>
          <text x={left + plotW / 2} y={height - 7} textAnchor="middle" className="mask-axis-label">{frequencyAxisLabel}</text>
        </svg>
        </div>
        {zoomControl(t("Frequenzzoom Phase", "Phase frequency zoom"))}
        <div className="mask-readout">
          {hoveredSample ? <span>
            f = {engineering(hoveredSample.f)}
            {preview && <> · {t("Entwurf", "Design")}: {hoveredSample.proposedPhase === null ? "—" : `${number(hoveredSample.proposedPhase, 6)}°`}</>}
            {showActual && actual && <> · {currentLabel}: {hoveredSample.actualPhase === null ? "—" : `${number(hoveredSample.actualPhase, 6)}°`}</>}
          </span> : <span>{t("Bewege den Mauszeiger über das Diagramm, um Messwerte abzulesen.", "Hover over the plot to read exact values.")}</span>}
        </div>
        <p className="mask-footnote">{phaseMode === "unwrapped" ? t(
          "Bei S₂₁ = 0 ist die Phase unbestimmt. Nach einer Lücke beginnt die Entfaltung neu.",
          "The phase is undefined at S₂₁ = 0. Unwrapping restarts after a gap.",
        ) : t(
          "Bei S₂₁ = 0 ist die Phase unbestimmt. Unbestimmte Werte und Phasensprünge werden als Lücken dargestellt.",
          "The phase is undefined at S₂₁ = 0. Undefined values and phase wraps are shown as gaps.",
        )}</p>
      </section>
    </div>
  );
}
