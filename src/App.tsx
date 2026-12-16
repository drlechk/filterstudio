import type { SimulationTarget } from "./simulator/Simulator";
import { example } from "./lib/playground";
import type { PlaygroundScales } from "./lib/playground-export";
import type { DigitalExport } from "./lib/digital-export";
import { ScreenshotButton } from './components/ScreenshotButton';
import { CauerVariantControl } from "./components/CauerVariantControl";
import {
  memo,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Activity,
  AlignHorizontalDistributeCenter,
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Code2,
  Download,
  FileJson,
  FolderOpen,
  Grip,
  GitFork,
  Info,
  Maximize,
  Minus,
  MousePointer2,
  Moon,
  Sun,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Waves,
  X,
} from "lucide-react";
import { CircuitEditor } from "./components/CircuitEditor";
import { WdfView, type WdfRepresentation } from "./components/WdfView";
import { WdfPlotPanel } from "./components/WdfPlotPanel";
import { DetachCanvasButton } from "./components/DetachCanvasButton";
import { detachedCanvasRoute, detachedCanvasUrl, type CanvasSession, type CanvasSnapshot, type CanvasView, type CanvasWriter, type DetachedView } from "./lib/detached-canvas";
import { useCanvasHost, useDetachedCanvas } from "./lib/use-detached-canvas";
import "./components/DetachedCanvas.css";
import { ProjectTabs } from "./components/ProjectTabs";
import { SiteFooter } from "./components/SiteFooter";
import { createFilterTab, workspaceReducer, type Workspace } from "./lib/workspace";
import { MIN_PASSBAND_RIPPLE, MAX_PASSBAND_RIPPLE, MAX_CIRCUIT_NODES, MAX_CIRCUIT_SECTIONS, MIN_LOAD_IMPEDANCE, nearestFilterOrder, filterOrderLimits, minimumStopbandAttenuation } from "./lib/filter-limits";
import { useRemoteWorkspace } from "./lib/use-remote-workspace";
import { hasHalfPowerCutoff } from "./lib/monotonic";
import { checkRevision, RemoteError, type RemoteController, type RemoteTab } from "./lib/remote-protocol";
import { ComponentValueInput } from "./components/ComponentValueInput";
import { PositiveInput } from "./components/PositiveInput";
import { PrototypeParameterControls } from "./components/PrototypeParameterControls";
import { FrequencyInput } from "./components/FrequencyInput";
import { frequencyUnits, type FrequencyUnit } from "./lib/frequency-units";
import { ComponentRoundingControls } from "./components/ComponentRoundingControls";
import { DEFAULT_COMPONENT_PRECISION } from "./lib/component-rounding";
import { formatComponentLabel } from "./lib/component-units";
import { ResponsePlot } from "./components/ResponsePlot";
import type { PhaseMode } from "./lib/phase";
import { useResponseRange } from "./components/useResponseRange";
import type { FrequencyScale, MagnitudeScale } from "./lib/plot-scales";
import { Formula, MathView } from "./components/MathView";
import { SectionMatrixView } from "./components/SectionMatrixView";
import { ApproximationView } from "./components/ApproximationView";
import { ToleranceControls } from "./components/ToleranceControls";
import { LadderStartControl } from "./components/LadderStartControl";
import { LoadImpedanceControl } from "./components/LoadImpedanceControl";
import { FilterCatalog } from "./components/FilterCatalog";
import { TolerancePlot } from "./components/TolerancePlot";
import {
  defaultTolerance,
  designTolerance,
  toleranceEdges,
} from "./lib/tolerance";
import { filterApproximation } from "./lib/approximation";
import {
  analyzeNetwork,
  decibels,
  magnitude,
  type Complex,
  formatEngineering as engineering,
  sweepNetwork,
} from "./lib/network";
import { usePreferences } from "./lib/preferences";
type Translator = (de: string, en: string) => string;
import { synthesize } from "./lib/synthesis";
import { CIRCUIT_SPACING, snapCircuitCoordinate, straightenCircuit } from "./lib/circuit-layout";
import {
  bandEdges,
  filterDegree,
  isBandResponse,
  responseNames,
  MIN_RELATIVE_BANDWIDTH,
} from "./lib/frequency";
import {
  createCircuit,
  defaultSettings,
  downloadFile,
  orderedSections,
  parseProject,
} from "./lib/project";
import type {
  CircuitNode,
  CircuitWire,
  DigitalDesign,
  FilterFamily,
  FilterSettings,
  Project,
  Section,
  ToleranceSpec,
} from "./lib/types";

import type { BankTuning } from "./simulator/tuning";
import type { CompiledBlock } from "./lib/filter-bank";
import { defaultDigital, parameterDesign } from "./lib/digital";

import { studioModules } from "./studio-modules";

const DetachedAnalyzer = lazy(studioModules.analyzer);
const FilterDesigner = lazy(studioModules.designer);
const DigitalPlayground = lazy(() => import("./components/DigitalPlayground"));
type StudioMode = "playground" | "composer" | "bank" | "simulator";
const Simulator = lazy(studioModules.simulator);
const ManualPage = lazy(studioModules.manual);
const openManual = (section: string) => window.open(`?manual#${section}`, "_blank", "noopener");
const AcknowledgementsPage = lazy(studioModules.credits);
const CircuitExportDialog = lazy(studioModules.exportDialog);
const isAcknowledgementsPage = () => window.location.hash.startsWith("#acknowledgements");

const familyNames: Record<FilterFamily, string> = {
  butterworth: "Butterworth",
  chebyshev: "Chebyshev I",
  chebyshev2: "Chebyshev II",
  cauer: "Cauer",
  bessel: "Bessel",
  legendre: "Legendre",
  "linkwitz-riley": "Linkwitz–Riley",
};
const getFamilyDescriptions = (t: Translator) => ({
  butterworth: t("Maximal flacher Durchlassbereich", "Maximally flat passband"),
  chebyshev: t("Welligkeit im Durchlassbereich", "Passband ripple"),
  chebyshev2: t("Invers · Welligkeit im Sperrbereich", "Inverse · stopband ripple"),
  cauer: t("Elliptisch · steile Filterflanken", "Elliptic · steep roll-off"),
  bessel: t("Thomson · flache Gruppenlaufzeit", "Thomson · flat group delay"),
  legendre: t("Papoulis · monoton ohne Welligkeit", "Papoulis · monotonic, no ripple"),
  "linkwitz-riley": t("Butterworth² · Übernahme bei −6 dB", "Butterworth² · crossover at −6 dB"),
});
const getPalette = (t: Translator) => [
  {
    key: "L-series",
    name: t("Induktivität", "Inductor"),
    label: "L",
    description: t("Serienzweig", "Series branch"),
    glyph: "coil",
  },
  {
    key: "C-shunt",
    name: t("Kapazität", "Capacitor"),
    label: "C",
    description: t("Querzweig nach Masse", "Shunt to ground"),
    glyph: "capacitor",
  },
  {
    key: "C-series",
    name: t("Kapazität", "Capacitor"),
    label: "C",
    description: t("Serienzweig", "Series branch"),
    glyph: "capacitor",
  },
  {
    key: "L-shunt",
    name: t("Induktivität", "Inductor"),
    label: "L",
    description: t("Querzweig nach Masse", "Shunt to ground"),
    glyph: "coil",
  },
  {
    key: "R-series",
    name: t("Widerstand", "Resistor"),
    label: "R",
    description: t("Serienzweig", "Series branch"),
    glyph: "resistor",
  },
  {
    key: "R-shunt",
    name: t("Widerstand", "Resistor"),
    label: "R",
    description: t("Querzweig nach Masse", "Shunt to ground"),
    glyph: "resistor",
  },
  {
    key: "LC-shunt-series",
    name: t("LC-Serienkreis", "Series LC resonator"),
    label: "LC",
    description: t("Querzweig · Sperrstelle", "Shunt · transmission zero"),
    glyph: "resonator",
  },
  {
    key: "LC-series-parallel",
    name: t("LC-Parallelkreis", "Parallel LC resonator"),
    label: "LC",
    description: t("Serienzweig · Sperrstelle", "Series · transmission zero"),
    glyph: "resonator",
  },
];
const initialSynthesis = synthesize(defaultSettings);
const initialProject: Project = {
  version: 1,
  name: "Mein erster Filter",
  settings: defaultSettings,
  ...createCircuit(initialSynthesis.sections),
  z2: initialSynthesis.z2,
  sweep: { min: defaultSettings.cutoff / 10, max: defaultSettings.cutoff * 10, points: 601 },
};
function Glyph({ kind }: { kind: string }) {
  return (
    <svg
      width="43"
      height="24"
      viewBox="0 0 48 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      {kind === "coil" ? (
        <path d="M1 14h8c0-13 7-13 7 0 0-13 7-13 7 0 0-13 7-13 7 0 0-13 7-13 7 0h10" />
      ) : kind === "capacitor" ? (
        <path d="M1 13h19m0-9v18m8-18v18m0-9h19" />
      ) : kind === "resistor" ? (
        <>
          <path d="M1 13h11m24 0h11" />
          <rect x="12" y="7" width="24" height="12" />
        </>
      ) : (
        <>
          <path d="M1 13h8m30 0h8M9 6h12m7 0h11M9 6v15h30V6m-18-4v8m7-8v8M17 21c0-10 7-10 7 0 0-10 7-10 7 0" />
        </>
      )}
    </svg>
  );
}

function dbReadout(db: number, language: "de" | "en") {
  return db <= -160
    ? "≤ −160"
    : (Math.abs(db) < 0.005 ? 0 : db).toLocaleString(
        language === "de" ? "de-DE" : "en-US",
        {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
          useGrouping: false,
        },
      );
}

export default function App() {
  const [detached] = useState(() => detachedCanvasRoute(window.location.hash));
  const [analyzer] = useState(() => /^#analyzer\/([a-f0-9-]+)$/.exec(window.location.hash)?.[1]);
  if (new URLSearchParams(window.location.search).has("manual")) return <Suspense fallback={<main aria-busy="true" />}><ManualPage /></Suspense>;
  if (analyzer) return <Suspense fallback={null}><DetachedAnalyzer id={analyzer} /></Suspense>;
  return detached ? <DetachedCanvasApp {...detached} /> : <StudioApp />;
}

const noOperation = () => {};
type DetachedState = { session: CanvasSession; writer: CanvasWriter; snapshot: CanvasSnapshot; connected: boolean };

function DetachedCanvasApp({ id, view }: { id: string; view: DetachedView }) {
  const { t } = usePreferences();
  const connection = useDetachedCanvas(id);
  if (!connection.snapshot || !connection.session || !connection.writer) return <main className="detached-unavailable">
    <h1>{t('Die ursprüngliche Ansicht ist nicht mehr erreichbar.', 'The original workspace is no longer available.')}</h1>
    <p>{t('Öffne das Projekt im Studio und kopple die gewünschte Ansicht erneut ab.', 'Open the project in the studio and detach the desired view again.')}</p>
    <a className="button primary" href="?studio">{t('Studio öffnen', 'Open studio')}</a>
  </main>;
  return <FilterWorkspace tabId={`detached-${id}`} active startingProject={connection.snapshot.project} startingDirty={false}
    initialView={view} detached={{ session: connection.session, writer: connection.writer, snapshot: connection.snapshot, connected: connection.connected }}
    registerRemote={noOperation} publishRemote={noOperation} remoteConnected={false} onOpenProject={noOperation}
    onTabChange={noOperation} onOpenAcknowledgements={noOperation} onFocusTab={noOperation} navigation={null} />;
}

function StudioApp() {
  const { t } = usePreferences();
  const [mode, setMode] = useState<StudioMode>("composer");
  const [showAcknowledgements, setShowAcknowledgements] = useState(isAcknowledgementsPage);
  const acknowledgementsReturnFocus = useRef<HTMLElement | null>(null);
  const openAcknowledgements = useCallback(() => {
    acknowledgementsReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    window.location.hash = "acknowledgements";
  }, []);
  const closeAcknowledgements = useCallback(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setShowAcknowledgements(false);
  }, []);
  useEffect(() => {
    const update = () => setShowAcknowledgements(isAcknowledgementsPage());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (showAcknowledgements || !acknowledgementsReturnFocus.current) return;
    const frame = requestAnimationFrame(() => acknowledgementsReturnFocus.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [showAcknowledgements]);
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    undefined,
    (): Workspace => {
      const tab = createFilterTab({
        ...initialProject,
        name: t("Mein erster Filter", "My first filter"),
      });
      return { tabs: [tab], activeId: tab.id };
    },
  );
  const nextNumber = useRef(2);
  const [windowId] = useState(() => crypto.randomUUID());
  const controllers = useRef(new Map<string, RemoteController>());
  const openFilters = useCallback((except: string) => Array.from(controllers.current.entries())
    .filter(([id]) => id !== except)
    .map(([, controller]) => controller.snapshot().project), []);
  const registerRemote = useCallback((id: string, controller: RemoteController | null) => {
    if (controller) controllers.current.set(id, controller);
    else controllers.current.delete(id);
  }, []);
  const remote = useRemoteWorkspace(
    () => ({ id: windowId, activeTabId: workspace.activeId, tabs: workspace.tabs.flatMap(tab => {
      const controller = controllers.current.get(tab.id);
      return controller ? [controller.snapshot()] : [];
    }) }),
    command => {
      if (command.action === "open") {
        const tab = createFilterTab(parseProject(command.project));
        dispatch({ type: "open", tab: { ...tab, dirty: true } });
      } else {
        const controller = controllers.current.get(command.tabId);
        if (!controller) throw new RemoteError(404, "Tab no longer exists.");
        if (command.action === "select") dispatch({ type: "select", id: command.tabId });
        else controller.execute(command);
      }
    },
  );
  useEffect(() => { remote.publish(); }, [workspace, remote.publish]);
  const newTab = () =>
    createFilterTab({
      ...initialProject,
      name: `Filter ${nextNumber.current++}`,
    });
  const openProject = useCallback((project: Project, showPlayground = false) => {
    dispatch({ type: "open", tab: createFilterTab(project) });
    setMode(showPlayground && project.playground ? "playground" : project.bank ? "bank" : "composer");
  }, []);
  const updateTab = useCallback((id: string, name: string, dirty: boolean) => {
    dispatch({ type: "update", id, name, dirty });
  }, []);
  const hasUnsavedChanges = workspace.tabs.some((tab) => tab.dirty);
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedChanges]);
  function closeTab(id: string) {
    const tab = workspace.tabs.find((tab) => tab.id === id);
    if (!tab) return;
    if (
      tab.dirty &&
      !window.confirm(
        t(
          `„${tab.name || "Unbenannter Filter"}“ enthält ungesicherte Änderungen oder einen noch nicht generierten Entwurf. Tab wirklich schließen?`,
          `“${tab.name || "Untitled filter"}” has unsaved changes or a design that has not been generated yet. Close this tab?`,
        ),
      )
    ) return;
    dispatch({
      type: "close",
      id,
      replacement: workspace.tabs.length === 1 ? newTab() : undefined,
    });
  }
  return <>
    {showAcknowledgements && <Suspense fallback={<main className="acknowledgements-page" aria-busy="true">{t("Credits werden geladen …", "Loading credits …")}</main>}>
      <AcknowledgementsPage onBack={closeAcknowledgements} />
    </Suspense>}
    {workspace.tabs.map((tab) => (
    // Keep each editor mounted to retain its drafts, undo history and viewport.
    <FilterWorkspace
      key={tab.id}
      tabId={tab.id}
      active={!showAcknowledgements && tab.id === workspace.activeId}
      mode={mode} setMode={setMode} openFilters={openFilters}
      startingProject={tab.initialProject}
      startingDirty={tab.dirty}
      registerRemote={registerRemote}
      publishRemote={remote.publish}
      remoteConnected={remote.connected}
      onOpenProject={openProject}
      onTabChange={updateTab}
      onOpenAcknowledgements={openAcknowledgements}
      onFocusTab={() => { closeAcknowledgements(); dispatch({ type: "select", id: tab.id }); }}
      navigation={(rename) =>
        tab.id === workspace.activeId && (
          <ProjectTabs
            onRename={rename}
            tabs={workspace.tabs}
            activeId={workspace.activeId}
            onSelect={(id) => dispatch({ type: "select", id })}
            onNew={() => dispatch({ type: "open", tab: newTab() })}
            onClose={closeTab}
          />
        )
      }
    />
  ))}
    <SiteFooter />
  </>;
}

