import type { ExportPlot } from './export-plots';

const tex = String.raw;
export const ink = '#334957', green = '#167d65', red = '#bf482b', blue = '#316ba4', grid = '#d7e0e4';
export const precise = (x: number) => x.toString().replace(/e\+?(-?\d+)/, '\\cdot 10^{$1}');
export type Point = [number, number];

// Keep TeX and PDF on the same point grid, including arrowheads and root markers.
export function sheet(title: string, height = 400, key: ExportPlot['key'] = 'digital', width = 720) {
  const page: ExportPlot = { key, width, height,
    frame: { x: 0, y: 0, width, height }, decorations: [], curves: [] };
  const path = (points: Point[], color = ink, width = 1, dashed = false) =>
    page.decorations.push({ type: 'line', points: points.map(([x, y]) => ({ x, y })), color, width, dashed });
  const label = (x: number, y: number, latex: string, size = 11, anchor?: 'west' | 'east', maxWidth?: number) =>
    page.decorations.push({ type: 'label', x, y, latex, size, anchor, maxWidth });
  function box(x: number, y: number, latex: string, w = 44, highlight = false) {
    page.decorations.push({ type: 'rect', x: x - w / 2, y: y - 12, width: w, height: 24,
      color: highlight ? '#fce4dd' : '#e4f3ef' });
    path([[x-w/2,y-12],[x+w/2,y-12],[x+w/2,y+12],[x-w/2,y+12],[x-w/2,y-12]], highlight ? red : green);
    label(x, y, latex);
  }
  function arrow(...points: Point[]) {
    const [x,y] = points[points.length - 1], [u,v] = points[points.length - 2];
    const a = Math.sign(x-u), b = Math.sign(y-v);
    path(points);
    path([[x-5*a-3*b,y-5*b+3*a],[x,y],[x-5*a+3*b,y-5*b-3*a]]);
  }
  label(22, 23, tex`\text{${title}}`, 15, 'west');
  path([[22,42],[width-22,42]], green, 1.2);
  return { page, label, path, box, arrow };
}
export type Sheet = ReturnType<typeof sheet>;


export function tablePages(title: string, headers: string[], widths: number[], rows: string[][],
  key: 'components' | 'wdf', empty: string, perPage = 24) {
  const count = Math.max(1, Math.ceil(rows.length / perPage));
  return Array.from({length: count}, (_, i) => {
    const group = rows.slice(i * perPage, (i + 1) * perPage);
    const { page, label, path } = sheet(title + (count > 1 ? `  (${i+1}/${count})` : ''), Math.max(244, 112 + group.length*24), key);
    const render = (cells: string[], row: number) => {
      const top = 58 + 24*row;
      if (row % 2 === 0) page.decorations.push({ type: 'rect', x: 22, y: top, width: 676, height: 24,
        color: row ? '#f3f7f6' : '#e4f3ef' });
      let x = 22;
      cells.forEach((value, j) => {
        label(x+10, top+12, value, row ? 10 : 11, 'west', widths[j]-20);
        x += widths[j];
      });
      path([[22,top+24],[698,top+24]],row ? grid : green,.55);
    };
    render(headers.map(h => tex`\text{${h}}`),0);
    group.forEach((cells,j) => render(cells,j+1));
    if (!group.length) label(360,125,tex`\text{${empty}}`);
    return page;
  });
}

/** User labels are always literal text, never executable TeX. */
export function escapeLatexText(text: string): string {
  const escapes: Record<string, string> = {
    "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "$": "\\$",
    "&": "\\&", "%": "\\%", "#": "\\#", "_": "\\_",
    "~": "\\textasciitilde{}", "^": "\\textasciicircum{}",
  };
  return text.replace(/[\\{}$&%#_~^]/g, character => escapes[character]).replace(/[\r\n\t]/g, " ");
}
