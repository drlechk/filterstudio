import { useEffect, useImperativeHandle, type Ref, useMemo, useRef, useState, type ReactNode } from 'react';
import { Background, BackgroundVariant, BaseEdge, ConnectionLineType, Controls, getSmoothStepPath, Handle, Position, ReactFlow, ReactFlowProvider, type Edge, type EdgeProps,
  useReactFlow, type Node, type NodeProps, type XYPosition } from '@xyflow/react';
import { AlignHorizontalDistributeCenter, GripVertical, Redo2, Trash2, Undo2 } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { example, inputs, maxBlocks, operators, type Block, type Graph, type Operator } from '../lib/playground';
import { CIRCUIT_GRID, CIRCUIT_SNAP_GRID } from '../lib/circuit-layout';
import { blockHeight, blockWidth, drawRoutes, freePosition, portY, removeBlock, routeGraph, straightenGraph, wireId,
  type WireDrawing } from '../lib/playground-layout';
import { analyzeGraph, graphError } from '../lib/playground-analysis';
import { graphTransfer } from '../lib/digital-formulas';
import type { PlaygroundScales } from '../lib/playground-export';
import { signalAnalysis } from '../lib/filter-bank';
import { downloadFile } from '../lib/project';
import type { FrequencyScale, MagnitudeScale } from '../lib/plot-scales';
import type { PhaseMode } from '../lib/phase';
import { MathView } from './MathView';
import { Sequence } from './FirConstruction';
import { RootDiagram } from './PoleZeroPlot';
import { ResponsePlot } from './ResponsePlot';
import { ScreenshotButton } from './ScreenshotButton';
import '@xyflow/react/dist/style.css';
import './CircuitEditor.css';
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
      style={{ top: portY(i) }} />)}
    {count === 2 && <span className="lab-signs">+<br/>{data.type === 'add' ? '+' : '−'}</span>}
    <strong>{symbols[data.type]}{(data.type === 'multiply' || data.type === 'divide') && ' ' + number(data.factor, 6)}</strong>
    <small>{names[data.type]}</small>
    {data.type !== 'out' && <Handle type="source" position={Position.Right} style={{ top: portY() }} />}
  </div>;
}
const nodeTypes = { operation: Operation };
type GraphEdge = Edge<WireDrawing, 'wire'>;
function Wire(props: EdgeProps<GraphEdge>) {
  const { id, sourceX, sourceY, targetX, targetY, style, data } = props;
  // During a drag, follow the live handles without running the grid search
  // on every pointer event. Old off-grid projects also use this preview.
  const path = data?.path ?? (sourceX >= targetX
    ? `M${sourceX} ${sourceY} h24 V${Math.max(sourceY, targetY) + 60} H${targetX - 24} V${targetY} H${targetX}`
    : getSmoothStepPath({ ...props, borderRadius: 0 })[0]);
  return <>
    <BaseEdge id={id} style={style} interactionWidth={20} path={path} />
    <path d={`M${targetX - 7} ${targetY} l-13 -6 v12 Z`} fill={style?.stroke} pointerEvents="none" />
    {data?.junctions.map(p => <circle key={p.x + ':' + p.y} cx={p.x} cy={p.y} r={4}
      fill={style?.stroke} pointerEvents="none" />)}
  </>;
}
const edgeTypes = { wire: Wire };
const fitOptions = { padding: .18, maxZoom: 1.3, minZoom: .005 };
const dragType = 'application/filterstudio-operator';
type Props = { scalesRef: Ref<PlaygroundScales>; graph: Graph; change: (g: Graph) => void; selector: ReactNode; undo?: () => void; redo?: () => void };