const FilterWorkspace = memo(function FilterWorkspace({
  tabId,
  active,
  startingProject,
  startingDirty,
  registerRemote,
  publishRemote,
  remoteConnected,
  onOpenProject,
  onTabChange,
  onOpenAcknowledgements,
  onFocusTab,
  detached,
  mode = "composer", setMode, openFilters,
  initialView = "circuit",
  navigation,
}: {
  tabId: string;
  active: boolean;
  startingProject: Project;
  startingDirty: boolean;
  registerRemote: (id: string, controller: RemoteController | null) => void;
  publishRemote: () => void;
  remoteConnected: boolean;
  onOpenProject: (project: Project, showPlayground?: boolean) => void;
  onTabChange: (id: string, name: string, dirty: boolean) => void;
  onOpenAcknowledgements: () => void;
  onFocusTab: () => void;
  detached?: DetachedState;
  mode?: StudioMode; setMode?: (value: StudioMode) => void; openFilters?: (except: string) => Project[];
  initialView?: DetachedView;
  navigation: ((rename: (name: string) => void) => ReactNode) | null;
}) {
  const { language, setLanguage, theme, setTheme, circuitSymbols, setCircuitSymbols, showSourceAndLoad, setShowSourceAndLoad, t, translate, number } =
    usePreferences();
  const familyDescriptions = getFamilyDescriptions(t);
  const palette = getPalette(t);
  const responseLabels =
    language === "de"
      ? responseNames
      : {
          lowpass: "Low-pass",
          highpass: "High-pass",
          bandpass: "Band-pass",
          bandstop: "Band-stop",
        };
  const formatEngineering = (value: number, unit = "", digits = 4) =>
    engineering(value, unit, digits, language === "de" ? "de-DE" : "en-US");
  const simulating = mode === "simulator";
  const building = mode === "bank";
  const [runTarget, setRunTarget] = useState<SimulationTarget>("filter");
  const [playingTarget, setPlayingTarget] = useState<SimulationTarget | null>(null);
  const [bankTuning, setBankTuning] = useState<BankTuning>();
  const [tunedBlock, setTunedBlock] = useState<CompiledBlock>();
  const [targetSlot, setTargetSlot] = useState<HTMLSpanElement | null>(null);
  const [transport, setTransport] = useState<HTMLDivElement | null>(null);
  const [tuningSlot, setTuningSlot] = useState<HTMLDivElement | null>(null);
  const [localProject, setProject] = useState<Project>(startingProject);
  const project = detached?.snapshot.project ?? localProject;
  // Project edits and the simulator always use the stored ladder. Only display
  // and analysis follow the temporary component values of the auditioned WDF.
  const liveCircuit = detached ? detached.snapshot.liveCircuit
    : tunedBlock && !tunedBlock.digital && !project.digital && tunedBlock.block.nodes === project.nodes
      ? tunedBlock.liveCircuit : undefined;
  const [frequencyScale, setFrequencyScale] = useState<FrequencyScale>("log");
  const displayedSettings = liveCircuit?.settings ?? project.settings;
  const projectBand = isBandResponse(displayedSettings.response) ? bandEdges(displayedSettings) : undefined;
  const { range, override } = useResponseRange(project.sweep, frequencyScale,
    displayedSettings.cutoff !== project.settings.cutoff ? displayedSettings.cutoff : undefined, projectBand);
  function editSweep(limits: typeof range) {
    if (override) override(limits);
    else commit({ ...project, sweep: { ...project.sweep, ...limits } });
  }
  const circuit = useMemo(() => liveCircuit ? {
    ...project, nodes: liveCircuit.nodes, settings: liveCircuit.settings, wdf: liveCircuit.wdf,
    sweep: { ...project.sweep, min: range.min, max: range.max },
  } : project, [project, liveCircuit, range.min, range.max]);
  const previousDigital = useRef(startingProject.digital);
  const manualDesigns = useRef<Partial<Record<DigitalDesign['kind'], DigitalDesign>>>({});
  const analogVisible = mode === "composer" && !project.digital;
  const graph = useMemo(() => project.playground ?? example("fir", project.digital?.sampleRate),
    [project.playground, project.digital?.sampleRate]);
  const bankVisible = building || (simulating && runTarget === "bank");
  const playground = mode === "playground" || (simulating && runTarget === "playground");
  const requestedTarget = playground ? "playground" : bankVisible ? "bank" : "filter";
  function openComposer() {
    setMode?.(playground || (building && playingTarget === "playground") ? "playground" : "composer");
  }
  function simulate() {
    setRunTarget(playingTarget ?? requestedTarget);
    setMode?.("simulator");
  }
  const [localSettings, setSettings] = useState<FilterSettings>(
    startingProject.settings,
  );
  const settings = detached?.snapshot.design?.settings ?? localSettings;
  const orderLimits = filterOrderLimits(settings.family);
  const [localDesignMode, setDesignMode] = useState<"parameters" | "tolerance">(
    startingProject.tolerance ? "tolerance" : "parameters",
  );
  const designMode = detached?.snapshot.design?.mode ?? localDesignMode;
  const [localToleranceDraft, setToleranceDraft] = useState<ToleranceSpec>(() =>
    startingProject.tolerance ?? defaultTolerance(startingProject.settings),
  );
  const toleranceDraft = detached?.snapshot.design?.tolerance ?? localToleranceDraft;
  const [history, setHistory] = useState<Project[]>([]),
    [future, setFuture] = useState<Project[]>([]);
  const canUndo = detached?.snapshot.canUndo ?? (history.length > 0);
  const canRedo = detached?.snapshot.canRedo ?? (future.length > 0);
  const [paletteTab, setPaletteTab] = useState<"generator" | "elements">(
    "generator",
  );
  const [characteristicExpanded, setCharacteristicExpanded] = useState(true);
  const [designExpanded, setDesignExpanded] = useState(true);
  const [resultTab, setResultTab] = useState<
    "response" | "chain" | "polynomials" | "bom" | "tolerance" | "catalog"
  >(initialView === 'tolerance' || initialView === 'response' ? initialView : startingProject.tolerance ? "tolerance" : "response");
  const [frequencyUnit, setFrequencyUnit] = useState<FrequencyUnit>(() =>
    frequencyUnits.filter(unit => unit.scale <= startingProject.settings.cutoff).at(-1)?.symbol ?? "Hz",
  );
  const frequencyInputUnit = { unit: frequencyUnit, onUnitChange: setFrequencyUnit };
  const [magnitudeScale, setMagnitudeScale] = useState<MagnitudeScale>("db");
  const [phaseMode, setPhaseMode] = useState<PhaseMode>("unwrapped");
  const [sParameterDbRange, setSParameterDbRange] = useState(100);
  const [toleranceNormalized, setToleranceNormalized] = useState(false);
  const [showCircuit, setShowCircuit] = useState(false);
  const [showLive, setShowLive] = useState(true);
  const liveTuning = !!liveCircuit;
  const toleranceShowActual = liveTuning ? showLive : showCircuit;
  useEffect(() => {
    if (!liveTuning) setShowLive(true);
  }, [liveTuning]);
  const plotScales = { frequencyScale, magnitudeScale, phaseMode, onPhaseModeChange: setPhaseMode, onFrequencyScaleChange: setFrequencyScale, onMagnitudeScaleChange: setMagnitudeScale };
  const scatteringReadout = (value?: Complex) => !value ? "—" : magnitudeScale === "db"
    ? `${dbReadout(decibels(value), language)} dB` : number(magnitude(value), 6);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [circuitView, setCircuitView] = useState<CanvasView>(initialView === 'wdf' || initialView === 'wdf-signal' || initialView === 'wdf-response' ? 'wdf' : 'circuit');
  const [wdfRepresentation, setWdfRepresentation] = useState<WdfRepresentation>(initialView === 'wdf-signal' ? 'signal' : 'adaptors');
  const canvasView: DetachedView = circuitView === 'wdf' && wdfRepresentation === 'signal' ? 'wdf-signal' : circuitView;
  const detachedPlots = !!detached && (initialView === 'response' || initialView === 'tolerance' || initialView === 'wdf-response');
  const detachedView: DetachedView = detachedPlots ? initialView === 'wdf-response' ? 'wdf-response' : resultTab === 'tolerance' ? 'tolerance' : 'response' : canvasView;
  const detachedLabel = detachedPlots ? detachedView === 'wdf-response' ? t('WDF-Plots', 'WDF plots') : t('Analoge Plots', 'Analog plots') : canvasView === 'wdf-signal' ? t('WDF-Signalflussgraph', 'WDF signal-flow graph') : circuitView === 'wdf' ? t('WDF-Schaltung', 'WDF circuit') : t('Schaltung', 'Circuit');
  useEffect(() => {
    if (!detached) return;
    document.title = `${project.name} · ${detachedLabel}`;
    const route = detachedCanvasRoute(window.location.hash);
    if (route) window.history.replaceState(window.history.state, '', detachedCanvasUrl(window.location.href, route.id, detachedView));
  }, [!!detached, project.name, detachedView, detachedLabel, language, theme]);
  const [fitKey, setFitKey] = useState(0);
  const [toast, setToast] = useState("");
  const [showExport, setShowExport] = useState(false);
  const playgroundScales = useRef<PlaygroundScales | null>(null);
  const digitalExportRef = useRef<DigitalExport | null>(null);
  const [exportingReport, setExportingReport] = useState(false);
  const [showCircuitExport, setShowCircuitExport] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [localGenerating, setGenerating] = useState(false);
  const generating = detached?.snapshot.busy ?? localGenerating;
  const fileRef = useRef<HTMLInputElement>(null);
  const changeStamp = useRef(0);
  const [edited, setEdited] = useState(startingDirty);
  const [showRounding, setShowRounding] = useState(false);
  const componentPrecision = project.componentPrecision ?? DEFAULT_COMPONENT_PRECISION;
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 4200);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    if (!active || !showExport) return;
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowExport(false);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [active, showExport]);
  useEffect(() => {
    if (!active) {
      setShowExport(false);
      setShowCircuitExport(false);
    }
  }, [active]);
  function commit(next: Project, coalesce = false) {
    if (detached) {
      detachedAction(revision => detached.session.commit(next, revision, coalesce));
      return;
    }
    if (!coalesce || Date.now() - changeStamp.current > 700) {
      setHistory((h) => [...h.slice(-39), project]);
    }
    changeStamp.current = Date.now();
    setFuture([]);
    setProject(next);
    setEdited(true);
  }
  function undo() {
    if (detached) { detachedAction(revision => detached.session.undo(revision)); setSelectedId(null); return; }
    if (!history.length) return;
    setFuture((f) => [project, ...f]);
    const previous = history[history.length - 1];
    setProject(previous);
    restoreDesign(previous);
    setHistory(history.slice(0, -1));
    setSelectedId(null);
    setEdited(true);
  }
  function redo() {
    if (detached) { detachedAction(revision => detached.session.redo(revision)); setSelectedId(null); return; }
    if (!future.length) return;
    setHistory((h) => [...h, project]);
    setProject(future[0]);
    restoreDesign(future[0]);
    setFuture(future.slice(1));
    setSelectedId(null);
    setEdited(true);
  }
  function detachedAction(action: (revision: number) => void) {
    try {
      if (!detached?.connected) throw new Error('Die Verbindung zum ursprünglichen Projekt wurde geschlossen.');
      detached.writer.run(action);
    } catch (error) {
      // Errors thrown by the owner window belong to a different JS realm.
      setToast(error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error));
    }
  }
  const sharedDesign = useMemo(() => ({ settings, tolerance: toleranceDraft, mode: designMode }), [settings, toleranceDraft, designMode]);
  const canvasHost = useCanvasHost({ project, liveCircuit, canUndo, canRedo, busy: generating, design: sharedDesign }, {
    commit, undo, redo,
    setTolerance: spec => { setToleranceDraft(spec); setDesignMode('tolerance'); },
    focus: view => {
      setCircuitView(view === 'wdf' || view === 'wdf-signal' || view === 'wdf-response' ? 'wdf' : 'circuit');
      if (view === 'wdf' || view === 'wdf-signal') setWdfRepresentation(view === 'wdf-signal' ? 'signal' : 'adaptors');
      if (view === 'response' || view === 'tolerance') setResultTab(view);
      if (view === 'tolerance') setDesignMode('tolerance');
      setMode?.("composer");
      onFocusTab();
      requestAnimationFrame(() => document.getElementById(`${tabId}-${view === 'wdf-response' ? 'wdf-plots' : view === 'response' || view === 'tolerance' ? 'plots' : 'canvas'}`)?.scrollIntoView({ block: 'start' }));
    },
  }, !detached);
  function detachCanvas(destination: 'window' | 'tab', view: DetachedView = canvasView) {
    if (!canvasHost.open(view, destination)) setToast(t(
      'Der Browser hat das neue Fenster blockiert. Erlaube Pop-ups für Filterstudio und versuche es erneut.',
      'The browser blocked the new window. Allow pop-ups for Filterstudio and try again.',
    ));
  }
  const evaluation = useMemo(() => {
    try {
      const sections = orderedSections(circuit.nodes, circuit.wires);
      return {
        sections,
        originalSections: circuit.nodes === project.nodes ? sections : orderedSections(project.nodes, project.wires),
        analysis: analyzeNetwork(sections, {
          fRef: circuit.settings.cutoff,
          z1: circuit.settings.impedance,
          z2: circuit.z2,
        }),
        error: null,
      };
    } catch (e) {
      return {
        sections: [], originalSections: [],
        analysis: null,
        error:
          e instanceof Error
            ? e.message
            : "Die Schaltung konnte nicht ausgewertet werden.",
      };
    }
  }, [
    project.nodes,
    circuit.nodes,
    circuit.wires,
    circuit.settings.cutoff,
    circuit.settings.impedance,
    circuit.z2,
  ]);
  const analysis = evaluation.analysis;
  const selected = circuit.nodes.find((n) => n.id === selectedId);
  const circuitIsEmpty =
    !circuit.nodes.some((node) => node.section) && circuit.wires.length === 0;
  const atCutoff = analysis?.evaluate(circuit.settings.cutoff);
  const title = `${familyNames[project.settings.family]}-${responseLabels[project.settings.response]}`;
  const bandMode = isBandResponse(settings.response);
  const draftBand = bandMode ? bandEdges(settings) : null;
  const liveBand = liveCircuit && showLive && analysis
    ? projectBand ?? { lower: circuit.settings.cutoff, upper: circuit.settings.cutoff }
    : undefined;
  const atBandEdges =
    analysis && projectBand
      ? [
          analysis.evaluate(projectBand.lower),
          analysis.evaluate(projectBand.upper),
        ]
      : null;
  const bandTooNarrow =
    bandMode &&
    settings.bandwidth! / settings.cutoff <
      MIN_RELATIVE_BANDWIDTH * (1 - 1e-12);
  const reference = useMemo(() => {
    try {
      return synthesize({ ...project.settings, loadImpedance: undefined });
    } catch {
      return null;
    }
  }, [project.settings]);
  const matchesPrototype = Boolean(
    reference &&
    analysis &&
    reference.z2 === project.z2 &&
    reference.sections.length === evaluation.originalSections.length &&
    reference.sections.every((s, i) => {
      const actual = evaluation.originalSections[i];
      return (
        s.kind === actual.kind &&
        s.connection === actual.connection &&
        s.value === actual.value &&
        s.value2 === actual.value2 &&
        s.resonator === actual.resonator
      );
    }),
  );
  const approximation = useMemo(
    () => (reference ? filterApproximation(project.settings) : null),
    [reference, project.settings],
  );
  const toleranceDesign = useMemo(
    () => designTolerance(toleranceDraft, settings.family, settings.impedance, settings.ladderStart, settings.loadImpedance, settings.cauerVariant),
    [toleranceDraft, settings.family, settings.impedance, settings.ladderStart, settings.loadImpedance, settings.cauerVariant],
  );
  const tolerancePreview = useMemo(() => {
    if (!toleranceDesign.settings || (designMode !== "tolerance" && resultTab !== "tolerance"))
      return { analysis: null, error: null };
    try {
      const proposed = toleranceDesign.settings;
      const result = synthesize(proposed);
      return {
        analysis: analyzeNetwork(result.sections, {
          fRef: proposed.cutoff,
          z1: proposed.impedance,
          z2: result.z2,
        }),
        error: null,
      };
    } catch (error) {
      return {
        analysis: null,
        error:
          error instanceof Error ? error.message : "Synthese nicht möglich.",
      };
    }
  }, [toleranceDesign, designMode, resultTab]);
  const generatorDirty =
    JSON.stringify(settings) !== JSON.stringify(project.settings) ||
    (designMode === "tolerance" &&
      JSON.stringify(toleranceDraft) !== JSON.stringify(project.tolerance));
  useEffect(() => {
    onTabChange(tabId, project.name, edited || generatorDirty);
  }, [onTabChange, tabId, project.name, edited, generatorDirty]);
  const remoteRevision = useRef({ revision: 0, project, settings, toleranceDraft, designMode });
  const previous = remoteRevision.current;
  if (previous.project !== project || previous.settings !== settings || previous.toleranceDraft !== toleranceDraft || previous.designMode !== designMode) {
    remoteRevision.current = { revision: previous.revision + 1, project, settings, toleranceDraft, designMode };
  }
  useLayoutEffect(() => {
    const snapshot = (): RemoteTab => ({ id: tabId, revision: remoteRevision.current.revision, project, dirty: edited || generatorDirty, canUndo: history.length > 0, canRedo: future.length > 0,
      draft: { mode: designMode, settings, tolerance: toleranceDraft, pending: generatorDirty },
    });
    registerRemote(tabId, { snapshot, execute: command => {
      checkRevision(snapshot(), command.expectedRevision);
      if (generating) throw new RemoteError(409, "Filter generation is in progress. Read the tab and retry.");
      if (command.action === "replace") {
        const next = parseProject(command.project);
        commit(next);
        restoreDesign(next);
        setSelectedId(null);
        setNotes([]);
        setFitKey(key => key + 1);
      } else if (command.action === "undo") {
        if (!history.length) throw new RemoteError(409, "Nothing to undo.");
        undo();
      } else if (command.action === "redo") {
        if (!future.length) throw new RemoteError(409, "Nothing to redo.");
        redo();
      } else throw new RemoteError(400, "Unknown command.");
      setToast(t("Änderung über API/MCP übernommen", "API/MCP change applied"));
    } });
  });
  useLayoutEffect(() => () => registerRemote(tabId, null), [registerRemote, tabId]);
  useEffect(() => { publishRemote(); }, [publishRemote, project, settings, toleranceDraft, designMode, edited, generatorDirty, history, future]);
  function restoreDesign(next: Project) {
    setSettings(next.settings);
    setToleranceDraft(next.tolerance ?? defaultTolerance(next.settings));
    setDesignMode(next.tolerance ? "tolerance" : "parameters");
    setResultTab(next.tolerance ? "tolerance" : "response");
  }
  function selectDesignMode(mode: "parameters" | "tolerance") {
    setDesignMode(mode);
    if (mode === "tolerance") setResultTab("tolerance");
    else if (resultTab === "tolerance" || resultTab === "catalog") setResultTab("response");
  }
  function updateSettings(patch: Partial<FilterSettings>) {
    const next = { ...settings, ...patch };
    if (
      patch.response &&
      isBandResponse(patch.response) &&
      !isBandResponse(settings.response)
    ) {
      next.cutoff = Math.max(2, Math.min(5e11, next.cutoff));
      next.bandwidth = next.cutoff / 2;
    }
    next.order = nearestFilterOrder(next.family, next.order);
    next.attenuation = Math.max(minimumStopbandAttenuation(next.family, next.order), next.attenuation);
    if (patch.response && patch.response !== toleranceDraft.response) {
      setToleranceDraft({
        ...defaultTolerance(next),
        passbandLoss: toleranceDraft.passbandLoss,
        stopbandLoss: toleranceDraft.stopbandLoss,
      });
    }
    setSettings(next);
  }
  async function generate() {
    const chosen =
      designMode === "tolerance" ? toleranceDesign.settings : settings;
    if (!chosen || (designMode === "tolerance" && tolerancePreview.error))
      return;
    const chosenBand = isBandResponse(chosen.response);
    const mask = designMode === "tolerance" ? toleranceDraft : undefined;
    const maskEdges = mask ? toleranceEdges(mask) : null;
    setGenerating(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      const result = synthesize(chosen);
      commit({
        ...project,
        settings: { ...chosen },
        tolerance: mask,
        ...createCircuit(result.sections),
        z2: result.z2,
        sweep: {
          ...project.sweep,
          min: maskEdges
            ? maskEdges[0].frequency / 2
            : chosenBand
              ? Math.max(
                  bandEdges(chosen).lower / 3,
                  bandEdges(chosen).lower - 2 * chosen.bandwidth!,
                )
              : chosen.cutoff / 10,
          max: maskEdges
            ? maskEdges[maskEdges.length - 1].frequency * 2
            : chosenBand
              ? bandEdges(chosen).upper + 2 * chosen.bandwidth!
              : chosen.cutoff * 10,
          points: chosenBand
            ? Math.max(1001, project.sweep.points)
            : project.sweep.points,
        },
      });
      setSettings(chosen);
      setNotes(result.notes);
      setSelectedId(null);
      setFitKey((k) => k + 1);
      setToast("Schaltung generiert. Alle Ergebnisse sind aktualisiert.");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Synthese nicht möglich.");
    } finally {
      setGenerating(false);
    }
  }
  function addSection(key: string, position?: { x: number; y: number }) {
    if (project.nodes.length >= MAX_CIRCUIT_NODES) {
      setToast(t(`Maximal ${MAX_CIRCUIT_SECTIONS} Zweitore pro Schaltung.`, `A circuit can contain up to ${MAX_CIRCUIT_SECTIONS} two-ports.`));
      return;
    }
    const [kind, connection, resonator] = key.split("-");
    if (
      !["R", "L", "C", "LC"].includes(kind) ||
      !["series", "shunt"].includes(connection)
    )
      return;
    const id = crypto.randomUUID();
    const usedLabels = new Set(project.nodes.map((n) => n.section?.label));
    let count = 1;
    while (usedLabels.has(`${kind}${count}`)) count++;
    const section: Section = {
      id,
      kind: kind as Section["kind"],
      connection: connection as Section["connection"],
      value:
        kind === "R"
          ? 50
          : kind === "C"
            ? 1 /
              (2 *
                Math.PI *
                project.settings.cutoff *
                project.settings.impedance)
            : project.settings.impedance /
              (2 * Math.PI * project.settings.cutoff),
      label: `${kind}${count}`,
    };
    if (kind === "LC") {
      section.value2 =
        1 /
        (2 * Math.PI * project.settings.cutoff * project.settings.impedance);
      section.resonator = resonator === "parallel" ? "parallel" : "series";
    }
    const output = project.nodes.find((n) => n.port === "output")!;
    const node: CircuitNode = {
      id,
      section,
      x: position?.x ?? snapCircuitCoordinate(output.x),
      y: position?.y ?? output.y,
    };
    let nodes = [...project.nodes, node],
      wires = project.wires;
    if (!position) {
      const incoming = wires.find((w) => w.target === output.id);
      if (incoming)
        wires = [
          ...wires.filter((w) => w !== incoming),
          { id: `wire-${id}-a`, source: incoming.source, target: id },
          { id: `wire-${id}-b`, source: id, target: output.id },
        ];
      else if (circuitIsEmpty) {
        const input = project.nodes.find((n) => n.port === "input")!;
        wires = [
          { id: `wire-${id}-a`, source: input.id, target: id },
          { id: `wire-${id}-b`, source: id, target: output.id },
        ];
      }
      nodes = nodes.map((n) =>
        n.id === output.id ? { ...n, x: node.x + CIRCUIT_SPACING } : n,
      );
      setFitKey((k) => k + 1);
    }
    commit({ ...project, nodes, wires });
    setSelectedId(id);
    setNotes([]);
    if (position)
      setToast(
        "Bauelement platziert. Verbinde die beiden Anschlüsse mit der Schaltung.",
      );
  }
  function updateSection(patch: Partial<Section>) {
    if (!selected?.section) return;
    commit({
      ...project,
      nodes: project.nodes.map((n) =>
        n.id === selected.id
          ? { ...n, section: { ...n.section!, ...patch } }
          : n,
      ),
    });
    setNotes([]);
  }
  function removeSelected() {
    if (!selected?.section) return;
    commit({
      ...project,
      nodes: project.nodes.filter((n) => n.id !== selected.id),
      wires: project.wires.filter(
        (w) => w.source !== selected.id && w.target !== selected.id,
      ),
    });
    setSelectedId(null);
  }
  function clearCircuit() {
    if (circuitIsEmpty || generating) return;
    commit({
      ...project,
      nodes: project.nodes.filter((node) => node.port),
      wires: [],
    });
    setSelectedId(null);
    setNotes([]);
    setPaletteTab("elements");
    setResultTab("response");
    setFitKey((key) => key + 1);
    setToast(
      t(
        "Schaltung geleert. Mit Rückgängig kannst du sie wiederherstellen.",
        "Circuit cleared. Use Undo to restore it.",
      ),
    );
  }
  function alignCircuit() {
    if (generating) return;
    const nodes = straightenCircuit(project.nodes, project.wires);
    if (nodes !== project.nodes) {
      commit({ ...project, nodes });
      // Keep a subsequent drag separate from this single undoable layout operation.
      changeStamp.current = 0;
    }
    setFitKey(key => key + 1);
    setToast(nodes === project.nodes
      ? t("Die Schaltung ist bereits ausgerichtet.", "The circuit is already aligned.")
      : t("Schaltung ausgerichtet. Rückgängig stellt die vorherigen Positionen wieder her.", "Circuit aligned. Undo restores the previous positions."));
  }
  const [wdfRange, setWdfRange] = useState<{ min: number; max: number }>();
  const exportContext = { language, frequencyScale, magnitudeScale, phaseMode, dbRange: sParameterDbRange, wdfRange,
    ...(designMode === "tolerance" ? { tolerance: { spec: toleranceDraft, preview: tolerancePreview.analysis,
      normalized: toleranceNormalized, showActual: toleranceShowActual, liveBand } } : {}),
  };
  const exportReference = useMemo(() => ({
    family: familyNames[project.settings.family], title, order: filterDegree(project.settings), matches: matchesPrototype,
    formulas: approximation ? Object.values(approximation.latex) : [],
  }), [approximation, project.settings, title, matchesPrototype]);
  async function exportReport(format: "tex" | "pdf") {
    setShowExport(false);
    const source = simulating && project.digital ? { design: tunedBlock?.digital ?? project.digital, status: tunedBlock?.digital ? "Live" : undefined } : digitalExportRef.current;
    if (!playground && (project.digital ? !source : !analysis)) return setToast(t("Kein gültiger Entwurf zum Exportieren.", "No valid design to export."));
    setExportingReport(true);
    try {
      const name = project.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "filter";
      let file: string | Blob;
      let kind: string;
      if (playground) {
        const scales = playgroundScales.current;
        const { playgroundPages } = await import("./lib/playground-export");
        const pages = playgroundPages(graph, language, scales ?? {});
        file = await (await studioModules.pdf()).digitalPdf(project.name, pages);
        kind = "Playground";
      } else if (project.digital && source) {
        const { digitalPages, digitalLatex } = await import("./lib/digital-export");
        const pages = digitalPages(source, language);
        file = format === "tex" ? digitalLatex(pages) : await (await studioModules.pdf()).digitalPdf(project.name, pages);
        kind = source.design.kind;
      } else {
        const wdf = circuitView === "wdf";
        const mask = exportContext.tolerance;
        const showMask = !!mask && (!!mask.preview || mask.showActual);
        const options = { symbols: circuitSymbols, includeSourceAndLoad: showSourceAndLoad, language,
          matrices: "typeset" as const, reference: exportReference, wdf,
          plots: { sMagnitude:true, sPhase:true, attenuation:showMask, transmissionPhase:showMask,
            wdfMagnitude:wdf, wdfPhase:wdf } };
        file = format === "tex"
          ? (await import("./lib/circuit-export")).circuitLatex(circuit, options, analysis, exportContext)
          : await (await studioModules.pdf()).circuitPdf(circuit, options, analysis, exportContext);
        kind = wdf ? "WDF" : "Analog";
      }
      downloadFile(`${name}-${kind}.${format}`, file, "application/x-tex");
    } catch (error) {
      setToast(t("Export fehlgeschlagen. ", "Export failed. ") + (error as Error).message);
    } finally {
      setExportingReport(false);
    }
  }
  function save() {
    downloadFile(
      `${project.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "filter"}.filterstudio.json`,
      JSON.stringify(playground ? { ...project, studioView: "playground",
        playground: graph } : project, null, 2),
      "application/json",
    );
    setEdited(false);
    setToast("Projekt als JSON heruntergeladen.");
    setShowExport(false);
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 16e6) throw new Error("Die Datei ist größer als 16 MB.");
      const saved = JSON.parse(await file.text());
      onOpenProject(parseProject(saved), saved.studioView === "playground");
    } catch (e) {
      setToast(
        e instanceof Error
          ? e.message
          : "Die Datei konnte nicht gelesen werden.",
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  function exportTouchstone() {
    if (!analysis) return;
    const data = sweepNetwork(
      analysis,
      circuit.sweep.min,
      circuit.sweep.max,
      circuit.sweep.points,
      frequencyScale,
    );
    const version2 = project.z2 !== project.settings.impedance;
    const lines = version2
      ? [
          "[Version] 2.0",
          `# Hz S RI R ${analysis.z1}`,
          "[Number of Ports] 2",
          `[Number of Frequencies] ${data.length}`,
          "[Two-Port Data Order] 21_12",
          `[Reference] ${analysis.z1} ${analysis.z2}`,
          "[Network Data]",
        ]
      : [
          `! Filterstudio ideal lumped-element circuit`,
          `# Hz S RI R ${analysis.z1}`,
        ];
    for (const d of data)
      lines.push(
        [
          d.frequency,
          d.s11.re,
          d.s11.im,
          d.s21.re,
          d.s21.im,
          d.s12.re,
          d.s12.im,
          d.s22.re,
          d.s22.im,
        ]
          .map((v) => v.toExponential(10))
          .join(" "),
      );
    if (version2) lines.push("[End]");
    downloadFile("filter.s2p", lines.join("\n"));
    setShowExport(false);
  }
  const canvasPanel = (
    <section
            className="circuit-panel"
            id={`${tabId}-canvas`}
            aria-label={t("Schaltung", "Circuit")}
          >
            <div className="panel-toolbar">
              <div className="panel-title">
                <span className="mini-icon">
                  <MousePointer2 size={14} />
                </span>
                <div className="circuit-view-switch" role="group" aria-label={t("Schaltungsansicht", "Circuit view")}>
                  <button aria-pressed={circuitView === "circuit"} onClick={() => setCircuitView("circuit")}>{t("Schaltung", "Circuit")}</button>
                  <button aria-pressed={circuitView === "wdf"} onClick={() => setCircuitView("wdf")}>WDF</button>
                </div>
                <span
                  className={`live-badge ${circuitIsEmpty ? "empty" : evaluation.error ? "warning" : ""}`}
                >
                  <i />
                  {circuitIsEmpty
                    ? t("Leer", "Empty")
                    : evaluation.error
                      ? t("Offen", "Open circuit")
                      : "Live"}
                </span>
                <ScreenshotButton scope=".circuit-panel" target=".react-flow"
                  name={circuitView === 'circuit' ? t('Schaltung', 'Circuit') :
                    wdfRepresentation === 'signal' ? t('WDF-Signalflussgraph', 'WDF signal-flow graph') : t('WDF-Adaptoren', 'WDF adaptors')} />
                {!detached && <DetachCanvasButton onOpen={detachCanvas} />}
              </div>
              {circuitView === "circuit" ? <div className="canvas-actions">
                <span className="canvas-hint">
                  {t(
                    "Anklicken, verschieben, verbinden",
                    "Select, move, connect",
                  )}
                </span>
                <label className="circuit-symbols-control">
                  {t("Schaltzeichen", "Circuit symbols")}
                  <select
                    value={circuitSymbols}
                    onChange={event => setCircuitSymbols(event.target.value as typeof circuitSymbols)}
                  >
                    <option value="european">{t("Europäisch (IEC)", "European (IEC)")}</option>
                    <option value="american">{t("Amerikanisch (ANSI)", "American (ANSI)")}</option>
                  </select>
                </label>
                <label
                  className="circuit-terminations-control"
                  title={t("Spannungsquelle, R1 und R2 ein- oder ausblenden", "Show or hide voltage source, R1 and R2")}
                >
                  {t("Quelle und Last", "Source and load")}
                  <input
                    className="circuit-visibility-switch"
                    type="checkbox"
                    role="switch"
                    checked={showSourceAndLoad}
                    onChange={event => setShowSourceAndLoad(event.target.checked)}
                  />
                </label>
                <button
                  className="circuit-align-button"
                  onClick={alignCircuit}
                  disabled={generating}
                  title={t("Bauelemente entlang der Verbindungen automatisch ausrichten.", "Automatically align components along their connections.")}
                >
                  <AlignHorizontalDistributeCenter size={15} />
                  {t("Ausrichten", "Straighten circuit")}
                </button>
                <button
                  className="circuit-rounding-button"
                  aria-expanded={showRounding}
                  aria-controls={`component-rounding-${tabId}`}
                  onClick={() => setShowRounding((show) => !show)}
                >
                  <SlidersHorizontal size={15} />
                  {t("Rundung", "Rounding")}
                </button>
                <button
                  className="circuit-clear-button"
                  onClick={clearCircuit}
                  disabled={circuitIsEmpty || generating}
                  title={t(
                    "Alle Bauelemente und Signalverbindungen entfernen. Rückgängig ist möglich.",
                    "Remove all components and signal connections. This can be undone.",
                  )}
                >
                  <Trash2 size={15} />
                  {t("Schaltung leeren", "Clear circuit")}
                </button>
                <span className="toolbar-separator" />
                <button
                  className="icon-button"
                  onClick={undo}
                  disabled={!canUndo || generating}
                  aria-label={t("Rückgängig", "Undo")}
                  title={t("Rückgängig", "Undo")}
                >
                  <Undo2 size={16} />
                </button>
                <button
                  className="icon-button"
                  onClick={redo}
                  disabled={!canRedo || generating}
                  aria-label={t("Wiederholen", "Redo")}
                  title={t("Wiederholen", "Redo")}
                >
                  <Redo2 size={16} />
                </button>
                <span className="toolbar-separator" />
                <button
                  className="icon-button"
                  aria-label={t("Schaltung einpassen", "Fit circuit to view")}
                  title={t("Schaltung einpassen", "Fit circuit to view")}
                  onClick={() => setFitKey((k) => k + 1)}
                >
                  <Maximize size={16} />
                </button>
              </div> : <div className="canvas-actions">
                <div className="circuit-view-switch" role="group" aria-label={t('WDF-Darstellung', 'WDF representation')}>
                  <button aria-pressed={wdfRepresentation === 'adaptors'} onClick={() => setWdfRepresentation('adaptors')}>{t('Adaptoren', 'Adaptors')}</button>
                  <button aria-pressed={wdfRepresentation === 'signal'} onClick={() => setWdfRepresentation('signal')}>{t('Signalflussgraph', 'Signal-flow graph')}</button>
                </div>
                <button className="icon-button" onClick={undo} disabled={!canUndo || generating} aria-label={t("Rückgängig", "Undo")} title={t("Rückgängig", "Undo")}><Undo2 size={16} /></button>
                <button className="icon-button" onClick={redo} disabled={!canRedo || generating} aria-label={t("Wiederholen", "Redo")} title={t("Wiederholen", "Redo")}><Redo2 size={16} /></button>
              </div>}
            </div>
            {circuitView === "wdf" ? <WdfView project={project} live={liveCircuit} onChange={wdf => commit({ ...project, wdf })} representation={wdfRepresentation} /> : <>
            <ComponentRoundingControls
              id={`component-rounding-${tabId}`}
              open={showRounding}
              nodes={project.nodes}
              precision={componentPrecision}
              disabled={generating}
              onPrecisionChange={(componentPrecision) => commit({ ...project, componentPrecision })}
              onRound={(nodes) => {
                commit({ ...project, nodes });
                setToast(t(
                  "Bauteilwerte gerundet. Rückgängig stellt die vorherigen Werte wieder her.",
                  "Component values rounded. Undo restores the previous values.",
                ));
              }}
            />
            <div className="canvas-area">
              <div className="canvas-inner">
                <CircuitEditor
                  id={tabId}
                  active={active && analogVisible}
                  precision={componentPrecision}
                  nodes={project.nodes}
                  displayNodes={circuit.nodes}
                  wires={project.wires}
                  selectedId={selectedId}
                  onChange={(nodes: CircuitNode[], wires: CircuitWire[]) =>
                    commit({ ...project, nodes, wires }, true)
                  }
                  onSelect={setSelectedId}
                  onDropSection={addSection}
                  fitKey={fitKey}
                />
                <div className="canvas-corner-label">
                  {project.nodes.filter((n) => n.section).length === 0
                    ? t(
                        "DEIN EXPERIMENT BEGINNT HIER",
                        "YOUR EXPERIMENT STARTS HERE",
                      )
                    : t("ANALOGE LEITERSCHALTUNG", "ANALOG LADDER CIRCUIT")}
                </div>
              </div>
            </div>
            {selected && (
              <aside className="component-inspector">
                <div className="inspector-title">
                  <h3>
                    {selected.section?.label ??
                      (selected.port === "input"
                        ? t("Tor 1", "Port 1")
                        : t("Tor 2", "Port 2"))}
                  </h3>
                  <button
                    className="icon-button"
                    onClick={() => setSelectedId(null)}
                    aria-label={t(
                      "Eigenschaften schließen",
                      "Close properties",
                    )}
                  >
                    <X size={15} />
                  </button>
                </div>
                {selected.section ? (
                  <>
                    <span className="inspector-type">
                      {selected.section.kind === "L"
                        ? t("Induktivität", "Inductor")
                        : selected.section.kind === "C"
                          ? t("Kapazität", "Capacitor")
                          : selected.section.kind === "R"
                            ? t("Widerstand", "Resistor")
                            : t("LC-Resonator", "LC resonator")}
                    </span>
                    <div className="inspector-fields">
                      <div className="inspector-field">
                        <label className="field-label">
                          {selected.section.kind === "C"
                            ? t("Kapazität", "Capacitance")
                            : selected.section.kind === "R"
                              ? t("Widerstand", "Resistance")
                              : t("Induktivität", "Inductance")}
                        </label>
                        <ComponentValueInput
                          key={`${selected.id}:value`}
                          label={t("Bauteilwert", "Component value")}
                          quantity={
                            selected.section.kind === "LC"
                              ? "L"
                              : selected.section.kind
                          }
                          value={selected.section.value}
                          onChange={(value) => updateSection({ value })}
                        />
                      </div>
                      {selected.section.kind === "LC" && (
                        <>
                          <div className="inspector-field">
                            <label className="field-label">
                              {t("Kapazität", "Capacitance")}
                            </label>
                            <ComponentValueInput
                              key={`${selected.id}:value2`}
                              label={t(
                                "Resonator-Kapazität",
                                "Resonator capacitance",
                              )}
                              quantity="C"
                              value={selected.section.value2!}
                              onChange={(value2) => updateSection({ value2 })}
                            />
                          </div>
                          <div className="inspector-field">
                            <label className="field-label">Resonator</label>
                            <select
                              aria-label={t("Resonatorart", "Resonator type")}
                              value={selected.section.resonator}
                              onChange={(e) =>
                                updateSection({
                                  resonator: e.target
                                    .value as Section["resonator"],
                                })
                              }
                            >
                              <option value="series">
                                {t("Serienresonanz", "Series resonance")}
                              </option>
                              <option value="parallel">
                                {t("Parallelresonanz", "Parallel resonance")}
                              </option>
                            </select>
                          </div>
                        </>
                      )}
                      <div className="inspector-field">
                        <label className="field-label">
                          {t("Anordnung", "Configuration")}
                        </label>
                        <select
                          aria-label={t(
                            "Bauteilanordnung",
                            "Component configuration",
                          )}
                          value={selected.section.connection}
                          onChange={(e) =>
                            updateSection({
                              connection: e.target.value as Section["connection"],
                            })
                          }
                        >
                          <option value="series">
                            {t("Serienzweig", "Series branch")}
                          </option>
                          <option value="shunt">
                            {t("Querzweig nach Masse", "Shunt to ground")}
                          </option>
                        </select>
                      </div>
                      <button
                        className="delete-component"
                        onClick={removeSelected}
                      >
                        <Trash2 size={13} />{" "}
                        {t("Bauelement entfernen", "Remove component")}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="inspector-type">
                      {t("Reelle Bezugsimpedanz", "Real reference impedance")}
                    </p>
                    <div className="inspector-fields">
                      <div className="inspector-field">
                        <label className="field-label">
                          {t("Torimpedanz", "Port impedance")}
                        </label>
                        <PositiveInput
                          label={t("Torimpedanz", "Port impedance")}
                          value={
                            selected.port === "input"
                              ? project.settings.impedance
                              : project.z2
                          }
                          unit="Ω"
                          min={selected.port === "input" ? 0.01 : MIN_LOAD_IMPEDANCE}
                          max={selected.port === "input" ? 1e6 : 1e9}
                          onChange={(n) => {
                            const patch = selected.port === "input" ? { impedance: n } : { loadImpedance: n };
                            setSettings(previous => ({ ...previous, ...patch }));
                            commit({ ...project, settings: { ...project.settings, ...patch },
                              z2: selected.port === "input" ? project.z2 : n });
                          }}
                        />
                      </div>
                      <p className="inspector-note">
                        {t(
                          "Die S-Parameter werden mit dieser Torimpedanz neu berechnet.",
                          "S-parameters are recalculated using this port impedance.",
                        )}
                      </p>
                    </div>
                  </>
                )}
              </aside>
            )}
            <div className="circuit-caption">
              <span>
                <span className="caption-dot" />
                {evaluation.error
                  ? t(
                      "Verbinde alle Bauelemente zu einer durchgehenden Kaskade.",
                      "Connect all components into a continuous cascade.",
                    )
                  : t(
                      "Ideale Bauelemente · Änderungen werden sofort berechnet",
                      "Ideal components · changes are calculated instantly",
                    )}
              </span>
              <span>
                Z₁ = {formatEngineering(project.settings.impedance, "Ω")}
                <span className="caption-slash">/</span>Z₂ ={" "}
                {formatEngineering(project.z2, "Ω")}
              </span>
            </div>
            </>}
          </section>
  );

  const resultsPanel = (
    <section
            className="results-panel"
            id={`${tabId}-plots`}
            aria-label={t("Analyseergebnisse", "Analysis results")}
          >
            <div className="results-toolbar">
              <div
                className="result-tabs"
                role="tablist"
                aria-label={t("Analyseansicht", "Analysis view")}
              >
                {(
                  [
                    {
                      id: "response",
                      label: t("S-Parameter", "S-parameters"),
                      icon: Activity,
                    },
                    {
                      id: "tolerance",
                      label: t("Toleranzmaske und Dämpfungsverlauf", "Tolerance mask and attenuation response"),
                      icon: SlidersHorizontal,
                    },
                    {
                      id: "catalog",
                      label: t("Katalogentwurf", "Catalog design"),
                      icon: BookOpen,
                    },
                    {
                      id: "chain",
                      label: t("Kettenmatrizen", "ABCD matrices"),
                      icon: Code2,
                    },
                    {
                      id: "polynomials",
                      label: t("Polynome", "Polynomials"),
                      icon: Waves,
                    },
                    {
                      id: "bom",
                      label: t("Bauteilliste", "Component list"),
                      icon: SlidersHorizontal,
                    },
                  ] as const
                ).filter(tab => !detached || tab.id === 'response' || tab.id === 'tolerance').map((t) => (
                  <button
                    role="tab"
                    aria-selected={resultTab === t.id}
                    className={resultTab === t.id ? "active" : ""}
                    key={t.id}
                    onClick={() => {
                      setResultTab(t.id);
                      if (t.id === "tolerance" || t.id === "catalog") {
                        setDesignMode("tolerance");
                        setPaletteTab("generator");
                        setDesignExpanded(true);
                      }
                    }}
                  >
                    <t.icon size={14} />
                    {t.label}
                  </button>
                ))}
              </div>
              {!detached && (resultTab === 'response' || resultTab === 'tolerance') &&
                <DetachCanvasButton plots onOpen={destination => detachCanvas(destination, resultTab)} />}
              <span className="auto-label">
                <span />{" "}
                {t("Automatisch aktualisiert", "Automatically updated")}
              </span>
            </div>
            {resultTab === "catalog" ? (
              <FilterCatalog
                spec={toleranceDraft}
                settings={settings}
                onSelect={family => updateSettings({ family })}
                onSpecChange={setToleranceDraft}
                onSettingsChange={updateSettings}
                frequencyUnit={frequencyUnit}
                onFrequencyUnitChange={setFrequencyUnit}
                onGenerate={() => void generate()}
                onShowMask={() => setResultTab("tolerance")}
                generating={generating}
                previewError={tolerancePreview.error}
              />
            ) : resultTab === "tolerance" ? (
              <TolerancePlot
                key={toleranceDraft.response}
                {...plotScales}
                spec={toleranceDraft}
                design={toleranceDesign}
                preview={tolerancePreview.analysis}
                previewError={tolerancePreview.error}
                actual={analysis}
                live={liveTuning}
                liveBand={liveBand}
                onChange={spec => detached
                  ? detachedAction(revision => detached.session.setTolerance(spec, revision))
                  : setToleranceDraft(spec)}
                normalized={toleranceNormalized}
                onNormalizedChange={setToleranceNormalized}
                showActual={toleranceShowActual}
                onShowActualChange={liveCircuit ? setShowLive : setShowCircuit}
              />
            ) : !analysis ? (
              <div className="empty-analysis">
                <Activity size={31} />
                <h3>
                  {circuitIsEmpty
                    ? t(
                        "Dein Arbeitsbereich ist leer.",
                        "Your workspace is empty.",
                      )
                    : t("Verbinde deine Schaltung.", "Connect your circuit.")}
                </h3>
                <p>
                  {circuitIsEmpty
                    ? t(
                        "Füge Bauelemente aus der Bibliothek hinzu oder generiere einen neuen Filter. Mit Rückgängig stellst du die vorherige Schaltung wieder her.",
                        "Add components from the library or generate a new filter. Use Undo to restore the previous circuit.",
                      )
                    : translate(evaluation.error ?? "")}
                </p>
                {!detached && <button
                  className="small-button"
                  onClick={() =>
                    circuitIsEmpty
                      ? setPaletteTab("elements")
                      : openManual("circuit")
                  }
                >
                  {circuitIsEmpty
                    ? t("Bauelemente hinzufügen", "Add components")
                    : t(
                        "Verbindungen erklärt",
                        "How to connect components",
                      )}{" "}
                  <ArrowRight size={13} />
                </button>}
              </div>
            ) : resultTab === "response" ? (
              <div className="response-content">
                <div className="response-heading">
                  <div>
                    <h2>{t("Betragsgang der S-Parameter", "S-parameter magnitude response")}</h2>
                    <p>
                      {t(
                        "Transmission und Reflexion deiner Schaltung.",
                        "Transmission and reflection of your circuit.",
                      )}
                    </p>
                  </div>
                </div>
                <ResponsePlot
                  {...plotScales}
                  analysis={analysis}
                  {...circuit.sweep}
                  cutoff={circuit.settings.cutoff}
                  band={projectBand}
                  mode="magnitude"
                  dbRange={sParameterDbRange}
                  onDbRangeChange={setSParameterDbRange}
                  onExport={(text) =>
                    downloadFile(
                      "filterstudio-s-parameter.csv",
                      text,
                      "text/csv",
                    )
                  }
                />
                <div className="response-footer">
                  <div className="sweep-settings">
                    <span>{t("Frequenzbereich", "Frequency range")}</span>
                    <FrequencyInput
                      {...frequencyInputUnit}
                      label={t("Startfrequenz", "Start frequency")}
                      value={range.min}
                      min={1e-3}
                      max={range.max * 0.999}
                      onChange={(min) => editSweep({ ...range, min })}
                    />
                    <span>–</span>
                    <FrequencyInput
                      {...frequencyInputUnit}
                      label={t("Endfrequenz", "End frequency")}
                      value={range.max}
                      min={range.min * 1.001}
                      max={1e15}
                      onChange={(max) => editSweep({ ...range, max })}
                    />
                  </div>
                  <div className="band-readouts">
                    {atBandEdges && (
                      <>
                        {atBandEdges.map((point, i) => (
                          <span className="cutoff-readout" key={i}>
                            {t("S₂₁ bei", "S₂₁ at")} {i === 0 ? "f₁" : "f₂"}{" "}
                            <b>{scatteringReadout(point.s21)}</b>
                          </span>
                        ))}
                      </>
                    )}
                    <span className="cutoff-readout">
                      {t("S₂₁ bei f₀", "S₂₁ at f₀")}{" "}
                      <b>
                        {scatteringReadout(atCutoff?.s21)}
                      </b>
                    </span>
                  </div>
                </div>
                <section
                  className="frequency-response-section"
                  aria-label={t("Phasengang der S-Parameter", "S-parameter phase response")}
                >
                  <div className="response-heading">
                    <div>
                      <h2>{t("Phasengang der S-Parameter", "S-parameter phase response")}</h2>
                      <p>
                        {t(
                          "Phase von S₁₁, S₂₁, S₁₂ und S₂₂ in Grad. Der Frequenzbereich gilt für beide Diagramme.",
                          "Phase of S₁₁, S₂₁, S₁₂ and S₂₂ in degrees. Both plots share the frequency range.",
                        )}
                      </p>
                    </div>
                  </div>
                  <ResponsePlot
                    {...plotScales}
                    analysis={analysis}
                    {...circuit.sweep}
                    cutoff={circuit.settings.cutoff}
                    band={projectBand}
                    mode="phase"
                    dbRange={sParameterDbRange}
                    onDbRangeChange={setSParameterDbRange}
                    onExport={text => downloadFile("filterstudio-s-parameter.csv", text, "text/csv")}
                  />
                </section>
              </div>
            ) : resultTab === "chain" ? (
              <div className="math-content">
                <div className="math-intro">
                  <h2>
                    {t(
                      "Von Bauelementen zur Kettenmatrix",
                      "From components to the ABCD matrix",
                    )}
                  </h2>
                  <p>
                    {t(
                      "Die Reihenfolge entspricht dem Signalweg von Tor 1 zu Tor 2.",
                      "The order follows the signal path from port 1 to port 2.",
                    )}
                  </p>
                  <Formula
                    latex={
                      "\\begin{pmatrix}V_1\\\\I_1\\end{pmatrix}=\\mathbf{M}\\begin{pmatrix}V_2\\\\-I_2\\end{pmatrix},\\qquad \\mathbf{M}=\\mathbf{M}_1\\mathbf{M}_2\\cdots\\mathbf{M}_N"
                    }
                  />
                  <span className="normalization">
                    p = s / (2π · {formatEngineering(analysis.fRef, "Hz")}
                    {t(
                      ") · Ströme an beiden Toren ins Zweitor",
                      ") · currents enter the network at both ports",
                    )}
                  </span>
                  <p>
                    {t(
                      "Die Teilmatrizen zeigen die gespeicherten Bauteilwerte und deren Einsetzung in SI-Einheiten. ≈ kennzeichnet zur Anzeige auf sieben signifikante Stellen gerundete Koeffizienten; gerechnet wird mit voller Zahlenpräzision. Die Indizes Rᵢ, Lᵢ und Cᵢ beziehen sich auf die jeweilige Teilmatrix.",
                      "Section matrices show the stored component values and their substitution in SI units. ≈ marks coefficients rounded to seven significant digits for display; calculations use full numeric precision. The indices Rᵢ, Lᵢ and Cᵢ refer to the corresponding section matrix.",
                    )}
                  </p>
                </div>
                <MathView
                  title={t(
                    "Gesamte Kettenmatrix M(p)",
                    "Overall ABCD matrix M(p)",
                  )}
                  latex={analysis.latex.abcd}
                  description={t(
                    "Die verkettete Gesamtmatrix ist in einen gemeinsamen Nenner Q(p) und vier Zählerpolynome aufgeteilt. Die Einträge A, B, C und D stehen unten einzeln.",
                    "The overall cascaded matrix is split into a common denominator Q(p) and four numerator polynomials. The entries A, B, C and D are listed separately below.",
                  )}
                />
                <MathView
                  title={t("Gemeinsames Nennerpolynom Q(p)", "Common denominator polynomial Q(p)")}
                  latex={analysis.latex.abcdDenominator}
                />
                {([
                  ["A", "M₁₁", t("Dimensionslos", "Dimensionless")],
                  ["B", "M₁₂", t("Impedanz in Ω", "Impedance in Ω")],
                  ["C", "M₂₁", t("Admittanz in S", "Admittance in S")],
                  ["D", "M₂₂", t("Dimensionslos", "Dimensionless")],
                ] as const).map(([key, position, unit]) => (
                  <MathView
                    key={key}
                    title={`${t("Matrixeintrag", "Matrix entry")} ${key}(p) = ${position}(p)`}
                    description={unit}
                    latex={analysis.latex.abcdEntries[key]}
                  />
                ))}
                {analysis.sectionDerivations.map((derivation, i) => (
                  <SectionMatrixView
                    key={evaluation.sections[i].id}
                    section={evaluation.sections[i]}
                    index={i + 1}
                    derivation={derivation}
                  />
                ))}
              </div>
            ) : resultTab === "polynomials" ? (
              <div className="math-content">
                <div className="math-intro">
                  <h2>
                    {t(
                      "Charakteristische Funktion und S-Polynome",
                      "Characteristic function and S-polynomials",
                    )}
                  </h2>
                  <p>
                    {t(
                      "Approximationsfunktion Fₙ(Ω) des Prototyps sowie charakteristische Funktion Ψ(p) und S-Polynome der aktuellen Schaltung.",
                      "Prototype approximation function Fₙ(Ω), plus the characteristic function Ψ(p) and S-polynomials of the current circuit.",
                    )}
                  </p>
                  <span className="normalization">
                    p = s / (2π · {formatEngineering(analysis.fRef, "Hz")}
                    {t(
                      ") · p = j f / f₀ auf der Frequenzachse",
                      ") · p = j f / f₀ along the frequency axis",
                    )}
                  </span>
                </div>
                <ApproximationView
                  approximation={approximation}
                  settings={circuit.settings}
                  matchesPrototype={matchesPrototype}
                />
                <h3 className="circuit-polynomials-heading">
                  {t(
                    "Polynome der aktuellen Schaltung",
                    "Polynomials of the current circuit",
                  )}
                </h3>
                {evaluation.sections.length > 20 && <p className="approximation-explanation">{t(
                  "Bei hohen Ordnungen sind ausmultiplizierte Polynomkoeffizienten empfindlich gegenüber Rundung und Auslöschung. Die Frequenzgänge werden deshalb direkt aus den einzelnen Zweitoren berechnet.",
                  "At high orders, expanded polynomial coefficients are sensitive to rounding and cancellation. Frequency responses are therefore evaluated directly from the individual two-port sections.",
                )}</p>}
                <MathView
                  title={t(
                    "Charakteristische Funktion Ψ(p)",
                    "Characteristic function Ψ(p)",
                  )}
                  latex={analysis.latex.characteristic}
                  description={t(
                    "Quotient aus Eingangsreflexion und Transmission der aktuellen Schaltung. Der gemeinsame Nenner D(p) kürzt sich; Bauteilwerte und beide Torimpedanzen gehen ein.",
                    "Ratio of input reflection to transmission for the current circuit. The common denominator D(p) cancels; component values and both port impedances are included.",
                  )}
                />
                {analysis.latex.characteristicResponse ? (
                  <MathView
                    title={t(
                      "Zusammenhang mit dem Frequenzgang",
                      "Relationship to the frequency response",
                    )}
                    latex={analysis.latex.characteristicResponse}
                    description={t(
                      "Für diese verlustlose LC-Schaltung gilt |S₁₁|² + |S₂₁|² = 1. An Nullstellen von S₂₁ besitzt Ψ gegebenenfalls einen Pol; gemeinsame Faktoren sind als Grenzwert zu behandeln.",
                      "For this lossless LC circuit, |S₁₁|² + |S₂₁|² = 1. Ψ may have poles at transmission zeros; common factors must be evaluated by their limit.",
                    )}
                  />
                ) : (
                  <p className="approximation-status is-reference">
                    {t(
                      "Die Schaltung enthält Widerstände. Ψ(p) bleibt der Quotient S₁₁/S₂₁; die verlustlose Beziehung |S₂₁|² = 1/(1 + |Ψ|²) gilt hier nicht. Den Dämpfungsverlauf bestimmt die vollständige S-Matrix.",
                      "The circuit contains resistors. Ψ(p) remains the ratio S₁₁/S₂₁; the lossless relation |S₂₁|² = 1/(1 + |Ψ|²) does not apply here. The attenuation response is determined by the full S-matrix.",
                    )}
                  </p>
                )}
                <MathView
                  title={t("Streumatrix S(p)", "Scattering matrix S(p)")}
                  latex={analysis.latex.s}
                  description={`${t("Jeder Eintrag ist Sᵢⱼ(p) = Nᵢⱼ(p)/D(p). Die Zählerpolynome und der gemeinsame Nenner sind unten einzeln angegeben. Für diese reziproke Schaltung gilt N₁₂(p) = N₂₁(p).", "Each entry is Sᵢⱼ(p) = Nᵢⱼ(p)/D(p). The numerator polynomials and common denominator are listed separately below. For this reciprocal circuit, N₁₂(p) = N₂₁(p).")} ${t("Leistungswellen", "Power waves")} · Z₁ = ${formatEngineering(analysis.z1, "Ω")} · Z₂ = ${formatEngineering(analysis.z2, "Ω")}`}
                />
                {([
                  ["s11", "N₁₁(p)"],
                  ["s12", "N₁₂(p)"],
                  ["s21", "N₂₁(p)"],
                  ["s22", "N₂₂(p)"],
                ] as const).map(([key, label]) => (
                  <MathView
                    key={key}
                    title={`${t("Zählerpolynom", "Numerator polynomial")} ${label}`}
                    latex={analysis.latex.numerators[key]}
                  />
                ))}
                <MathView
                  title={t(
                    "Gemeinsames Nennerpolynom D(p)",
                    "Common denominator polynomial D(p)",
                  )}
                  latex={analysis.latex.denominator}
                />
                <div className="polynomial-table">
                  <h3>
                    {t("Polynomkoeffizienten", "Polynomial coefficients")}
                  </h3>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{t("Potenz", "Power")}</th>
                          <th>D(p)</th>
                          <th>N₁₁(p)</th>
                          <th>N₁₂(p)</th>
                          <th>N₂₁(p)</th>
                          <th>N₂₂(p)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from(
                          {
                            length: Math.max(
                              analysis.denominator.length,
                              ...Object.values(analysis.numerators).map(
                                (p) => p.length,
                              ),
                            ),
                          },
                          (_, i) => (
                            <tr key={i}>
                              <td>
                                p<sup>{i}</sup>
                              </td>
                              {[
                                analysis.denominator,
                                analysis.numerators.s11,
                                analysis.numerators.s12,
                                analysis.numerators.s21,
                                analysis.numerators.s22,
                              ].map((p, j) => (
                                <td key={j}>
                                  {Number(
                                    (p[i] ?? 0).toPrecision(8),
                                  ).toString()}
                                </td>
                              ))}
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-note">
                    {t(
                      "Koeffizienten numerisch in doppelter Genauigkeit. Gemeinsame Faktoren können erhalten bleiben; die Darstellung ist nicht zwingend minimal.",
                      "Coefficients use double-precision arithmetic. Common factors may remain; the representation is not necessarily minimal.",
                    )}{" "}
                    {projectBand &&
                      t(
                        "Bei schmalen Bandfiltern können ausmultiplizierte Polynome numerisch empfindlich sein. Der Frequenzgang wird direkt aus den einzelnen Zweitoren berechnet.",
                        "Expanded polynomials can be numerically sensitive for narrow-band filters. The frequency response is calculated directly from the individual two-port sections.",
                      )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bom-content">
                <div className="response-heading">
                  <div>
                    <h2>
                      {t(
                        "Bauelemente im Signalweg",
                        "Components along the signal path",
                      )}
                    </h2>
                    <p>
                      {t(
                        "Werte der aktuellen Schaltung, in physikalischen Einheiten.",
                        "Values in the current circuit, in physical units.",
                      )}
                    </p>
                  </div>
                  <button
                    className="small-button"
                    onClick={() =>
                      downloadFile(
                        t(
                          "filterstudio-bauelemente.csv",
                          "filterstudio-components.csv",
                        ),
                        [
                          t(
                            "Bezeichnung,Typ,Anordnung,Wert_SI,Kapazitaet_F",
                            "Label,Type,Configuration,Value_SI,Capacitance_F",
                          ),
                          ...evaluation.sections.map((s) =>
                            [
                              s.label ?? s.id,
                              s.kind,
                              s.connection,
                              s.value,
                              s.value2 ?? "",
                            ].join(","),
                          ),
                        ].join("\n"),
                        "text/csv",
                      )
                    }
                  >
                    <Download size={14} /> CSV
                  </button>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{t("Bauelement", "Component")}</th>
                        <th>{t("Typ", "Type")}</th>
                        <th>{t("Anordnung", "Configuration")}</th>
                        <th>{t("Wert", "Value")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evaluation.sections.map((s, i) => (
                        <tr
                          key={s.id}
                          onClick={() => setSelectedId(s.id)}
                          className="clickable-row"
                        >
                          <td>
                            <b>{s.label ?? `Z${i + 1}`}</b>
                          </td>
                          <td>
                            {s.kind === "LC"
                              ? s.resonator === "series"
                                ? t("LC-Serienkreis", "Series LC resonator")
                                : t("LC-Parallelkreis", "Parallel LC resonator")
                              : s.kind === "L"
                                ? t("Induktivität", "Inductor")
                                : s.kind === "C"
                                  ? t("Kapazität", "Capacitor")
                                  : t("Widerstand", "Resistor")}
                          </td>
                          <td>
                            {s.connection === "series"
                              ? t("Serienzweig", "Series branch")
                              : t("Querzweig", "Shunt branch")}
                          </td>
                          <td>
                            {formatComponentLabel(
                              s.value,
                              s.kind === "LC" ? "L" : s.kind,
                              language,
                              componentPrecision,
                            )}
                            {s.kind === "LC" &&
                              ` / ${formatComponentLabel(s.value2!, "C", language, componentPrecision)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="bom-note">
                  <Info size={16} />
                  <p>
                    {t(
                      "Ideales konzentriertes RLC-Modell. Bauteiltoleranzen, parasitäre Effekte und Verluste realer Spulen und Kondensatoren sind nicht enthalten.",
                      "Ideal lumped-element RLC model. Component tolerances, parasitics, and losses in real inductors and capacitors are not included.",
                    )}
                  </p>
                </div>
              </div>
            )}
          </section>
  );
  const wdfPlots = <WdfPlotPanel onRangeChange={setWdfRange} id={`${tabId}-wdf-plots`} project={circuit} liveModel={liveCircuit?.model} analysis={analysis}
    plotScales={plotScales} dbRange={sParameterDbRange} onDbRangeChange={setSParameterDbRange}
    onDetach={detached ? undefined : destination => detachCanvas(destination, 'wdf-response')} />;

  if (detached) return <div className={`detached-canvas-shell ${detachedPlots ? 'detached-plots' : ''}`}>

    <header className="detached-canvas-header">
      <div className="detached-canvas-title"><Activity size={22} aria-hidden="true" /><div>
        <strong>{project.name}</strong><span>Filterstudio · {detachedLabel}</span>
      </div></div>
      <div className="detached-canvas-actions">
        <span className={`live-badge ${detached.connected ? '' : 'warning'}`}><i />{detached.connected ? t('Mit Studio verbunden', 'Connected to studio') : t('Verbindung geschlossen', 'Disconnected')}</span>
        <button className="button" onClick={() => downloadFile(`${project.name || 'filter'}-copy.json`, JSON.stringify(project, null, 2), 'application/json')}>
          <Download size={15} />{t('Projektkopie speichern', 'Save project copy')}
        </button>
        <button className="button" disabled={!detached.connected} onClick={() => { detached.session.focus(detachedView); window.close(); }}>
          <ArrowRight size={15} />{t('Wieder andocken', 'Dock back')}
        </button>
      </div>
    </header>
    {!detached.connected && <p className="detached-disconnected" role="status">{t(
      'Das ursprüngliche Projekt wurde geschlossen. Die letzte Ansicht bleibt lesbar; du kannst eine Projektkopie speichern.',
      'The original project has closed. The last view remains visible; you can save a project copy.',
    )}</p>}
    <main inert={!detached.connected}>{detachedPlots ? detachedView === 'wdf-response' ? wdfPlots : resultsPanel : canvasPanel}</main>
    {toast && <div className="toast" role="status"><Info size={17} /><span>{translate(toast)}</span>
      <button aria-label={t('Hinweis schließen', 'Dismiss notification')} onClick={() => setToast('')}><X size={15} /></button>
    </div>}
  </div>;

  const filterSelector = (
    <div className="segmented filter-kind" role="group" aria-label={t("Filtertechnik", "Filter technology")}>
      {(["WDF", "IIR", "FIR"] as const).map(kind => {
        const selected = !playground && (project.digital?.kind ?? "WDF") === kind;
        return (
          <button
            key={kind}
            aria-pressed={selected}
            className={selected ? "active" : ""}
            disabled={generating}
            onClick={() => {
              if (playground) setMode?.("composer");
              if (selected || kind === (project.digital?.kind ?? 'WDF')) return;
              if (project.digital) {
                previousDigital.current = project.digital;
                manualDesigns.current[project.digital.kind] = project.digital.manual ? project.digital : undefined;
              }
              const preset = previousDigital.current ?? defaultDigital;
              const digital = kind === "WDF" ? undefined : manualDesigns.current[kind] ??
                (preset.kind === kind ? preset : { ...parameterDesign(preset), kind });
              commit({ ...project, digital });
            }}
          >
            {kind === "WDF" ? "Analog · WDF" : kind}
          </button>
        );
      })}
      <button className={`playground-switch ${playground ? 'active' : ''}`} aria-pressed={playground}
        onClick={() => setMode?.("playground")}><GitFork size={14} />Digital Playground</button>
    </div>
  );

  return (
    <div className="app-shell" hidden={!active}>
      <header className="app-header">
        <a
          className="brand"
          href={import.meta.env.MODE === "standalone" ? "?studio" : "./"}
          aria-label={t("Filterstudio Startseite", "Filterstudio home")}
        >
          <span className="brand-mark">
            <Activity size={25} strokeWidth={2} />
          </span>
          <span>
            filter<span className="brand-light">studio</span>
            <sup>v{import.meta.env.APP_VERSION}</sup>
          </span>
        </a>
        <nav aria-label={t("Hauptnavigation", "Main navigation")}>
          <button className={`nav-item${mode === "composer" || mode === "playground" ? " active" : ""}`} aria-pressed={mode === "composer" || mode === "playground"} onClick={openComposer}>
            <SlidersHorizontal size={15} /> Composer
          </button>
          <button className={`nav-item${building ? " active" : ""}`} aria-pressed={building} onClick={() => setMode?.("bank")}>
            <GitFork size={16}/> {t("Filterbank","Filter bank")}
          </button>
          <button className={`nav-item${simulating ? " active" : ""}`} aria-pressed={simulating} onClick={simulate}>
            <Waves size={16} /> Simulator
          </button>
          <a className="nav-item" href="?manual" target="_blank" rel="noopener" title={t("Handbuch in neuem Tab öffnen", "Open manual in new tab")}>
            <BookOpen size={15} /> {t("Grundlagen", "Fundamentals")}
          </a>
        </nav>
        <div className="header-right">
          <div className="preferences-controls">
            <select
              className="language-select"
              aria-label={t("Sprache", "Language")}
              value={language}
              onChange={(e) =>
                setLanguage(e.target.value === "en" ? "en" : "de")
              }
            >
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
            <button
              className="theme-toggle"
              aria-pressed={theme === "dark"}
              aria-label={
                theme === "dark"
                  ? t("Helles Design aktivieren", "Switch to light mode")
                  : t("Dunkles Design aktivieren", "Switch to dark mode")
              }
              title={
                theme === "dark"
                  ? t("Helles Design aktivieren", "Switch to light mode")
                  : t("Dunkles Design aktivieren", "Switch to dark mode")
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
          {remoteConnected && (
            <span className="local-status">
              <i /> {t("API/MCP verbunden", "API/MCP connected")}
            </span>
          )}
          <button
            className="button secondary"
            onClick={() => fileRef.current?.click()}
          >
            <FolderOpen size={15} /> {t("Öffnen", "Open")}
          </button>
          <div className="export-container">
            <button
              className="button primary"
              onClick={() => setShowExport(!showExport)}
            >
              <ArrowDownToLine size={15} /> {t("Exportieren", "Export")}{" "}
              <ChevronDown size={13} />
            </button>
            {showExport && (
              <div className="export-menu">
                <button onClick={save}>
                  <FileJson size={17} />
                  <span>
                    {t("Projekt speichern", "Save project")}
                    <small>
                      {t(
                        "JSON · später weiterbearbeiten",
                        "JSON · continue editing later",
                      )}
                    </small>
                  </span>
                </button>
                {!bankVisible && <>
                  {!playground && <button disabled={exportingReport || (!project.digital && !analysis)} onClick={() => exportReport("tex")}>
                    <Code2 size={17} /><span>{t("LaTeX exportieren", "Export LaTeX")}
                      <small>{project.digital ? t("TikZ · Signalfluss, Plots und Formeln", "TikZ · signal flow, plots and formulas")
                        : t("TikZ · Schaltung, Plots und Matrizen", "TikZ · circuit, plots and matrices")}</small></span>
                  </button>}
                  <button disabled={exportingReport || (!playground && !project.digital && !analysis)} onClick={() => exportReport("pdf")}>
                    <Download size={17} /><span>{t("PDF exportieren", "Export PDF")}
                      <small>{playground ? t("Signalflussgraph und Analyse", "Signal-flow graph and analysis")
                        : project.digital ? t("Vektorgrafiken und Koeffizienten", "Vector graphics and coefficients")
                        : t("Vektorbericht mit Schaltung und Analyse", "Vector report with circuit and analysis")}</small></span>
                  </button>
                </>}
                {!playground && !bankVisible && !project.digital && <>
                <button onClick={() => { setShowExport(false); setShowCircuitExport(true); }} disabled={!analysis}>
                  <Download size={17} />
                  <span>
                    {t("Schaltung als TikZ / PDF", "Circuit as TikZ / PDF")}
                    <small>{t("Schaltzeichen, Matrizen und Diagramme auswählen", "Choose circuit symbols, matrices and plots")}</small>
                  </span>
                </button>
                <button onClick={exportTouchstone} disabled={!analysis}>
                  <Waves size={17} />
                  <span>
                    {t("Touchstone exportieren", "Export Touchstone")}
                    <small>
                      {t("S-Parameter als .s2p", "S-parameters as .s2p")}
                    </small>
                  </span>
                </button>
                </>}
              </div>
            )}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => void importFile(e.target.files?.[0])}
        />
      </header>
      {navigation?.(name => commit({ ...project, name }))}
      <section
        role="tabpanel"
        id={`filter-panel-${tabId}`}
        aria-labelledby={`filter-tab-${tabId}`}
        tabIndex={0}
      >
      <div className="project-header">
        <div className="project-identity">
          <div className="breadcrumb">
            <span>{t("Arbeitsbereich", "Workspace")}</span>
            <ChevronRight size={12} />
            <input
              aria-label={t("Projektname", "Project name")}
              value={project.name}
              maxLength={120}
              onChange={(e) => {
                setProject({ ...project, name: e.target.value });
                setEdited(true);
              }}
            />
            {edited && (
              <span
                className="unsaved-dot"
                title={t(
                  "Änderungen noch nicht heruntergeladen",
                  "Changes not downloaded yet",
                )}
              />
            )}
          </div>
          {playground ? <div className="project-title"><h1>Digital Playground</h1>
            <span className="order-badge">{formatEngineering(graph.rate, "Hz", 6)}<span ref={setTargetSlot} /></span>
          </div> : bankVisible || project.digital ? <div className="project-title">
            <h1>{bankVisible ? t("Filterbank", "Filter bank") : project.digital!.kind + " · " + (project.digital!.manual ? t("Manuell", "Manual") : responseLabels[project.digital!.response])}</h1>
            <span className="order-badge">{bankVisible ? t(`${project.bank?.branches.length ?? 0} Zweige`,`${project.bank?.branches.length ?? 0} branches`) : formatEngineering(project.digital!.sampleRate,"Hz",6)}<span ref={setTargetSlot} /></span>
          </div> : <>
          <div className="project-title">
            <h1>
              {matchesPrototype
                ? title
                : t("Eigener Filterentwurf", "Custom filter design")}
            </h1>
            <span className="order-badge">
              {matchesPrototype
                ? t(
                    `${filterDegree(project.settings)}. Ordnung`,
                    `Order ${filterDegree(project.settings)}`,
                  )
                : t("RLC-Kaskade", "RLC cascade")}
              <span ref={setTargetSlot} />
            </span>
          </div>
          </>}
        </div>
        <div ref={setTransport} className="composer-transport" />
        {!playground && !bankVisible && !project.digital && <div className="project-summary" role="group" aria-label={t("Filtereigenschaften", "Filter properties")}>
          <span>
            <b>{formatEngineering(circuit.settings.cutoff, "Hz")}</b>{" "}
            {projectBand
              ? t("Mittenfrequenz", "Center frequency")
              : t("Bezugsfrequenz", "Reference frequency")}
          </span>
          <span>
            <b>{formatEngineering(project.settings.impedance, "Ω")}</b>{" "}
            {t("Tor 1", "Port 1")}
          </span>
          <span>
            <b>{project.nodes.filter((n) => n.section).length}</b>{" "}
            {t("Zweitore", "Two-port sections")}
          </span>
        </div>}
      </div>
      <div ref={setTuningSlot} className="live-tuning-slot" />
      {active && mode === "playground" && <Suspense fallback={<div aria-busy="true"/>}>
        <DigitalPlayground graph={graph} scalesRef={playgroundScales}
          selector={filterSelector} change={graph => commit({ ...project, playground: graph })}
          undo={history.length ? undo : undefined} redo={future.length ? redo : undefined} />
      </Suspense>}
      {active && !playground && (building || (!simulating && project.digital)) && <Suspense fallback={<div aria-busy="true"/>}>
        <FilterDesigner exportRef={digitalExportRef} bankTuning={bankTuning} tunedBlock={tunedBlock} project={project} bank={building} filterSelector={filterSelector} openFilters={() => openFilters?.(tabId) ?? []} commit={commit}
          undo={history.length ? undo : undefined} redo={future.length ? redo : undefined}/>
      </Suspense>}
      <Suspense fallback={simulating ? <div role="status">{t("Simulator wird geladen …", "Loading simulator …")}</div> : null}>
        <Simulator commit={commit} onBankTuning={setBankTuning} onTunedBlock={setTunedBlock} active={active} visible={simulating} transport={transport} tuningSlot={tuningSlot} targetSlot={targetSlot} project={project}
          graph={graph} requestedTarget={requestedTarget} setTarget={setRunTarget} onPlaying={setPlayingTarget}
          filterLabel={project.digital ? project.digital.manual ? t("Manuell", "Manual") : responseLabels[project.digital.response] : matchesPrototype
            ? title + " · " + t(`${filterDegree(project.settings)}. Ordnung`, `Order ${filterDegree(project.settings)}`)
            : t("Eigener Filterentwurf", "Custom filter design")}
          pending={generatorDirty} onComposer={openComposer} onSimulator={simulate} />
      </Suspense>
      <main className="studio-layout" inert={!analogVisible} aria-hidden={!analogVisible}>
        <aside className="sidebar">
          {analogVisible && filterSelector}
          <div className="sidebar-tabs">
            <button
              onClick={() => setPaletteTab("generator")}
              className={paletteTab === "generator" ? "active" : ""}
            >
              <Sparkles size={15} /> Generator
            </button>
            <button
              onClick={() => setPaletteTab("elements")}
              className={paletteTab === "elements" ? "active" : ""}
            >
              <Grip size={15} /> {t("Bauelemente", "Components")}
            </button>
          </div>
          {paletteTab === "generator" ? (
            <div className="generator">
              <button
                type="button"
                className="section-eyebrow generator-section-toggle"
                aria-expanded={characteristicExpanded}
                aria-controls={`characteristic-${tabId}`}
                title={characteristicExpanded ? t("Einklappen", "Collapse") : t("Ausklappen", "Expand")}
                onClick={() => setCharacteristicExpanded(expanded => !expanded)}
              >
                <span>{t("01 / FILTERCHARAKTERISTIK", "01 / FILTER CHARACTERISTIC")}</span>
                {characteristicExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              </button>
              <div id={`characteristic-${tabId}`} className="generator-section-content" hidden={!characteristicExpanded}>
                <div className="family-list">
                  {(["butterworth", "chebyshev", "chebyshev2", "cauer", "bessel", "legendre", "linkwitz-riley"] as FilterFamily[]).map(
                    (family, i) => (
                      <button
                        key={family}
                        className={`family-option ${settings.family === family ? "selected" : ""}`}
                        onClick={() =>
                          updateSettings({
                            family,
                          })
                        }
                      >
                        <span className="family-curve">
                          <svg width="33" height="24" viewBox="0 0 35 25">
                            <path
                              d={
                                i === 0
                                  ? "M2 5C17 5 18 5 22 10S26 21 33 22"
                                  : i === 1
                                    ? "M2 6Q5 1 9 6T17 6Q21 2 23 10T33 23"
                                    : i === 2 ? "M2 5C15 5 17 5 21 14L24 23Q27 13 29 23L33 19"
                                    : i === 4 ? "M2 5C11 5 16 8 21 13S29 22 33 23"
                                    : i === 5 ? "M2 5C7 5 8 8 14 8S20 9 23 15S28 23 33 23"
                                    : i === 6 ? "M2 5C12 5 16 6 20 12S27 22 33 23"
                                    : "M2 6Q5 1 9 6T17 6Q21 1 22 12L24 23Q27 13 29 23L33 19"
                              }
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            />
                          </svg>
                        </span>
                        <span>
                          <strong>{familyNames[family]}</strong>
                          <small>{familyDescriptions[family]}</small>
                        </span>
                        <span className="radio-dot">
                          {settings.family === family && <span />}
                        </span>
                      </button>
                    ),
                  )}
                </div>
                <label className="field-label">
                  {t("Filtertyp", "Response type")}
                </label>
                <div
                  className="segmented response-type"
                  aria-label={t("Filtertyp", "Response type")}
                >
                  {(["lowpass", "highpass", "bandpass", "bandstop"] as const).map(
                    (response) => (
                      <button
                        key={response}
                        className={settings.response === response ? "active" : ""}
                        aria-pressed={settings.response === response}
                        onClick={() => updateSettings({ response })}
                      >
                        {responseLabels[response]}
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div className="sidebar-divider" />
              <button
                type="button"
                className="section-eyebrow generator-section-toggle"
                aria-expanded={designExpanded}
                aria-controls={`design-${tabId}`}
                title={designExpanded ? t("Einklappen", "Collapse") : t("Ausklappen", "Expand")}
                onClick={() => setDesignExpanded(expanded => !expanded)}
              >
                <span>{t("02 / ENTWURF", "02 / DESIGN")}</span>
                {designExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              </button>
              <div id={`design-${tabId}`} className="generator-section-content" hidden={!designExpanded}>
                <div
                  className="segmented design-mode"
                  aria-label={t("Entwurfsmodus", "Design mode")}
                >
                  <button
                    className={designMode === "parameters" ? "active" : ""}
                    aria-pressed={designMode === "parameters"}
                    onClick={() => selectDesignMode("parameters")}
                  >
                    {t("Parameter", "Parameters")}
                  </button>
                  <button
                    className={designMode === "tolerance" ? "active" : ""}
                    aria-pressed={designMode === "tolerance"}
                    onClick={() => selectDesignMode("tolerance")}
                  >
                    {t("Toleranzmaske", "Tolerance mask")}
                  </button>
                </div>
                {designMode === "tolerance" ? (
                  <ToleranceControls
                    spec={toleranceDraft}
                    design={toleranceDesign}
                    family={settings.family}
                    frequencyUnit={frequencyUnit}
                    onFrequencyUnitChange={setFrequencyUnit}
                    onChange={setToleranceDraft}
                  />
                ) : (
                  <>
                    <div className="order-label">
                      <label htmlFor={`order-${tabId}`}>
                        {bandMode
                          ? t("Prototypordnung", "Prototype order")
                          : t("Filterordnung", "Filter order")}{" "}
                        <span>n</span>
                      </label>
                      <div className="stepper">
                        <button
                          aria-label={t(
                            "Filterordnung verringern",
                            "Decrease filter order",
                          )}
                          disabled={
                            settings.order <=
                            orderLimits.min
                          }
                          onClick={() =>
                            updateSettings({
                              order:
                                settings.order -
                                orderLimits.step,
                            })
                          }
                        >
                          <Minus size={12} />
                        </button>
                        <b>{settings.order}</b>
                        <button
                          aria-label={t(
                            "Filterordnung erhöhen",
                            "Increase filter order",
                          )}
                          disabled={
                            settings.order >=
                            orderLimits.max
                          }
                          onClick={() =>
                            updateSettings({
                              order:
                                settings.order +
                                orderLimits.step,
                            })
                          }
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <input
                      id={`order-${tabId}`}
                      aria-label={
                        bandMode
                          ? t("Prototypordnung", "Prototype order")
                          : t("Filterordnung", "Filter order")
                      }
                      className="order-range"
                      type="range"
                      min={orderLimits.min}
                      max={orderLimits.max}
                      step={orderLimits.step}
                      value={settings.order}
                      onChange={(e) =>
                        updateSettings({ order: Number(e.target.value) })
                      }
                    />
                    <div className="range-labels">
                      <span>{orderLimits.min}</span>
                      <span>{orderLimits.max}</span>
                    </div>
                    {settings.family === "chebyshev2" && <p className="band-order-note">{t(
                      "Passive LC-Leiter: ungerade Grade 1–11; ab n = 5 mindestens 30 dB, ab n = 7 mindestens 60 dB, bei n = 11 genau 80 dB. Die Frequenzgrenzen liegen bei −Rs dB.",
                      "Passive LC ladder: odd orders 1–11; at least 30 dB for n ≥ 5, 60 dB for n ≥ 7, exactly 80 dB for n = 11. Frequency edges are at −Rs dB.",
                    )}</p>}
                    {settings.family === "linkwitz-riley" && <p className="band-order-note">{t(
                      "Gerade Grade 2–100. Ein Zweig mit quadrierter Butterworth-Übertragungsfunktion der Ordnung n/2; Übernahme bei −6,0206 dB.",
                      "Even orders 2–100. One branch with the squared Butterworth transfer function of order n/2; crossover at −6.0206 dB.",
                    )}</p>}
                    {draftBand ? (
                      <>
                        <p className="band-order-note">
                          {t(
                            `n = ${settings.order} → Bandfilter ${filterDegree(settings)}. Ordnung`,
                            `n = ${settings.order} → band filter of order ${filterDegree(settings)}`,
                          )}
                        </p>
                        <div className="parameter-field">
                          <label className="field-label">
                            {t("Untere Bandgrenze", "Lower band edge")}{" "}
                            <span>f₁</span>
                          </label>
                          <FrequencyInput
                            {...frequencyInputUnit}
                            label={t("Untere Bandgrenze", "Lower band edge")}
                            value={draftBand.lower}
                            min={1}
                            max={draftBand.upper * (1 - 1e-8)}
                            onChange={(n) =>
                              updateSettings({
                                cutoff: Math.sqrt(n * draftBand.upper),
                                bandwidth: draftBand.upper - n,
                              })
                            }
                          />
                        </div>
                        <div className="parameter-field">
                          <label className="field-label">
                            {t("Obere Bandgrenze", "Upper band edge")}{" "}
                            <span>f₂</span>
                          </label>
                          <FrequencyInput
                            {...frequencyInputUnit}
                            label={t("Obere Bandgrenze", "Upper band edge")}
                            value={draftBand.upper}
                            min={draftBand.lower * (1 + 1e-8)}
                            max={1e12}
                            onChange={(n) =>
                              updateSettings({
                                cutoff: Math.sqrt(n * draftBand.lower),
                                bandwidth: n - draftBand.lower,
                              })
                            }
                          />
                        </div>
                        <div className="band-summary">
                          <span>
                            {t("Mittenfrequenz f₀", "Center frequency f₀")}{" "}
                            <b>{formatEngineering(settings.cutoff, "Hz")}</b>
                          </span>
                          <span>
                            {t("Bandbreite B", "Bandwidth B")}{" "}
                            <b>{formatEngineering(settings.bandwidth!, "Hz")}</b>
                          </span>
                          <small>
                            {t("Grenzen bei", "Edges at")}{" "}
                            {hasHalfPowerCutoff(settings.family)
                              ? `−${number(3.01)}`
                              : settings.family === "linkwitz-riley" ? `−${number(6.02)}`
                              : `−${number(settings.family === "chebyshev2" ? settings.attenuation : settings.ripple)}`}{" "}
                            dB · f₀ = √(f₁ f₂)
                          </small>
                        </div>
                        {bandTooNarrow && (
                          <p className="band-validation" role="status">
                            {t(
                              `Die Bandbreite muss mindestens ${number(100 * MIN_RELATIVE_BANDWIDTH)} % der Mittenfrequenz betragen.`,
                              `Bandwidth must be at least ${number(100 * MIN_RELATIVE_BANDWIDTH)}% of the center frequency.`,
                            )}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="parameter-field">
                        <label className="field-label">
                          {hasHalfPowerCutoff(settings.family)
                            ? t("Grenzfrequenz", "Cutoff frequency")
                            : settings.family === "linkwitz-riley" ? t("Übernahmefrequenz", "Crossover frequency")
                            : settings.family === "chebyshev2" ? t("Sperrbandgrenze", "Stopband edge") : t("Durchlassgrenze", "Passband edge")}{" "}
                          <span>f₀</span>
                        </label>
                        <FrequencyInput
                          {...frequencyInputUnit}
                          label={hasHalfPowerCutoff(settings.family)
                            ? t("Grenzfrequenz", "Cutoff frequency")
                            : settings.family === "linkwitz-riley" ? t("Übernahmefrequenz", "Crossover frequency")
                            : settings.family === "chebyshev2" ? t("Sperrbandgrenze", "Stopband edge") : t("Durchlassgrenze", "Passband edge")}
                          value={settings.cutoff}
                          onChange={(n) => updateSettings({ cutoff: n })}
                        />
                      </div>
                    )}
                  </>
                )}
                <LadderStartControl settings={settings} onChange={ladderStart => updateSettings({ ladderStart })} />
                <CauerVariantControl settings={settings} onChange={updateSettings} />
                <div className="parameter-field">
                  <label className="field-label">
                    {t("Quellenimpedanz", "Source impedance")} <span>Rₛ</span>
                  </label>
                  <PositiveInput
                    label={t(
                      "Quellenimpedanz in Ohm",
                      "Source impedance in ohms",
                    )}
                    value={settings.impedance}
                    unit="Ω"
                    min={0.01}
                    max={1e6}
                    onChange={(n) => updateSettings({ impedance: n })}
                  />
                </div>
                <LoadImpedanceControl settings={designMode === "tolerance" ? toleranceDesign.settings ?? settings : settings} onChange={updateSettings} />
                {designMode === "parameters" &&
                  (settings.family === "chebyshev" || settings.family === "cauer") && (
                    <div className="parameter-field">
                      <label className="field-label">
                        {t("Durchlasswelligkeit", "Passband ripple")}{" "}
                        <span>Rₚ</span>
                      </label>
                      <PositiveInput
                        label={t(
                          "Durchlasswelligkeit in dB",
                          "Passband ripple in dB",
                        )}
                        value={settings.ripple}
                        unit="dB"
                        min={MIN_PASSBAND_RIPPLE}
                        max={MAX_PASSBAND_RIPPLE}
                        onChange={(n) => updateSettings({ ripple: n })}
                      />
                    </div>
                  )}
                {designMode === "parameters" && (settings.family === "cauer" || settings.family === "chebyshev2") && (
                  <div className="parameter-field">
                    <label className="field-label">
                      {t("Sperrdämpfung", "Stopband attenuation")} <span>Rₛ</span>
                    </label>
                    <PositiveInput
                      label={t(
                        "Sperrdämpfung in dB",
                        "Stopband attenuation in dB",
                      )}
                      value={settings.attenuation}
                      unit="dB"
                      min={minimumStopbandAttenuation(settings.family, settings.order)}
                      max={80}
                      onChange={(n) => updateSettings({ attenuation: n })}
                    />
                  </div>
                )}
                {designMode === "parameters" && (
                  <PrototypeParameterControls settings={settings} onChange={updateSettings} />
                )}
                <button
                  className="generate-button"
                  onClick={() => void generate()}
                  disabled={
                    generating ||
                    (designMode === "tolerance"
                      ? !toleranceDesign.settings ||
                        Boolean(tolerancePreview.error)
                      : bandTooNarrow)
                  }
                >
                  <Sparkles size={16} />
                  {generating
                    ? t("Berechne Schaltung …", "Calculating circuit …")
                    : t("Schaltung generieren", "Generate circuit")}
                  <ArrowRight size={16} />
                </button>
                <p className="generator-footnote">
                  {generatorDirty
                    ? t(
                        "Neue Parameter bereit. Generieren ersetzt die aktuelle Schaltung.",
                        "New parameters ready. Generating replaces the current circuit.",
                      )
                    : t(
                        "Erzeugt eine editierbare LC-Leiterschaltung.",
                        "Creates an editable LC ladder circuit.",
                      )}
                </p>
                {designMode === "parameters" &&
                  notes.length > 0 &&
                  !generatorDirty && (
                    <div className="synthesis-notes">
                      {notes.map((n, i) => (
                        <p key={i}>{translate(n)}</p>
                      ))}
                    </div>
                  )}
              </div>
            </div>
          ) : (
            <div className="element-palette">
              <div className="section-eyebrow">
                {t(
                  "BAUSTEINE FÜR DEINEN FILTER",
                  "BUILDING BLOCKS FOR YOUR FILTER",
                )}
              </div>
              <p className="palette-intro">
                {t(
                  "In die Schaltung ziehen oder per Klick vor dem Ausgang einfügen.",
                  "Drag onto the canvas or click to insert before the output.",
                )}
              </p>
              {palette.map((p) => (
                <button
                  className="palette-item"
                  key={p.key}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/filterstudio", p.key);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => addSection(p.key)}
                >
                  <span className="palette-glyph">
                    <Glyph kind={p.glyph} />
                  </span>
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.description}</small>
                  </span>
                  <Grip size={14} />
                </button>
              ))}
            </div>
          )}
          <div className="learning-tip">
            <span className="tip-icon">
              <BookOpen size={17} />
            </span>
            <div>
              <strong>
                {t(
                  "Vom Entwurf zum Verständnis.",
                  "From design to understanding.",
                )}
              </strong>
              <p>
                {t(
                  "Ändere ein Bauelement und beobachte, wie sich der Frequenzgang verändert.",
                  "Change a component and observe how the frequency response changes.",
                )}
              </p>
              <button onClick={() => openManual("start")}>
                {t("So funktioniert’s", "How it works")}{" "}
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
          <div className="sidebar-footer">
            <button className="acknowledgements-button" onClick={onOpenAcknowledgements}>
              <BookOpen size={14} aria-hidden="true" /> Credits
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>
        </aside>
        <div className="workspace">
          {canvasPanel}
          {circuitView === 'wdf' && wdfPlots}
          {resultsPanel}
          <footer className="workspace-footer">
            <span>
              <span className="tiny-brand">ƒ</span>{" "}
              {t(
                "Ein Werkzeug zum Entdecken und Verstehen.",
                "A tool for exploration and understanding.",
              )}
            </span>
            <button onClick={() => openManual("analysis")}>
              {t("Modell & Methoden", "Model & methods")}{" "}
              <ArrowRight size={12} />
            </button>
            <span>
              {remoteConnected ? t("Mit lokalem Server verbunden.", "Connected to the local server.") : t(
                "Kein Server. Deine Daten bleiben hier.",
                "No server. Your data stays here.",
              )}
            </span>
          </footer>
        </div>
      </main>
      </section>
      {active && toast && (
        <div className="toast" role="status">
          <Info size={17} />
          <span>{translate(toast)}</span>
          <button
            aria-label={t("Hinweis schließen", "Dismiss notification")}
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {active && showCircuitExport && analysis && (
        <Suspense fallback={<div className="toast" role="status">{t("Schaltungsexport wird geladen …", "Loading circuit export …")}</div>}>
          <CircuitExportDialog project={circuit} analysis={analysis}
            initialWdf={circuitView === 'wdf'} reference={exportReference} plotContext={exportContext} onClose={() => setShowCircuitExport(false)} />
        </Suspense>
      )}
    </div>
  );
});
