// Startup and React.lazy share the same Vite chunks, including their styles.
export const studioModules = {
  designer: () => import("./components/FilterDesigner"),
  simulator: () => import("./simulator/Simulator"),
  analyzer: () => import("./simulator/DetachedAnalyzer"),
  manual: () => import("./components/ManualPage"),
  credits: () => import("./components/AcknowledgementsPage"),
  exportDialog: () => import("./components/CircuitExportDialog"),
  pdf: () => import("./lib/circuit-pdf"),
};
