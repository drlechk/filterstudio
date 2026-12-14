import { markerName, markerColor } from './markers';
import { formatEngineering } from '../lib/network';
import { db, hold, type Pair } from './analysis';
import type { FrequencySpan } from '../lib/plot-scales';

export const levelDomains = {
  db: { min: -180, max: 0 },
  linear: { min: 0, max: 1 },
  scope: { min: -1, max: 1 },
};
export type LevelWindows = typeof levelDomains;

// Keep at least one measurable bin visible across FFT, sweep and rate changes.
export function analyzerBand(min: number, max: number, rate: number, step: number, log: boolean): FrequencySpan {
  const lower = log ? step : 0;
  const start = Math.min(rate / 2 - step, Math.max(lower, min));
  return { min: start, max: Math.min(rate / 2, Math.max(start + step, max)) };
}

export function levelAt(levels: FrequencySpan, position: number) {
  return levels.min + (levels.max - levels.min) * position;
}

export type View = 'line' | 'bars' | 'spectrogram' | 'waterfall' | 'scope' | 'sweep' | 'off';
export type Tap = 'both' | 'in' | 'out';
export type Plot = {
  view: View;
  tap: Tap;
  min: number;
  max: number;
  log: boolean;
  linear: boolean;
  levels: FrequencySpan;
  step: number;
  rate: number;
  markers: number[];
  horizontal: boolean;
};
export type History = { values: Pair; bins: Pair; end: number }[];
const historyLimit = 120;

export function historyValues(plot: Plot, bins: Pair): Pair {
  return [reduceBins(plot, bins[0], 512), reduceBins(plot, bins[1], 512)];
}

// Retain full FFT bins for frequency zoom. Combine longer exposures by peak
// instead of skipping short events or allocating one spectrum per FFT.
export function appendHistory(history: History, plot: Plot, rows: Pair, end: number, span: number) {
  const bucket = (sample: number) => Math.floor(sample * historyLimit / span);
  const last = history.at(-1);
  if (last && bucket(last.end) === bucket(end)) {
    hold(last.bins, rows);
    last.values = historyValues(plot, last.bins);
    last.end = end;
    return;
  }
  history.push({ end, bins: hold(undefined, rows), values: historyValues(plot, rows) });
  if (history.length > historyLimit) {
    // When the user extends the time span, group the earlier, finer samples too.
    let write = 0;
    for (const row of history) {
      const prev = history[write - 1];
      if (prev && bucket(prev.end) === bucket(row.end)) {
        hold(prev.bins, row.bins);
        hold(prev.values, row.values);
        prev.end = row.end;
      } else history[write++] = row;
    }
    history.length = write;
    if (write > historyLimit) history.shift();
  }
}

export function timeSlices(history: History, span: number) {
  const now = history.at(-1)?.end ?? 0;
  return history.filter(row => now - row.end <= span)
    .map(row => ({ values: row.values, age: (now - row.end) / span }));
}

export const frequency = (plot: Plot, x: number) =>
  plot.log ? plot.min * (plot.max / plot.min) ** x : plot.min + x * (plot.max - plot.min);
export function axis(plot: Plot, x: number) {
  return plot.view === 'scope' ? plot.max * x : frequency(plot, x);
}
export function bin(plot: Plot, x: number) {
  return Math.round(axis(plot, x) / plot.step);
}

export const heat = ['#11172d', '#2a3f77', '#256c88', '#41988a', '#b6c977', '#f4c160', '#f57148', '#fff2dd'];
export const gradient = `linear-gradient(to right,${heat.join(',')})`;
const palette = Array.from({ length: 256 }, (_, i) => {
  const x = (i / 255) * (heat.length - 1),
    j = Math.min(heat.length - 2, Math.floor(x));
  return [1, 3, 5].map((k) => {
    const a = parseInt(heat[j].slice(k, k + 2), 16);
    return Math.round(a + (x - j) * (parseInt(heat[j + 1].slice(k, k + 2), 16) - a));
  });
});

// Cache the raster per canvas. Painting every spectrogram cell as a separate
// CSS-colored rectangle is costly, especially with two synchronized panels.
const rasters = new WeakMap<HTMLCanvasElement, { buffer: HTMLCanvasElement; pixels: ImageData }>();

export function bounds(canvas: Pick<HTMLCanvasElement, 'clientWidth' | 'clientHeight'>, view: View) {
  const small = canvas.clientWidth < 225;
  const left = small ? 36 : 51;
  const width = canvas.clientWidth - left - (small ? 10 : 19);
  const height = canvas.clientHeight - 58;
  const dx = view === 'waterfall' ? width * 0.18 : 0;
  const dy = view === 'waterfall' ? height * 0.43 : 0;
  return { left, width: width - dx, top: 26 + dy, height: height - dy, dx, dy };
}

