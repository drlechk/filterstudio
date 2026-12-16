export type FrequencyScale = "linear" | "log";
export type MagnitudeScale = "linear" | "db";

/** Plot coordinates and their inverses, shared by curves, cursors and drag handles. */
export function frequencyPosition(frequency: number, min: number, max: number, scale: FrequencyScale): number {
  return scale === "linear" ? (frequency - min) / (max - min)
    : (Math.log(frequency) - Math.log(min)) / (Math.log(max) - Math.log(min));
}

export function frequencyAt(position: number, min: number, max: number, scale: FrequencyScale): number {
  if (position === 0) return min;
  if (position === 1) return max;
  return scale === "linear" ? min + position * (max - min)
    : Math.exp(Math.log(min) + position * (Math.log(max) - Math.log(min)));
}

/** Equally spaced, readable ticks in the displayed units. */
export function linearTicks(min: number, max: number, intervals = 5): number[] {
  const rawStep = (max - min) / intervals;
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * power >= rawStep) ?? 10) * power;
  const first = Math.ceil(min / step) * step;
  const ticks = Array.from({ length: Math.max(0, Math.floor((max - first) / step + 1e-10) + 1) }, (_, i) => Number((first + i * step).toPrecision(14)));
  return ticks.length >= 2 ? ticks : [min, (min + max) / 2, max];
}

export function frequencyTicks(min: number, max: number, scale: FrequencyScale): number[] {
  if (scale === "linear") return linearTicks(min, max);
  const ticks: number[] = [];
  for (let exponent = Math.floor(Math.log10(min)); exponent <= Math.ceil(Math.log10(max)); exponent++) {
    for (const multiple of [1, 2, 5]) {
      const frequency = multiple * 10 ** exponent;
      if (frequency >= min && frequency <= max) ticks.push(frequency);
    }
  }
  if (ticks.length < 2) return [min, frequencyAt(.5, min, max, scale), max];
  let previous = -Infinity;
  return ticks.filter(tick => {
    const position = frequencyPosition(tick, min, max, scale);
    if (position - previous < .085) return false;
    previous = position;
    return true;
  });
}

const dbToLogAmplitude = Math.LN10 / 20;
/** Linear attenuation is the amplitude loss factor 1/|S21|, with unity at 0 dB. */
export const attenuationValue = (lossDb: number, scale: MagnitudeScale) => scale === "db" ? lossDb : Math.exp(lossDb * dbToLogAmplitude);
export const attenuationDb = (value: number, scale: MagnitudeScale) => scale === "db" ? value : Math.log(value) / dbToLogAmplitude;

export function attenuationPosition(lossDb: number, maximumDb: number, scale: MagnitudeScale): number {
  return scale === "db" ? lossDb / maximumDb
    : Math.expm1(lossDb * dbToLogAmplitude) / Math.expm1(maximumDb * dbToLogAmplitude);
}

export function attenuationAt(position: number, maximumDb: number, scale: MagnitudeScale): number {
  const bounded = Math.max(0, Math.min(1, position));
  return scale === "db" ? bounded * maximumDb
    : Math.log1p(bounded * Math.expm1(maximumDb * dbToLogAmplitude)) / dbToLogAmplitude;
}

/** Fit all visible attenuation traces. Ideal transmission zeros have no finite dB
 * coordinate, so place those at the upper edge without stretching the axis. */
export function lossRange(losses: readonly (number | null)[], minimumUpper = 20) {
  let peak = 0, minimum = 0;
  for (const loss of losses) {
    if (loss === null || !Number.isFinite(loss)) continue;
    peak = Math.max(peak, loss);
    minimum = Math.min(minimum, loss);
  }
  const maximum = Math.ceil(Math.max(minimumUpper, peak * 1.04) / 10) * 10;
  return { maximum, minimum };
}

/** Keep gain above unity visible in both the interactive plot and vector report. */
export function signalLimits(amplitudes: number[]) {
  const peak = Math.max(1, ...amplitudes.filter(Number.isFinite));
  const top = peak > 1.00001 ? Math.ceil(20 * Math.log10(peak)) : 0;
  return { top, linearTop: top ? Math.ceil(peak * 10) / 10 : 1 };
}

export const zoomSteps = 100000;
export type FrequencySpan = { min: number; max: number };

/** Fit the tuned transition against the original sweep on every update.
 * Leave up to an octave of context, or one bandwidth for narrow bands.
 * Limit empty space so low linear cutoffs and narrow notches stay readable. */
export function liveFrequencySpan(base: FrequencySpan, scale: FrequencyScale, cutoff: number,
  band?: { lower: number; upper: number }, ceiling = Infinity): FrequencySpan {
  const { lower, upper } = band ?? { lower: cutoff, upper: cutoff };
  const width = band ? upper - lower : Infinity;
  const left = lower - Math.min(lower / 2, width);
  const right = upper + Math.min(upper, width);
  const min = Math.max(lower - 10 * width, Math.min(base.min, left));
  const linearLimit = scale === "linear" ? upper * 10 : Infinity;
  const max = Math.min(ceiling, linearLimit, upper + 10 * width, Math.max(base.max, right));
  return min < max ? { min, max } : base;
}

/** Keep the selected frequencies fixed when a mask edit changes the overview.
 * Fall back to the full extent for disjoint or numerically collapsed ranges. */
export function visibleFrequencySpan(domain: FrequencySpan, zoom: FrequencySpan | null, scale: FrequencyScale): FrequencySpan {
  if (!zoom) return domain;
  const min = Math.max(domain.min, zoom.min), max = Math.min(domain.max, zoom.max);
  if (max <= min || frequencyPosition(max, domain.min, domain.max, scale)
    - frequencyPosition(min, domain.min, domain.max, scale) < 1 / zoomSteps - 1e-12) return domain;
  return { min, max };
}