function GraphEditor({ scalesRef, graph, change, selector, undo, redo }: Props) {
  const { t, theme } = usePreferences();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const names = useNames();
  const area = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<string>();
  const [wire, setWire] = useState<string>();
  const [drag, setDrag] = useState<{ id: string; position: XYPosition }>();
  const current = graph.blocks.find(b => b.id === selected);
  const removable = current && current.type !== 'in' && current.type !== 'out';
  function pick(id?: string, edge?: string) { select(id); setWire(edge); }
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
  const result = useMemo(() => {
    try { return { data: analyzeGraph(graph) }; }
    catch (e) { return { error: (e as Error).message }; }
  }, [graph]);
  function add(type: Operator, client?: XYPosition) {
    if (!operators.includes(type) || graph.blocks.length >= maxBlocks) return;
    const rect = area.current!.getBoundingClientRect();
    const pos = screenToFlowPosition(client ?? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const id = crypto.randomUUID();
    const { x, y } = freePosition(graph.blocks, { x: pos.x - blockWidth / 2, y: pos.y - blockHeight / 2 });
    change({ ...graph, blocks: [...graph.blocks, { type, id, x, y, factor: type === 'divide' ? 2 : 0.5 }] });
    pick(id);
    if (!client) fit();
  }
  function remove() {
    if (removable) change(removeBlock(graph, current.id));
    else if (wire !== undefined) change({ ...graph, links: graph.links.filter(e => wireId(e) !== wire) });
    pick();
  }
  function align() {
    const next = straightenGraph(graph);
    if (next !== graph) change(next);
    fit();
  }
  const drawings = useMemo(() => {
    try { return drawRoutes(routeGraph(graph)); }
    catch {
      // Manually placed blocks may leave no routing channel. Keep all
      // connections editable so the user can move or straighten the graph.
      return new Map<string, WireDrawing>();
    }
  }, [graph]);
  const nodes: GraphNode[] = graph.blocks.map(b => ({
    id: b.id, type: 'operation', position: drag?.id === b.id ? drag.position : { x: b.x, y: b.y },
    data: b, selected: selected === b.id, width: blockWidth, height: blockHeight, ariaLabel: names[b.type],
  }));
  const edges: GraphEdge[] = graph.links.map(e => {
    const id = wireId(e);
    const color = id === wire ? 'var(--accent)' : 'var(--circuit-wire)';
    return {
      id, source: e.from, target: e.to, targetHandle: String(e.port),
      selected: id === wire, type: 'wire', data: drag ? undefined : drawings.get(id),
      style: { stroke: color, strokeWidth: 1.8 },
    };
  });
  const deleteLabel = t('Auswahl löschen', 'Delete selection');
  return <main className="studio-layout lab" onKeyDown={event => {
    if ((event.target as HTMLElement).closest('input, select, textarea, [contenteditable]')) return;
    if (event.key === 'Escape') pick();
    if ((event.key === 'Delete' || event.key === 'Backspace') && (removable || wire !== undefined)) {
      event.preventDefault();
      remove();
    }
  }}>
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
            <button type="button" className="circuit-align-button" onClick={align}
              title={t('Bausteine von links nach rechts ausrichten und Leitungen neu führen.', 'Arrange blocks from left to right and reroute wires.')}>
              <AlignHorizontalDistributeCenter size={15}/>{t('Ausrichten', 'Straighten graph')}
            </button>
            <button type="button" className="circuit-clear-button" disabled={graph.blocks.length === 2 && !graph.links.length}
              onClick={() => { change(example('blank', graph.rate)); pick(); fit(); }}
              title={t('Alle Bausteine und Leitungen entfernen. Rückgängig ist möglich.', 'Remove all blocks and wires. This can be undone.')}>
              <Trash2 size={15}/>{t('Graph leeren', 'Clear graph')}
            </button>
            <span className="toolbar-separator" />
            <button className="icon-button" disabled={!undo} onClick={() => { pick(); undo?.(); fit(); }}
              title={t('Rückgängig', 'Undo')} aria-label={t('Rückgängig', 'Undo')}><Undo2 size={16}/></button>
            <button className="icon-button" disabled={!redo} onClick={() => { pick(); redo?.(); fit(); }}
              title={t('Wiederholen', 'Redo')} aria-label={t('Wiederholen', 'Redo')}><Redo2 size={16}/></button>
          </div>
        </div>
        <div className="circuit-canvas lab-canvas" ref={area} tabIndex={0}
          onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
          onDrop={event => { event.preventDefault(); add(event.dataTransfer.getData(dragType) as Operator, { x: event.clientX, y: event.clientY }); }}>
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} fitView fitViewOptions={fitOptions}
            colorMode={theme} minZoom={fitOptions.minZoom} deleteKeyCode={null} nodesConnectable multiSelectionKeyCode={null}
            snapToGrid snapGrid={CIRCUIT_SNAP_GRID} connectionLineType={ConnectionLineType.Step}
            connectionRadius={24} connectionLineStyle={{ stroke: 'var(--accent)', strokeWidth: 1.6 }}
            aria-label={t('Interaktiver Signalflussgraph', 'Interactive signal-flow graph')}
            onNodesChange={changes => {
              for (const edit of changes) {
                if (edit.type === 'select' && edit.selected) pick(edit.id);
                if (edit.type === 'position' && edit.position && !edit.dragging) {
                  const pos = freePosition(graph.blocks, edit.position, edit.id);
                  const block = graph.blocks.find(b => b.id === edit.id);
                  if (block && (pos.x !== block.x || pos.y !== block.y))
                    change({ ...graph, blocks: graph.blocks.map(b => b === block ? { ...b, ...pos } : b) });
                }
              }
            }}
            onEdgesChange={changes => {
              for (const edit of changes) if (edit.type === 'select' && edit.selected) pick(undefined, edit.id);
            }}
            onPaneClick={() => pick()} onNodeClick={(_, node) => pick(node.id)}
            onEdgeClick={(_, edge) => pick(undefined, edge.id)}
            onNodeDragStart={(_, node) => pick(node.id)}
            onNodeDrag={(_, node) => setDrag({ id: node.id, position: node.position })}
            onNodeDragStop={() => setDrag(undefined)}
            onConnect={e => {
              const port = e.targetHandle === '1' ? 1 : 0;
              const links = graph.links.filter(l => l.to !== e.target || l.port !== port);
              change({ ...graph, links: [...links, { from: e.source, to: e.target, port }] });
              pick();
            }}>
            <Background id="playground" variant={BackgroundVariant.Dots} gap={CIRCUIT_GRID} color="var(--circuit-grid)" size={1} />
            <Controls orientation="horizontal" showInteractive={false} />
          </ReactFlow>
        </div>
        <div className="lab-hint">
          {removable || wire !== undefined ? <>
            <span>{current ? names[current.type] : t('Leitung', 'Wire')}</span>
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
            <button type="button" className="circuit-clear-button" onClick={remove} title={deleteLabel + ' · Del'}>
              <Trash2 size={15}/>{deleteLabel}
            </button>
          </> : <span role="status">{graph.links.length && !drawings.size
            ? t('Mit „Ausrichten“ Platz für die Leitungen schaffen.', 'Use Straighten graph to make room for the wires.')
            : result.data?.unused
            ? t(`${result.data.unused} Blöcke außerhalb des Ausgangspfads.`, `${result.data.unused} blocks outside the output path.`)
            : t('Baustein oder Leitung zum Bearbeiten oder Löschen auswählen.', 'Select a block or wire to edit or delete it.')}</span>}
        </div>
      </section>
      {result.data ? <>
        <Results scalesRef={scalesRef} data={result.data} rate={graph.rate} />
        <RootDiagram custom roots={[result.data]} />
      </> : <aside className="lab-help" role="status">
        <h3>{t('Signalweg prüfen', 'Check the signal path')}</h3>
        <p>{graphError(result.error!, t)}</p>
        <p>{t('Ein Ausgang kann mehrere Eingänge speisen. Beim Subtrahierer wird der untere Eingang vom oberen abgezogen.',
          'One output can feed several inputs. A subtractor takes the lower input away from the upper input.')}</p>
        <p>{t('Sobald der Signalweg vollständig ist, erscheinen hier die Pole und Nullstellen.',
          'Poles and zeros appear here once the signal path is complete.')}</p>
      </aside>}
    </div>
  </main>;
}