function spectrogram(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, area: ReturnType<typeof bounds>,
  slices: ReturnType<typeof timeSlices>, historyLength: number, channel: number, relative: (value: number) => number) {
  if (!slices.length) return;
  const { left, top, width, height } = area;
  const columns = slices[0].values[channel].length;
  let raster = rasters.get(canvas);
  if (!raster) {
    const buffer = document.createElement('canvas');
    buffer.width = columns;
    buffer.height = historyLimit;
    raster = { buffer, pixels: new ImageData(columns, historyLimit) };
    rasters.set(canvas, raster);
  }
  const { buffer, pixels } = raster;
  let k = 0;
  for (const slice of slices) {
    for (const v of slice.values[channel]) {
      const rgb = palette[Math.round(255 * Math.max(0, Math.min(1, relative(v))))];
      pixels.data[k++] = rgb[0];
      pixels.data[k++] = rgb[1];
      pixels.data[k++] = rgb[2];
      pixels.data[k++] = 255;
    }
  }
  buffer.getContext('2d')!.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // A retained sample just outside the selected span can leave a partial
  // interval at the bottom. Fill it once the full window has been recorded.
  const recorded = slices.length < historyLength || slices.length === historyLimit && slices[0].age >= 0.98;
  let bottom = recorded ? height : Math.min(height, Math.ceil(slices[0].age * height) + 1);
  slices.forEach(({ age }, i) => {
    const next = slices[i + 1];
    const y = next ? Math.round((age + next.age) * height / 2) : 0;
    if (bottom > y) ctx.drawImage(buffer, 0, i, columns, 1, left, top + y, width, bottom - y);
    bottom = y;
  });
  ctx.restore();
}

