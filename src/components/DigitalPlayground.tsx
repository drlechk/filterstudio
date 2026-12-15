import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Background, BaseEdge, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, type EdgeProps,
  useReactFlow, type Node, type NodeProps, type XYPosition } from '@xyflow/react';
import { GripVertical, Redo2, Trash2, Undo2 } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { example, inputs, maxBlocks, operators, type Block, type Graph, type Operator } from '../lib/playground';
import { analyzeGraph } from '../lib/playground-analysis';
import { sum } from '../lib/digital-formulas';
import { signalAnalysis } from '../lib/filter-bank';
import { downloadFile } from '../lib/project';
import type { FrequencyScale, MagnitudeScale } from '../lib/plot-scales';
import type { PhaseMode } from '../lib/phase';
import { MathView } from './MathView';
import { Sequence } from './FirConstruction';
import { RootDiagram } from './PoleZeroPlot';
import { ResponsePlot } from './ResponsePlot';
import { ScreenshotButton } from './ScreenshotButton';
import './DigitalDetails.css';
import './DigitalPlayground.css';

const symbols = { in: 'x[n]', out: 'y[n]', delay: 'z⁻¹', add: '+', subtract: '−', multiply: '×', divide: '÷' };
function useNames() {
  const { t } = usePreferences();
  return { in: t('Eingang', 'Input'), out: t('Ausgang', 'Output'), delay: t('Verzögerer', 'Delay'),
    add: t('Addierer', 'Adder'), subtract: t('Subtrahierer', 'Subtractor'),
    multiply: t('Multiplikator', 'Multiplier'), divide: t('Divisor', 'Divider') };
}
type GraphNode = Node<Block, 'operation'>;
function Operation({ data }: NodeProps<GraphNode>) {
  const names = useNames();
  const { number } = usePreferences();
  const count = inputs(data.type);
  return <div className="lab-operation" data-kind={data.type}>
    {Array.from({ length: count }, (_, i) => <Handle key={i} id={String(i)} type="target" position={Position.Left}
      style={{ top: count === 1 ? '50%' : i ? '75%' : '25%' }} />)}
    {count === 2 && <span className="lab-signs">+<br/>{data.type === 'add' ? '+' : '−'}</span>}
    <strong>{symbols[data.type]}{(data.type === 'multiply' || data.type === 'divide') && ' ' + number(data.factor, 6)}</strong>
    <small>{names[data.type]}</small>
    {data.type !== 'out' && <Handle type="source" position={Position.Right} />}
  </div>;
}
const nodeTypes = { operation: Operation };
// A return wire at the same height as its source would run through both blocks.
function ReturnWire({ sourceX, sourceY, targetX, targetY, ...props }: EdgeProps) {
  const y = Math.max(sourceY, targetY) + 52;
  return <BaseEdge id={props.id} style={props.style} markerEnd={props.markerEnd}
    path={`M${sourceX} ${sourceY} h22 V${y} H${targetX - 22} V${targetY} H${targetX}`} />;
}
const edgeTypes = { feedback: ReturnWire };
const fitOptions = { padding: .17, maxZoom: 1.3 };
const dragType = 'application/filterstudio-operator';
type Props = { graph: Graph; change: (g: Graph) => void; selector: ReactNode; undo?: () => void; redo?: () => void };

