import { downloadFile } from '../lib/project';
import type { Pair } from './analysis';
import type { Layout } from './feed';
import { applyStops } from './color-maps';
import { draw, type History, type Plot, type Tap } from './plot';

type Capture = {
  plot: Plot;
  panes: Tap[];
  layout: Layout;
  rows?: Pair;
  peaks?: Pair;
  curve?: Float32Array;
  responseLabel: string;
  history: History;
  historySamples: number;
  height: number;
  title: string;
  subtitle: string;
  settings: string[];
  labels: string[];
  readings: string[];
  markers: string[];
  timestamp: Date;
  locale: string;
};

// Render at a fixed print width, independent of screen size and device pixel ratio.
export async function savePlot(capture: Capture) {
  const { plot, panes, layout, rows, peaks, curve, history, historySamples, timestamp, locale } = capture;
  const css = getComputedStyle(document.documentElement);
  const color = (key: string) => css.getPropertyValue('--' + key).trim();
  const width = 1260, margin = 36, gap = 24, ratio = 2;
  const paneWidth = layout === 'columns' ? (width - 2 * margin - gap) / 2 : width - 2 * margin;
  const paneHeight = Math.max(layout === 'rows' ? 300 : 410, Math.min(1100, capture.height));
  const panelHeight = paneHeight + 40;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = (size = 14, weight = 500) => {
    ctx.font = weight + ' ' + size + 'px "DM Sans Variable", sans-serif';
  };
  font();
  const wrap = (text: string) => {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > width - 2 * margin) {
        lines.push(line);
        line = '';
      }
      line += (line ? ' ' : '') + word;
    }
    if (line) lines.push(line);
    return lines;
  };
  const details = capture.settings.flatMap(wrap);
  const top = 108 + details.length * 22;
  const bottom = top + panelHeight * (layout === 'rows' ? 2 : 1);
  const notes = capture.markers.flatMap(wrap);
  const height = bottom + 83 + notes.length * 22;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  ctx.fillStyle = color('surface');
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = color('accent-solid');
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = color('accent-text');
  font(13, 750);
  ctx.fillText('FILTERSTUDIO   /   v' + import.meta.env.APP_VERSION, margin, 37);
  ctx.fillStyle = color('text-muted');
  ctx.textAlign = 'right';
  font();
  ctx.fillText(timestamp.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'long' }), width - margin, 37);
  ctx.fillText(capture.subtitle, width - margin, 76, width - 2 * margin - 350);
  ctx.textAlign = 'left';
  ctx.fillStyle = color('text');
  font(28, 750);
  ctx.fillText(capture.title, margin, 77);
  font();
  const rule = (y: number) => {
    ctx.fillStyle = color('border-strong');
    ctx.fillRect(margin, y, width - margin * 2, 1);
  };
  const line = (text: string, y: number) => ctx.fillText(text, margin, y, width - 2 * margin);
  details.forEach((text, i) => line(text, 105 + i * 22));
  rule(top);
  panes.forEach((tap, i) => {
    const x = margin + (layout === 'columns' ? i * (paneWidth + gap) : 0);
    const y = top + (layout === 'rows' ? i * panelHeight : 0);
    const panel = document.createElement('canvas');
    draw(panel, { ...plot, tap }, rows, peaks, history, curve, historySamples,
      { width: paneWidth, height: paneHeight, css, ratio });
    ctx.drawImage(panel, x, y + 34, paneWidth, paneHeight);
    let offset = x;
    font(14, 700);
    capture.labels.forEach((label, index) => {
      if (tap !== 'both' && tap !== (index ? 'out' : 'in')) return;
      ctx.fillStyle = color(index ? 'trace-s21' : 'trace-s11');
      const text = label + capture.readings[index];
      ctx.fillRect(offset, y + 21, 21, 2);
      ctx.fillText(text, offset + 29, y + 27);
      offset += 62 + ctx.measureText(text).width;
    });
    if (curve) {
      ctx.fillStyle = color('trace-s22');
      ctx.fillText(capture.responseLabel + ' · ' + (plot.linear ? '×' : 'dB'), offset, y + 27);
    }
  });
  rule(bottom + 6);
  font();
  ctx.fillStyle = color('text');
  notes.forEach((text, i) => line(text, bottom + 32 + i * 22));
  ctx.fillStyle = color('text-muted');
  line('Filterstudio   /   github.com/drlechk/filterstudio', height - 24);
  ctx.textAlign = 'right';
  const unit = plot.linear || plot.view === 'scope' ? 'FS' : 'dBFS';
  const level = (n: number) => String(+n.toPrecision(5));
  if (plot.colorMap) {
    const x = width - margin - 230;
    const gradient = ctx.createLinearGradient(x, 0, x + 120, 0);
    applyStops(gradient, plot.colorMap);
    ctx.fillText(level(plot.levels.min), x - 10, height - 24);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, height - 34, 120, 10);
    ctx.fillStyle = color('text-muted');
    ctx.fillText(level(plot.levels.max) + ' ' + unit, width - margin, height - 24);
  } else ctx.fillText(level(plot.levels.min) + ' … ' + level(plot.levels.max) + ' ' + unit, width - margin, height - 24);
  const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!image) throw Error('PNG');
  const stamp = timestamp.toISOString().slice(0, 19).replaceAll(':', '-') + 'Z';
  downloadFile('Filterstudio-' + plot.view + '-' + stamp + '.png', image);
}