export function draw(
  canvas: HTMLCanvasElement,
  plot: Plot,
  rows: Pair | undefined,
  peaks: Pair | undefined,
  history: History,
  reference: Float32Array | undefined,
  historySamples: number,
  output?: { width: number; height: number; ratio: number; css: CSSStyleDeclaration },
) {
  const ctx = canvas.getContext('2d');
  const w = output?.width ?? canvas.clientWidth,
    h = output?.height ?? canvas.clientHeight,
    dpr = output?.ratio ?? (window.devicePixelRatio || 1);
  if (!ctx || !w) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const css = output?.css ?? getComputedStyle(canvas);
  const color = (name: string) => css.getPropertyValue('--' + name).trim();
  const colors = [color('trace-s11'), color('trace-s21')];
  const { view, tap, linear, levels } = plot;
  const scope = view === 'scope',
    heatmap = view === 'spectrogram',
    waterfall = view === 'waterfall';
  const area = bounds({ clientWidth: w, clientHeight: h }, view);
  const { left, width, top, height, dx, dy } = area;
  const unit = scope || linear ? 'FS' : 'dBFS';
  const { min: yMin, max: yMax } = levels;
  const yDigits = Math.max(3, Math.ceil(Math.log10(Math.max(Math.abs(yMin), Math.abs(yMax)) / (yMax - yMin))) + 2);
  const relative = (value: number) => ((scope || linear ? value : db(value)) - yMin) / (yMax - yMin);
  const y = (value: number) => top + height * (1 - Math.max(-1, relative(value)));
  const show = (ch: number) => tap === 'both' || ch === (tap === 'in' ? 0 : 1);
  function line(x: number, y: number, x2: number, y2: number, stroke: string) {
    ctx!.beginPath();
    ctx!.moveTo(x, y);
    ctx!.lineTo(x2, y2);
    ctx!.strokeStyle = stroke;
    ctx!.stroke();
  }
  ctx.font = (w < 225 ? '9' : '11') + 'px "DM Sans Variable", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = color('plot-label');
  ctx.fillText(heatmap ? 'Δt' : unit, left - 9, top - 10);
  if (!heatmap)
    for (let j = 0; j <= 6; j++) {
      const pos = top + (height * j) / 6;
      line(left, pos, left + width, pos, color('plot-grid'));
      ctx.fillText(String(+levelAt(levels, 1 - j / 6).toPrecision(yDigits)), left - 8, pos + 4, left - 9);
    }
  const slices = heatmap || waterfall ? timeSlices(history, historySamples) : [];
  const seconds = historySamples / plot.rate;
  const channel = tap === 'in' ? 0 : 1;
  if (heatmap) {
    for (let j = 0; j <= 4; j++) {
      const pos = top + height * j / 4;
      line(left, pos, left + width, pos, color('plot-grid'));
      ctx.fillText(formatEngineering(seconds * j / 4, 's', 3), left - 6, pos + 4, left - 7);
    }
  }
  const digits = scope ? 3 : Math.max(3, Math.ceil(Math.log10(plot.max / (plot.max - plot.min))) + 2);
  const ticks = Math.max(1, Math.min(10, Math.floor(width / 82)));
  for (let i = 0; i <= ticks; i++) {
    const x = left + (width * i) / ticks;
    line(x, top, x, top + height, color('plot-grid'));
    if (waterfall) {
      line(x, top + height, x + dx, top + height - dy, color('plot-grid'));
      line(x + dx, top - dy, x + dx, top + height - dy, color('plot-grid-minor'));
    }
    ctx.textAlign = i === ticks ? 'right' : w < 225 && i === 0 ? 'left' : 'center';
    ctx.fillText(formatEngineering(axis(plot, i / ticks), scope ? 's' : 'Hz', digits), x, h - 10);
  }
  if (heatmap) spectrogram(canvas, ctx, area, slices, history.length, channel, relative);
  if (waterfall) {
    const floor = top + height;
    ctx.save();
    ctx.lineJoin = 'round';
    // Draw back to front, hiding the lower part of each previous spectrum.
    // The full-resolution live trace and markers use the front axes below.
    let previous = Infinity;
    for (const { age, values } of slices) {
      if (!age || (previous - age) * dy < 3) continue;
      previous = age;
      const x = left + age * dx, offset = age * dy;
      const trace = values[channel];
      const path = new Path2D();
      for (let i = 0; i < trace.length; i++) {
        const pos = Math.min(floor, Math.max(top, y(trace[i])));
        path.lineTo(x + width * (i + 0.5) / trace.length, pos - offset);
      }
      ctx.fillStyle = color('surface');
      const area = new Path2D(path);
      area.lineTo(x + width, floor - offset);
      area.lineTo(x, floor - offset);
      ctx.fill(area);
      ctx.fillStyle = ctx.strokeStyle = colors[channel];
      ctx.globalAlpha = 0.12 - 0.08 * age;
      ctx.fill(area);
      ctx.globalAlpha = 0.85 - 0.55 * age;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.fillText('Δt ' + formatEngineering(seconds, 's', 3), left + width + dx, floor - dy + 17);
    if (dx > 55) ctx.fillText('0 s', left + width + 27, floor + 4);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top - 1, width, height + 2);
  ctx.clip();
  if (!heatmap) {
    if (reference) {
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = color('trace-s22');
      ctx.beginPath();
      reference.forEach((v, j) => ctx.lineTo(left + (width * j) / (reference.length - 1), y(v)));
      ctx.stroke();
    }
    const bars = view === 'bars';
    const count = bars ? Math.min(96, Math.floor(width / 6)) : Math.floor(width);
    for (let ch = 0; ch < 2; ch++)
      if (show(ch)) {
        for (const data of [peaks, rows]) {
          if (!data) continue;
          ctx.strokeStyle = ctx.fillStyle = colors[ch];
          ctx.setLineDash(data === peaks ? [5, 3] : []);
          ctx.lineWidth = data === peaks ? 1 : 1.7;
          ctx.beginPath();
          const values = data[ch];
          if (scope) {
            values.forEach((v, j) => ctx.lineTo(left + (width * j) / (values.length - 1), y(v)));
          } else if (view === 'sweep') {
            let gap = true;
            values.forEach((value, k) => {
              const f = k * plot.step;
              if (!Number.isFinite(value) || f < plot.min || f > plot.max) {
                gap = true;
                return;
              }
              const x =
                left +
                width *
                  (plot.log
                    ? Math.log(f / plot.min) / Math.log(plot.max / plot.min)
                    : (f - plot.min) / (plot.max - plot.min));
              if (gap) ctx.moveTo(x, y(value));
              ctx.lineTo(x, y(value));
              ctx.fillRect(x - 1, y(value) - 1, 2, 2);
              gap = false;
            });
          } else {
            const columns = reduceBins(plot, values, count);
            columns.forEach((v, j) => {
              const x = left + (width * j) / count,
                pos = y(v);
              if (bars && data !== peaks) {
                const bar = width / count / (tap === 'both' ? 2 : 1);
                ctx.fillRect(x + (tap === 'both' ? ch * bar : 0), pos, bar - 1, top + height - pos);
              } else ctx.lineTo(x + width / count / 2, pos);
            });
          }
          ctx.stroke();
        }
      }
  }
  ctx.restore();
  plot.markers.forEach((m, j) => {
    const x = left + width * m;
    ctx.fillStyle = color(markerColor(j));
    ctx.textAlign = 'center';
    ctx.setLineDash([4, 3]);
    if (plot.horizontal) {
      const pos = top + height * (1 - m);
      line(left, pos, left + width, pos, ctx.fillStyle);
      ctx.fillText(markerName(j), left + width + 10, pos + 3);
    } else {
      ctx.fillText(markerName(j), x, top - 9);
      line(x, top, x, top + height, ctx.fillStyle);
    }
  });
  ctx.setLineDash([]);
}

// Reduce each screen column to its strongest bin, including narrow peaks.
export function reduceBins(plot: Plot, values: Float32Array, count: number) {
  const result = new Float32Array(count);
  for (let j = 0; j < count; j++) {
    const start = Math.ceil(frequency(plot, j / count) / plot.step);
    const end = Math.ceil(frequency(plot, (j + 1) / count) / plot.step);
    let peak = 0;
    for (let k = start; k < end && k < values.length; k++) peak = Math.max(peak, values[k]);
    if (start === end || j === count - 1) peak = Math.max(peak, values[bin(plot, (j + 0.5) / count)] ?? 0);
    if (j === count - 1) peak = Math.max(peak, values[Math.floor(plot.max / plot.step)] ?? 0);
    result[j] = peak;
  }
  return result;
}