function GraphEditor({ graph, change, selector, undo, redo }: Props) {
  const { t, theme } = usePreferences();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const names = useNames();
  const area = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<string>();
  const [wire, setWire] = useState<number>();
  const [drag, setDrag] = useState<{ id: string; position: XYPosition }>();
  const current = graph.blocks.find(b => b.id === selected);
  const removable = current && current.type !== 'in' && current.type !== 'out';
  function pick(id?: string, edge?: number) { select(id); setWire(edge); }
  const fit = () => requestAnimationFrame(() => { void fitView(fitOptions); });
  useEffect(() => {
    const canvas = area.current!;
    let width = canvas.clientWidth;
    const observer = new ResizeObserver(() => {
      if (canvas.clientWidth === width) return;
      width = canvas.clientWidth;
      void fitView(fitOptions);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [fitView]);
  const errors: Record<string, string> = {
    open: t('Verbinde x[n] mit y[n] und belege alle Eingänge auf diesem Signalweg.', 'Connect x[n] to y[n] and wire every input along that path.'),
    loop: t('Direkte Rückkopplung. Füge einen Verzögerer in die Schleife ein.', 'Instantaneous feedback. Add a delay to the loop.'),
    zero: t('Division durch null. Ändere den Divisor.', 'Division by zero. Change the divisor.'),
    size: t('Bis zu 32 aktive Verzögerer können ausgewertet werden.', 'Up to 32 active delays can be analyzed.'),
    range: t('Zahlenbereich überschritten. Prüfe Faktoren und Rückkopplungen.', 'Numeric overflow. Check gains and feedback.'),
  };
  const result = useMemo(() => {
    try { return { data: analyzeGraph(graph) }; }
    catch (e) { return { error: (e as Error).message }; }
  }, [graph]);
  function add(type: Operator, client?: XYPosition) {
    if (!operators.includes(type) || graph.blocks.length >= maxBlocks) return;
    const rect = area.current!.getBoundingClientRect();
    const pos = screenToFlowPosition(client ?? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const id = crypto.randomUUID();
    let x = pos.x - 55, y = pos.y - 28;
    if (!client) while (graph.blocks.some(n => Math.abs(n.x - x) < 112 && Math.abs(n.y - y) < 58)) {
      y += 78;
      if (y > pos.y + 175) { y = pos.y - 110; x += 135; }
    }
    change({ ...graph, blocks: [...graph.blocks, { type, id, x, y, factor: type === 'divide' ? 2 : 0.5 }] });
    pick(id);
    if (!client) fit();
  }
  function remove() {
    if (removable) change({ ...graph, blocks: graph.blocks.filter(b => b !== current),
      links: graph.links.filter(e => e.to !== selected && e.from !== selected) });
    else if (wire !== undefined) change({ ...graph, links: graph.links.filter((_, i) => i !== wire) });
    pick();
  }
  const nodes: GraphNode[] = graph.blocks.map(b => ({
    id: b.id, type: 'operation', position: drag?.id === b.id ? drag.position : { x: b.x, y: b.y },
    data: b, selected: selected === b.id, width: 110, height: 56, ariaLabel: names[b.type],
  }));
  const positions = new Map(nodes.map(n => [n.id, n.position.x]));
  const edges = graph.links.map((e, i) => ({
    id: e.to + ':' + e.port, source: e.from, target: e.to, targetHandle: String(e.port),
    selected: i === wire, type: positions.get(e.from)! >= positions.get(e.to)! ? 'feedback' : 'smoothstep',
    style: { stroke: i === wire ? 'var(--accent)' : 'var(--circuit-wire)', strokeWidth: 1.8 },
    markerEnd: { type: MarkerType.ArrowClosed, color: i === wire ? 'var(--accent)' : 'var(--circuit-wire)' },
  }));
  return <main className="studio-layout lab">
    <aside className="sidebar">
      {selector}
      <div className="lab-palette">
        <h2>{t('Digitale Bausteine', 'Digital blocks')}</h2>
        <p>{t('Auf die Fläche ziehen oder anklicken. Verbinde rechts mit links. Ein neuer Draht ersetzt den bisherigen am Eingang.',
          'Drag onto the canvas or click to add. Connect right to left. A new wire replaces the previous one at that input.')}</p>
        {operators.map(type => <button key={type} className="lab-tool" disabled={graph.blocks.length >= maxBlocks}
          aria-label={names[type]} draggable onDragStart={event => {
            event.dataTransfer.setData(dragType, type);
            event.dataTransfer.effectAllowed = 'copy';
          }} onClick={() => add(type)}>
          <b>{symbols[type]}</b>{names[type]}<GripVertical size={15}/>
        </button>)}
        {graph.blocks.length >= maxBlocks && <small>{t('Maximal 100 Blöcke.', 'Maximum 100 blocks.')}</small>}
        <label>{t('Abtastrate', 'Sample rate')} · Hz
          <input type="number" min={1} max={1e15} value={graph.rate} onChange={event => {
            const rate = event.target.valueAsNumber;
            if (rate >= 1 && rate <= 1e15) change({ ...graph, rate });
          }} />
        </label>
        <p>{t('Faktoren sind konstant, damit das System linear bleibt. Rückkopplungen brauchen mindestens ein z⁻¹.',
          'Constant gains keep the system linear. Feedback paths require at least one z⁻¹.')}</p>
      </div>
    </aside>
    <div className="digital-workspace">
      <section className="circuit-panel">
        <div className="panel-toolbar">
          <div className="panel-title">
            <h2>{t('Signalflussgraph', 'Signal-flow graph')}</h2>
            <ScreenshotButton scope=".circuit-panel" target=".react-flow" name="Digital Playground" />
            <select aria-label={t('Vorlage laden', 'Load example')} value="" onChange={e => {
              change(example(e.target.value as Parameters<typeof example>[0], graph.rate)); pick(); fit();
            }}>
              <option disabled value="">{t('Vorlage laden', 'Load example')}</option>
              <option value="blank">{t('Leere Fläche', 'Empty canvas')}</option>
              <option value="fir">{t('FIR · Mittelwert', 'FIR · Moving average')}</option>
              <option value="iir">{t('IIR · Glättung', 'IIR · Smoothing')}</option>
            </select>
          </div>
          <div className="canvas-actions">
            {current && (current.type === 'multiply' || current.type === 'divide') && <label>
              {current.type === 'divide' ? 'Divisor' : t('Faktor', 'Gain')}
              <input key={current.id + current.factor} type="number" step="any" min={-1e6} max={1e6}
                defaultValue={current.factor} onKeyDown={e => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') { e.currentTarget.value = String(current.factor); e.currentTarget.blur(); }
                }} onBlur={e => {
                  const factor = e.target.valueAsNumber;
                  if (!Number.isFinite(factor) || Math.abs(factor) > 1e6) e.target.value = String(current.factor);
                  else if (factor !== current.factor) change({ ...graph, blocks: graph.blocks.map(b => b === current ? { ...b, factor } : b) });
                }} />
            </label>}
            <button type="button" className="icon-button" disabled={!removable && wire === undefined} onClick={remove}
              aria-label={t('Auswahl löschen', 'Delete selection')}><Trash2 size={16}/></button>
            <button className="icon-button" disabled={!undo} onClick={() => { pick(); undo?.(); }} aria-label={t('Rückgängig', 'Undo')}><Undo2 size={16}/></button>
            <button className="icon-button" disabled={!redo} onClick={() => { pick(); redo?.(); }} aria-label={t('Wiederholen', 'Redo')}><Redo2 size={16}/></button>
          </div>
        </div>
        <div className="lab-canvas" ref={area} tabIndex={0} onKeyDown={event => {
          if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(); }
        }} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
          onDrop={event => { event.preventDefault(); add(event.dataTransfer.getData(dragType) as Operator, { x: event.clientX, y: event.clientY }); }}>
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} fitView fitViewOptions={fitOptions}
            colorMode={theme} minZoom={.05} deleteKeyCode={null} nodesConnectable multiSelectionKeyCode={null}
            onPaneClick={() => pick()} onNodeClick={(_, node) => pick(node.id)}
            onEdgeClick={(_, edge) => pick(undefined, edges.findIndex(e => e.id === edge.id))}
            onNodeDrag={(_, node) => setDrag({ id: node.id, position: node.position })}
            onNodeDragStop={(_, node) => {
              setDrag(undefined);
              change({ ...graph, blocks: graph.blocks.map(b => b.id === node.id ? { ...b, ...node.position } : b) });
            }}
            onConnect={e => {
              const port = e.targetHandle === '1' ? 1 : 0;
              const links = graph.links.filter(l => l.to !== e.target || l.port !== port);
              change({ ...graph, links: [...links, { from: e.source, to: e.target, port }] });
              pick();
            }}>
            <Background gap={18} /><Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <div className="lab-hint" role="status">{result.data?.unused
          ? t(`${result.data.unused} Blöcke außerhalb des Ausgangspfads.`, `${result.data.unused} blocks outside the output path.`)
          : t('Faktor oder Divisor anklicken und oben bearbeiten. Leitung zum Löschen auswählen.', 'Click a gain or divider to edit it above. Select a wire to delete it.')}</div>
      </section>
      {result.data ? <>
        <Results data={result.data} rate={graph.rate} />
        <RootDiagram custom roots={[result.data]} />
      </> : <aside className="lab-help" role="status">
        <h3>{t('Signalweg prüfen', 'Check the signal path')}</h3>
        <p>{errors[result.error!] ?? errors.range}</p>
        <p>{t('Ein Ausgang kann mehrere Eingänge speisen. Beim Subtrahierer wird der untere Eingang vom oberen abgezogen.',
          'One output can feed several inputs. A subtractor takes the lower input away from the upper input.')}</p>
        <p>{t('Sobald der Signalweg vollständig ist, erscheinen hier die Pole und Nullstellen.',
          'Poles and zeros appear here once the signal path is complete.')}</p>
      </aside>}
    </div>
  </main>;
}

function Results({ data, rate }: { data: ReturnType<typeof analyzeGraph>; rate: number }) {
  const { t } = usePreferences();
  const [index, select] = useState(0);
  const [mode, setMode] = useState<'magnitude' | 'phase'>('magnitude');
  const [frequencyScale, onFrequencyScaleChange] = useState<FrequencyScale>('linear');
  const [magnitudeScale, onMagnitudeScaleChange] = useState<MagnitudeScale>('db');
  const [phaseMode, onPhaseModeChange] = useState<PhaseMode>('unwrapped');
  const [dbRange, onDbRangeChange] = useState(0);
  const analysis = useMemo(() => signalAnalysis(data.transfer), [data]);
  const powers = data.den.map((_, i) => i ? `z^{-${i}}` : '');
  return <section className="results-panel digital-details">
    <div>
        <MathView title={t('Übertragungsfunktion', 'Transfer function')}
          latex={`H(z)=\\frac{${sum(data.num, powers)}}{${sum(data.den, powers)}}`} />
        <div className="detail-caption">
          <h3>{t('Frequenzgang', 'Frequency response')}</h3>
          <div className="segmented">
            <button className={mode === 'magnitude' ? 'active' : ''} onClick={() => setMode('magnitude')}>{t('Betrag', 'Magnitude')}</button>
            <button className={mode === 'phase' ? 'active' : ''} onClick={() => setMode('phase')}>Phase</button>
          </div>
        </div>
        <ResponsePlot signal playground analysis={analysis} mode={mode} points={1201} min={frequencyScale === 'linear' ? 0 : rate / 20000}
          max={rate / 2} cutoff={-1} onExport={csv => downloadFile('playground.csv', csv, 'text/csv')}
          {...{ frequencyScale, onFrequencyScaleChange, magnitudeScale, onMagnitudeScaleChange, phaseMode, onPhaseModeChange, dbRange, onDbRangeChange }} />
    </div>
    <Sequence title={t('Impulsantwort', 'Impulse response')} symbol="h" width={760}
      values={data.impulse} color="var(--trace-s21)" index={Math.min(index, data.impulse.length - 1)} select={select} />
  </section>;
}

export default function DigitalPlayground(props: Props) {
  return <ReactFlowProvider><GraphEditor {...props} /></ReactFlowProvider>;
}
