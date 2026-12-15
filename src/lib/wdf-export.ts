import type { Project } from './types';
import type { Language } from './preference-storage';
import { orderedSections } from './project';
import { buildWdf, defaultWdfSampleRate } from './wdf';
import { wdfLadderLayout } from './wdf-layout';
import { adaptorCoefficientPorts } from './wdf-signal-flow';
import { escapeLatexText, green, red, precise, sheet, tablePages } from './export-sheet';
import { frequencyLatex, type ExportPlot } from './export-plots';

const tex = String.raw;
export function wdfPages(project: Project, language: Language = 'en'): ExportPlot[] {
  const de = language === 'de';
  const model = buildWdf(project, project.wdf?.sampleRate ?? defaultWdfSampleRate(project.settings), project.wdf?.rootId);
  const { adaptors, elements, sampleRate, prewarpFrequency, componentScale } = model;
  const sections = orderedSections(project.nodes,project.wires);
  const ref = new Map(adaptors.map(a => [a.id, a.label.replace(/(\d+)$/, '_{$1}')]));
  const root = ref.get(model.rootId)!;
  for (const e of elements) {
    const index = sections.findIndex(s => s.id === e.sectionId);
    ref.set(e.id, e.id === 'source' ? 'V_s' : e.id === 'load' ? 'V_{\\mathrm{out}}' : `${e.kind}_{${index+1}}`);
  }

  // Keep the entire branch of a resonator together when breaking a long ladder.
  const width = 68, gap = 23, height = 40;
  const branchY = 130, mainY = 226;
  const reflectionFree = de ? 'reflexionsfrei' : 'reflection-free';
  const layout = wdfLadderLayout(model, () => ({width,height}),gap);
  const items = [...adaptors,...elements].map(item => {
    const {position,portSides} = layout.get(item.id)!;
    return {item, portSides, x:position.x+width/2, y:position.y < -height/2 ? branchY : mainY};
  }).sort((a,b) => a.x-b.x);
  const columns = items.filter(p => p.y === mainY).map(main =>
    items.filter(p => p === main || (p.item.sectionId && p.item.sectionId === main.item.sectionId)));
  const chunks: typeof items[] = [];
  let chunk: typeof items = [];
  for (const column of columns) {
    if (chunk.length && column[column.length-1].x - chunk[0].x > 6*(width+gap)) {
      chunks.push(chunk);
      chunk = [];
    }
    chunk.push(...column);
  }
  chunks.push(chunk);
  const diagrams = chunks.map((nodes,index) => {
    const title = de ? 'WDF  —  Adaptorenstruktur' : 'WDF  —  Adaptor network';
    const {page, label, path, arrow} = sheet(title + (chunks.length > 1 ? `  (${index+1}/${chunks.length})` : ''),400,'wdf');
    label(698,23,tex`\text{${de ? 'Wurzel' : 'Root'}}\quad ${root}`,12,'east');
    label(360,69,tex`f_s=${frequencyLatex(sampleRate)}\qquad k=${precise(componentScale)}${prewarpFrequency ? tex`\qquad f_p=${frequencyLatex(prewarpFrequency)}` : ''}`,12);
    const offset = 360-(nodes[0].x+nodes[nodes.length-1].x)/2;
    const positions = new Map(nodes.map(n => [n.item.id, n.x+offset]));
    for (const {item,portSides,x:pos,y} of nodes) {
      const x = pos+offset;
      const isRoot = item.id === model.rootId;
      page.decorations.push({type:'rect', x:x-width/2, y:y-height/2, width, height, radius:7,
        color:isRoot ? '#fce4dd' : '#e4f3ef', stroke:isRoot ? red : green});
      label(x,item.type === 'adaptor' ? y-7 : y,ref.get(item.id)!,12);
      if (item.type === 'adaptor') {
        const port = item.adaptedPort;
        label(x,y+8,tex`\text{${port === null ? de ? 'Wurzel' : 'Root' : reflectionFree}}`,9);
        if (port !== null) {
          // Keep the port number visible even when the adjacent block is on another page.
          label(x,y+(y === mainY ? 31 : -31),tex`\rho_{${port+1}}=0`,10);
          // The T sits inside the outgoing wave lead, as in the Composer.
          const side = portSides[port];
          const dx = side === 'right' ? 1 : side === 'left' ? -1 : 0;
          const dy = side === 'bottom' ? 1 : side === 'top' ? -1 : 0;
          const px = x+dx*width/2+dy*4, py = y+dy*height/2-dx*4;
          const tx = px-5*dx, ty = py-5*dy;
          path([[px,py],[tx,ty]],green,1.5);
          path([[tx-3*dy,ty+3*dx],[tx+3*dy,ty-3*dx]],green,1.5);
        }
      }
      if (item.type === 'element' && item.sectionId) {
        label(x,y-31,item.kind === 'C' ? 'z^{-1}' : item.kind === 'L' ? '-z^{-1}' : '0',10);
      }
      portSides.forEach((side,i) => {
        const neighbor = item.type === 'adaptor' ? item.ports[i].neighborId : item.parentId;
        const next = positions.get(neighbor);
        if (next === undefined) {
          label(x+(side === 'left' ? -50 : 50),y,'\\cdots');
        } else if (side === 'right') {
          arrow([x+width/2,y-4],[next-width/2,y-4]);
          arrow([next-width/2,y+4],[x+width/2,y+4]);
        } else if (side === 'top') {
          arrow([x-4,y-height/2],[x-4,branchY+height/2]);
          arrow([x+4,branchY+height/2],[x+4,y-height/2]);
        }
      });
    }
    label(360,277,tex`S:\ \text{${de ? 'Serienadapter' : 'Series adaptor'}}\qquad P:\ \text{${de ? 'Paralleladapter' : 'Parallel adaptor'}}\qquad \rightleftarrows\ \text{${de ? 'Hin- und Rückwelle' : 'Incident and reflected waves'}}`,10);
    label(360,326,tex`s=2f_s k\,\frac{1-z^{-1}}{1+z^{-1}}\qquad L_{\mathrm{WDF}}=kL\qquad C_{\mathrm{WDF}}=kC`,14);
    label(360,371,tex`R_L=2f_s L_{\mathrm{WDF}}\qquad R_C=\frac{1}{2f_s C_{\mathrm{WDF}}}`,12);
    return page;
  });
  const rows = adaptors.flatMap(a => {
    const {independent} = adaptorCoefficientPorts(a);
    return a.ports.map((p,i) => {
      const gamma = independent.indexOf(i);
      return [ref.get(a.id)!, tex`${i+1}\ \to\ ${ref.get(p.neighborId)}`, precise(p.resistance),
        gamma >= 0 ? tex`\gamma_{${gamma+1}}=${precise(p.coefficient)}` : i === a.adaptedPort ? tex`\rho=0\quad\text{${reflectionFree}}` : ''];
    });
  });
  const componentRows = sections.flatMap(section => elements.filter(e => e.sectionId === section.id).map(e => {
    const unit = e.kind === 'C' ? 'F' : e.kind === 'L' ? 'H' : '\\Omega';
    const value = (v: number) => tex`${precise(v)}\,\mathrm{${unit}}`;
    return [ref.get(e.id)!,tex`\text{${escapeLatexText(e.label)}}`,value(e.analogValue ?? e.value),value(e.value)];
  }));
  const values = componentRows.length ? tablePages(de ? 'WDF  —  Bauteilwerte' : 'WDF  —  Component values',
    de ? ['Element','Schaltbild','Analog','WDF'] : ['Element','Circuit','Analog','WDF'],
    [80,152,222,222],componentRows,'wdf','') : [];
  return [...diagrams, ...values, ...tablePages(de ? 'WDF  —  Torwiderstände und Koeffizienten' : 'WDF  —  Port resistances and coefficients',
    de ? ['Adaptor','Tor / Nachbar','Widerstand in Ohm','Signalfluss'] : ['Adaptor','Port / neighbor','Resistance in ohms','Signal flow'],
    [92,130,208,246],rows,'wdf','',18)];
}
