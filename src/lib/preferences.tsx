import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  formatNumber,
  loadPreferences,
  preferenceKeys,
  savePreference,
  themeColors,
  validLanguage,
  validTheme,
  validCircuitSymbols,
  type CircuitSymbols,
  type Language,
  type PreferenceSnapshot,
  type PreferenceStorage,
  type Theme,
} from "./preference-storage";
import { translateMessage } from "./messages";

export type { Language, Theme, CircuitSymbols } from "./preference-storage";
export type Translator = (de: string, en: string) => string;
export type Preferences = {
  language: Language;
  setLanguage: (language: Language) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  circuitSymbols: CircuitSymbols;
  setCircuitSymbols: (symbols: CircuitSymbols) => void;
  showSourceAndLoad: boolean;
  setShowSourceAndLoad: (show: boolean) => void;
  t: Translator;
  translate: (message: string) => string;
  /** Locale-aware formatting with up to `digits` significant digits (default 4). */
  number: (value: number, digits?: number) => string;
};

const PreferencesContext = createContext<Preferences | null>(null);
const storage = (): PreferenceStorage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};
const darkPreference = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : undefined;
// The only server-rendered view is the GitHub Pages landing page.
const landing = () => typeof document === "undefined" || document.documentElement.dataset.page === "landing";
const initialPreferences = () => {
  const values = loadPreferences(storage(), landing() || !!darkPreference()?.matches);
  // Only used for a handoff when the browser denied preference storage.
  if (typeof location !== "undefined") {
    const params = new URLSearchParams(location.search);
    const theme = params.get("theme"), language = params.get("lang");
    if (validTheme(theme)) { values.theme = theme; values.themeIsExplicit = true; }
    if (validLanguage(language)) values.language = language;
  }
  return values;
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] =
    useState<PreferenceSnapshot>(initialPreferences);
  const { language, theme, themeIsExplicit, circuitSymbols, showSourceAndLoad } = preferences;
  const setLanguage = useCallback((value: Language) => {
    if (!validLanguage(value)) return;
    setPreferences((previous) => ({ ...previous, language: value }));
    savePreference(storage(), preferenceKeys.language, value);
  }, []);
  const setTheme = useCallback((value: Theme) => {
    if (!validTheme(value)) return;
    setPreferences((previous) => ({
      ...previous,
      theme: value,
      themeIsExplicit: true,
    }));
    savePreference(storage(), preferenceKeys.theme, value);
  }, []);
  const setCircuitSymbols = useCallback((value: CircuitSymbols) => {
    if (!validCircuitSymbols(value)) return;
    setPreferences((previous) => ({ ...previous, circuitSymbols: value }));
    savePreference(storage(), preferenceKeys.circuitSymbols, value);
  }, []);
  const setShowSourceAndLoad = useCallback((value: boolean) => {
    setPreferences((previous) => ({ ...previous, showSourceAndLoad: value }));
    savePreference(storage(), preferenceKeys.showSourceAndLoad, String(value));
  }, []);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dataset.theme = theme;
    html.style.colorScheme = theme;
    html.style.backgroundColor = themeColors[theme];
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", themeColors[theme]);
    document.title =
      language === "de"
        ? "Filterstudio · Interaktives Filterlabor"
        : "Filterstudio · Interactive filter lab";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        language === "de"
          ? "Filter verstehen, analoge und digitale Filter entwerfen und Audiosignale mit Spektrumanalysator, Wasserfall und Spektrogramm untersuchen."
          : "Learn how filters work, design analog and digital filters, and measure live audio with a spectrum analyzer, waterfall and spectrogram.",
      );
  }, [language, theme]);

  useEffect(() => {
    if (themeIsExplicit || landing()) return;
    const media = darkPreference();
    if (!media) return;
    const update = (event: MediaQueryListEvent) =>
      setPreferences((previous) =>
        previous.themeIsExplicit
          ? previous
          : { ...previous, theme: event.matches ? "dark" : "light" },
      );
    if (media.addEventListener) {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, [themeIsExplicit]);

  useEffect(() => {
    const update = (event: StorageEvent) => {
      // Ignore sessionStorage changes that happen to use the same key.
      if (event.storageArea && event.storageArea !== storage()) return;
      if (event.key === null) {
        setPreferences(initialPreferences());
        return;
      }
      if (event.key === preferenceKeys.language) {
        setPreferences((previous) => ({
          ...previous,
          language: validLanguage(event.newValue) ? event.newValue : "en",
        }));
      } else if (event.key === preferenceKeys.circuitSymbols) {
        setPreferences((previous) => ({
          ...previous,
          circuitSymbols: validCircuitSymbols(event.newValue) ? event.newValue : "european",
        }));
      } else if (event.key === preferenceKeys.showSourceAndLoad) {
        setPreferences((previous) => ({
          ...previous,
          showSourceAndLoad: event.newValue !== "false",
        }));
      } else if (event.key === preferenceKeys.theme) {
        const explicit = validTheme(event.newValue);
        const nextTheme = explicit
          ? (event.newValue as Theme)
          : landing() || darkPreference()?.matches
            ? "dark"
            : "light";
        setPreferences((previous) => ({
          ...previous,
          theme: nextTheme,
          themeIsExplicit: explicit,
        }));
      }
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  const value = useMemo<Preferences>(
    () => ({
      language,
      theme,
      setLanguage,
      setTheme,
      circuitSymbols,
      setCircuitSymbols,
      showSourceAndLoad,
      setShowSourceAndLoad,
      t: (de, en) => (language === "de" ? de : en),
      translate: (message) => translateMessage(message, language),
      number: (value, digits) => formatNumber(value, language, digits),
    }),
    [language, theme, setLanguage, setTheme, circuitSymbols, setCircuitSymbols, showSourceAndLoad, setShowSourceAndLoad],
  );
  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): Preferences {
  const value = useContext(PreferencesContext);
  if (!value)
    throw new Error("usePreferences must be used within PreferencesProvider.");
  return value;
}