function Results({ data, rate, scalesRef }: Pick<Props, 'scalesRef'> & { data: ReturnType<typeof analyzeGraph>; rate: number }) {
  const { t } = usePreferences();
  const [index, select] = useState(0);
  const [mode, setMode] = useState<'magnitude' | 'phase'>('magnitude');
  const [frequencyScale, onFrequencyScaleChange] = useState<FrequencyScale>('linear');
  const [magnitudeScale, onMagnitudeScaleChange] = useState<MagnitudeScale>('db');
  const [phaseMode, onPhaseModeChange] = useState<PhaseMode>('unwrapped');
  const [dbRange, onDbRangeChange] = useState(0);
  const analysis = useMemo(() => signalAnalysis(data.transfer), [data]);
  useImperativeHandle(scalesRef, () => ({ frequencyScale, magnitudeScale, phaseMode, dbRange }),
    [frequencyScale, magnitudeScale, phaseMode, dbRange]);
  return <section className="results-panel digital-details">
    <div>
        <MathView title={t('Übertragungsfunktion', 'Transfer function')}
          latex={graphTransfer(data)} />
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
    <Sequence title={t('Impulsantwort', 'Impulse response')} symbol="h"
      values={data.impulse} color="var(--trace-s21)" index={Math.min(index, data.impulse.length - 1)} select={select} />
  </section>;
}

export default function DigitalPlayground(props: Props) {
  return <ReactFlowProvider><GraphEditor {...props} /></ReactFlowProvider>;
}
