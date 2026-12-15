import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  CircuitBoard,
  Coffee,
  Download,
  FileText,
  GitFork,
  Layers,
  Maximize2,
  Moon,
  Network,
  SlidersHorizontal,
  Sun,
  Waypoints,
  X,
} from "lucide-react";
import { usePreferences } from "../lib/preferences";
import { preferenceKeys } from "../lib/preference-storage";

const images = import.meta.glob<string>("./screens/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});
const views = {
  analog: CircuitBoard,
  wdf: Network,
  iir: Waypoints,
  play: GitFork,
  water: Layers,
  spectro: AudioLines,
  layers: SlidersHorizontal,
};
type View = keyof typeof views;
type Shot = View | "water-chart" | "spectro-chart" | "fir" | "fir-impulse" | "report";

function Logo() {
  return (
    <a className="brand" href="#top">
      <i>
        <Activity />
      </i>
      <b>
        filter<span>studio</span>
      </b>
    </a>
  );
}

function StudioLink({
  short = false,
  destination = "studio",
  children,
}: {
  short?: boolean;
  destination?: "studio" | "manual" | "studio#acknowledgements";
  children?: React.ReactNode;
}) {
  const { t, theme, language } = usePreferences();
  function handoff(event: MouseEvent<HTMLAnchorElement>) {
    // The landing page starts dark even on a light OS. Carry that default
    // into the workspace, including when no switch has been touched.
    const url = new URL(event.currentTarget.href);
    try {
      localStorage.setItem(preferenceKeys.theme, theme);
      localStorage.setItem(preferenceKeys.language, language);
    } catch {
      url.searchParams.set("lang", language);
      url.searchParams.set("theme", theme);
      event.currentTarget.href = url.href;
    }
  }
  return (
    <a
      href={"?" + destination}
      onClick={handoff}
      onAuxClick={handoff}
      className={children ? undefined : "launch"}
    >
      {children ?? (
        <>
          {short ? t("Studio öffnen", "Open studio") : t("Filterstudio öffnen", "Open Filterstudio")}
          <ArrowRight />
        </>
      )}
    </a>
  );
}

function Header() {
  const { t, language, setLanguage, theme, setTheme } = usePreferences();
  const dark = theme === "dark";
  const toggle = dark ? t("Heller Modus", "Light mode") : t("Dunkler Modus", "Dark mode");
  return (
    <header id="top">
      <div className="wrap">
        <Logo />
        <nav aria-label={t("Hauptnavigation", "Main navigation")}>
          <a href="#learn">{t("Lernen", "Learn")}</a>
          <a href="#develop">{t("Entwickeln", "Develop")}</a>
          <a href="#iir-fir">IIR/FIR</a>
          <a href="#measure">{t("Messen", "Measure")}</a>
          <a href="#export">Export</a>
          <StudioLink destination="manual">
            {t("Handbuch", "Manual")}
            <ArrowUpRight />
          </StudioLink>
        </nav>
        <div className="controls">
          <div className="switch" role="group" aria-label={t("Sprache", "Language")}>
            {(["en", "de"] as const).map((lang) => (
              <button
                key={lang}
                lang={lang}
                aria-pressed={lang === language}
                onClick={() => setLanguage(lang)}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            id="theme"
            title={toggle}
            aria-label={toggle}
            onClick={() => setTheme(dark ? "light" : "dark")}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <StudioLink short />
        </div>
      </div>
    </header>
  );
}

const ribbons = (
  <svg
    className="ribbons"
    viewBox="0 0 1440 480"
    preserveAspectRatio="none"
    fill="none"
    stroke="currentColor"
    strokeWidth=".9"
    aria-hidden="true"
  >
    {Array.from({ length: 38 }, (_, i) => (
      <path
        key={i}
        d={`M-70 ${120 + i * 7} C130 ${-205 + i * 12} 235 ${485 - i * 10} 550 ${116 + i * 4.2} S950 ${300 - i * 5} 1070 ${195 - i * 2} C1260 ${120 + i * 10} 1330 ${-210 + i * 14} 1530 ${130 + i * 6}`}
      />
    ))}
  </svg>
);

function Screenshot({ name, alt, eager = false }: { name: Shot; alt: string; eager?: boolean }) {
  const { language, theme, t } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const dark = theme === "dark" && name !== "report" ? "dark-" : "";
  const src = images[`./screens/${language}-${dark}${name}.webp`];
  const [opened, setOpened] = useState(false);
  return (
    <>
      <button
        className="shot"
        data-shot={name}
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
        aria-label={t("Vergrößern", "Enlarge") + " · " + alt}
      >
        <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} />
        <i>
          <Maximize2 />
        </i>
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        onClose={() => setOpened(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <button
          className="close"
          aria-label={t("Schließen", "Close")}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {opened && <img src={src} alt={alt} />}
      </dialog>
    </>
  );
}

function Gallery() {
  const { t } = usePreferences();
  const [view, setView] = useState<View>(() => globalThis.location?.hash === "#iir-fir" ? "iir" : "analog");
  const [filter, setFilter] = useState<"iir" | "fir-impulse">("iir");
  useEffect(() => {
    function openDigitalFilters() {
      if (location.hash === "#iir-fir") {
        setView("iir");
        setFilter("iir");
      }
    }
    window.addEventListener("hashchange", openDigitalFilters);
    return () => window.removeEventListener("hashchange", openDigitalFilters);
  }, []);
  function selectView(key: View) {
    if (location.hash === "#iir-fir" && key !== "iir") {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    setView(key);
  }
  const labels: Record<View, string> = {
    analog: t("Analoge Filter", "Analog filters"),
    wdf: "WDF",
    iir: "IIR/FIR",
    play: "Digital Playground",
    water: t("Wasserfall", "Waterfall"),
    spectro: t("Spektrogramm", "Spectrogram"),
    layers: "Mixer & A/B",
  };
  return (
    <div className="gallery" id="iir-fir">
      <div className="tabs" role="group" aria-label={t("Studioansichten", "Studio views")}>
        {(Object.keys(views) as View[]).map((key) => {
          const Icon = views[key];
          return (
            <button key={key} aria-pressed={key === view} onClick={() => selectView(key)}>
              <Icon />
              {labels[key]}
            </button>
          );
        })}
      </div>
      <div className="frame">
        {view === "iir" ? (
          <>
            <div className="filter-views" role="group" aria-label={t("Digitalfilter", "Digital filters")}>
              <button aria-pressed={filter === "iir"} onClick={() => setFilter("iir")}>
                {t("IIR · Pole und Nullstellen", "IIR · Poles and zeros")}
              </button>
              <button aria-pressed={filter === "fir-impulse"} onClick={() => setFilter("fir-impulse")}>
                {t("FIR · Impulsantwort", "FIR · Impulse response")}
              </button>
            </div>
            <Screenshot
              name={filter}
              alt={filter === "iir"
                ? t("IIR-Tiefpass mit Biquad-Kaskade und Pol-Nullstellen-Diagramm", "IIR low-pass filter with a biquad cascade and pole-zero plot")
                : t("FIR-Tiefpass mit Verzögerungskette und Impulsantwort", "FIR low-pass filter with a delay line and impulse response")}
              eager
            />
          </>
        ) : <Screenshot name={view} alt={labels[view]} eager />}
      </div>
    </div>
  );
}

function Intro() {
  const { t } = usePreferences();
  return (
    <section className="intro">
      {ribbons}
      <div className="wrap">
        <div className="tag">
          <i />
          {t("Interaktives Filterlabor", "Interactive filter lab")}
        </div>
        <h1>
          {t("Filter verstehen.", "Understand filters.")}
          <br />
          <em>{t("Eigene entwickeln.", "Build your own.")}</em>
        </h1>
        <p>
          {t(
            "Verfolge Signale durch die Schaltung, entwirf analoge und digitale Filter und höre das Ergebnis direkt im Browser.",
            "Trace a signal through a circuit, design analog and digital filters, and hear the result. All in your browser.",
          )}
        </p>
        <div className="actions">
          <StudioLink />
          <a href="#measure">
            {t("Funktionen entdecken", "Explore features")}
            <ArrowDown />
          </a>
        </div>
        <Gallery />
      </div>
    </section>
  );
}

function Measurements() {
  const { t } = usePreferences();
  return (
    <section id="measure">
      <div className="tag">
        <AudioLines />
        {t("Audiosimulator", "Audio simulator")}
      </div>
      <h2>{t("Sehen, was du hörst.", "See what you hear.")}</h2>
      <div className="pair">
        <section>
          <Screenshot
            name="water-chart"
            alt={t("Wasserfalldiagramm eines obertonreichen Signals", "Waterfall showing a signal rich in harmonics")}
          />
          <h3>{t("Wasserfalldiagramm", "Waterfall")}</h3>
          <p>
            {t(
              "Verfolge die Spitzen im zeitlichen Verlauf der FFT-Spektren. Wechsle das Testsignal und prüfe, welche Obertöne der Filter durchlässt.",
              "Follow moving peaks across successive FFT spectra. Switch between test signals and see which harmonics pass through the filter.",
            )}
          </p>
        </section>
        <section>
          <Screenshot
            name="spectro-chart"
            alt={t(
              "Vier Sweeps vor und nach einem 5-kHz-Tiefpass",
              "Four sweeps before and after a 5 kHz low-pass filter",
            )}
          />
          <h3>{t("Spektrogramm", "Spectrogram")}</h3>
          <p>
            {t(
              "Links siehst du die Sweeprampen am Eingang, rechts das gefilterte Signal. Oberhalb von 5 kHz verblassen die Linien, weil der Tiefpass diese Frequenzen dämpft.",
              "Compare the input sweeps on the left with the filtered signal on the right. The lines fade above 5 kHz as the low-pass filter attenuates higher frequencies.",
            )}
          </p>
        </section>
      </div>
      <article>
        <div>
          <div className="tag">
            <SlidersHorizontal />
            {t("Quellen & Layer", "Sources & layers")}
          </div>
          <h2>{t("Testsignal mischen. Wirkung messen.", "Mix a test signal. Measure the difference.")}</h2>
          <p>
            {t(
              "Mische Sweep und Sägezahn in einem Layer. Lege rosa Rauschen auf einen zweiten. Vergleiche Ein- und Ausgang mit A/B-Markern oder miss den Pegel mit einem einzelnen Sweep.",
              "Combine a sweep and a sawtooth in one layer, then add pink noise in another. Compare input and output with A/B markers or measure levels across a single sweep.",
            )}
          </p>
          <p>
            {t(
              "Öffne deine eigene Audiodatei, etwa WAV, MP3, FLAC oder AIFF. Sie bleibt im Browser und wird nicht hochgeladen. Du kannst auch ein Mikrofon oder einen MP3/AAC-Stream verwenden und Messungen als CSV oder PNG speichern.",
              "Open your own audio file, such as WAV, MP3, FLAC or AIFF. It stays in your browser with no server upload. You can also use a microphone or MP3/AAC stream and save measurements as CSV or PNG.",
            )}
          </p>
        </div>
        <Screenshot name="layers" alt={t("Layer-Mixer und A/B-Marker", "Layer mixer and A/B markers")} />
      </article>
    </section>
  );
}

function Workflow() {
  const { t } = usePreferences();
  return (
    <>
      <article id="learn" className="reverse">
        <div>
          <div className="tag">01 / {t("Lernen", "Learn")}</div>
          <h2>{t("Was bewirkt eine Verzögerung?", "What does a delay do?")}</h2>
          <p>
            {t(
              "Starte im Digital Playground mit einem gleitenden Mittelwert. Ändere einen Faktor oder füge eine Rückkopplung ein. Beobachte, wie sich Übertragungsfunktion, Pole und Nullstellen verändern.",
              "Start with a moving average in Digital Playground. Change a gain or add feedback and watch the transfer function, poles and zeros update together.",
            )}
          </p>
          <ul>
            <li>{t("Signalflussgraphen aufbauen", "Build signal-flow graphs")}</li>
            <li>{t("H(z) und Impulsantwort untersuchen", "Read H(z) and the impulse response")}</li>
            <li>{t("Ergebnis im Simulator anhören", "Listen to the result in the simulator")}</li>
          </ul>
        </div>
        <Screenshot name="play" alt="Digital Playground" />
      </article>
      <article id="wdf">
        <div>
          <div className="tag">02 / {t("Simulieren", "Simulate")}</div>
          <h2>{t("Analoge Filter digital simulieren.", "Simulate analog filters digitally.")}</h2>
          <p>
            {t(
              "Untersuche deine analoge Schaltung als Wellendigitalfilter (WDF). Verfolge die Wellen durch die Adaptoren und vergleiche den digitalen Frequenzgang mit dem analogen Vorbild.",
              "Study your analog circuit as a wave digital filter (WDF). Trace waves through the adaptors and compare the digital frequency response with the original analog design.",
            )}
          </p>
          <p>
            {t(
              "Ändere einen Bauteilwert und höre im Simulator, wie sich der Klang verändert.",
              "Change a component value and listen to the difference in the simulator.",
            )}
          </p>
        </div>
        <Screenshot
          name="wdf"
          alt={t(
            "WDF-Adaptoren eines Butterworth-Tiefpasses",
            "Wave digital adaptors for a Butterworth low-pass filter",
          )}
        />
      </article>
      <article id="develop" className="reverse">
        <div>
          <div className="tag">03 / {t("Entwickeln", "Develop")}</div>
          <h2>{t("Von der Vorgabe zu den Koeffizienten.", "From specs to coefficients.")}</h2>
          <p>
            {t(
              "Lege Durchlass- und Sperrbereich fest. Prüfe mit der Toleranzmaske, ob dein digitaler Filter die Vorgaben erfüllt.",
              "Set passband and stopband limits. Check your digital filter against its tolerance mask to see where it meets the specification.",
            )}
          </p>
          <ul>
            <li>{t("IIR- und FIR-Filter entwerfen", "Design IIR and FIR filters")}</li>
            <li>{t("Betrag und Phase vergleichen", "Compare magnitude and phase")}</li>
            <li>{t("Filter in einer Filterbank kombinieren", "Combine filters in a filter bank")}</li>
          </ul>
        </div>
        <Screenshot
          name="fir"
          alt={t(
            "FIR-Tiefpass mit Signalfluss und Frequenzgang",
            "FIR low-pass filter with signal flow and frequency response",
          )}
        />
      </article>
    </>
  );
}

function Reports() {
  const { t, language } = usePreferences();
  const file = "./examples/reports/Butterworth-5kHz-" + language;
  return (
    <article id="export">
      <div>
        <div className="tag">
          <FileText />
          PDF &amp; LaTeX
        </div>
        <h2>{t("Am Entwurf weiterarbeiten.", "Take the design with you.")}</h2>
        <p>
          {t(
            "Exportiere deinen Entwurf als Vektor-PDF oder als LaTeX-Datei mit bearbeitbaren TikZ-Grafiken. Untersuche Signalfluss, Formeln und Koeffizienten am Beispiel des 5-kHz-Tiefpasses aus dem Spektrogramm.",
            "Export your design as a vector PDF or a LaTeX file with editable TikZ diagrams. Study the signal flow, equations and coefficients of the 5 kHz low-pass filter from the spectrogram.",
          )}
        </p>
        <div className="downloads">
          <a download href={file + ".pdf"}>
            <Download />
            {t("PDF-Beispiel", "Sample PDF")}
          </a>
          <a download href={file + ".tex"}>
            <Download />
            {t("LaTeX-Quelle", "LaTeX source")}
          </a>
        </div>
      </div>
      <Screenshot
        name="report"
        alt={t("PDF-Auszug mit der ersten Biquad-Stufe", "First biquad stage from the PDF report")}
      />
    </article>
  );
}

export function LandingPage() {
  const { t, language } = usePreferences();
  const site = "https://drlechk.github.io/filterstudio/";
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <>
      {typeof location !== "undefined" && location.href.startsWith(site) && (
        <>
          <link rel="canonical" href={language === "de" ? site + "?lang=de" : site} />
          <link rel="alternate" hrefLang="en" href={site} />
          <link rel="alternate" hrefLang="de" href={site + "?lang=de"} />
          <link rel="alternate" hrefLang="x-default" href={site} />
        </>
      )}
      <Header />
      <main>
        <Intro />
        <div className="wrap details">
          <Measurements />
          <Workflow />
          <Reports />
        </div>
        <aside className="wrap support" aria-labelledby="support-title">
          <div>
            <h2 id="support-title">{t("Dir gefällt Filterstudio?", "Enjoying Filterstudio?")}</h2>
            <p>
              {t(
                "Mit einem Kaffee hilfst du mir, Filterstudio weiterzuentwickeln. Vielen Dank!",
                "Your support helps me keep improving Filterstudio. Thank you!",
              )}
            </p>
          </div>
          <a href="https://buymeacoffee.com/drlechk" target="_blank" rel="noopener noreferrer">
            <Coffee aria-hidden="true" />
            {t("Spendier mir einen Kaffee", "Buy me a coffee")}
            <ArrowUpRight aria-hidden="true" />
          </a>
        </aside>
      </main>
      <footer className="wrap">
        <Logo />
        <StudioLink />
        <div>
          <StudioLink destination="manual">{t("Handbuch", "Manual")}</StudioLink>
          <a href="https://github.com/drlechk/filterstudio">
            GitHub <ArrowUpRight />
          </a>
          <StudioLink destination="studio#acknowledgements">Credits</StudioLink>
        </div>
      </footer>
    </>
  );
}
