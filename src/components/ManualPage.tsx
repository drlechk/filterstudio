import { Fragment, useRef, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUp, ArrowUpRight, Download, Maximize2, X, Moon, Printer, Search, Sun } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { guides, type Experiment, type Illustration } from './manual-guides';
import { manual } from './manual';
import './ManualPage.css';

const loss = (frequency: number) => 10 * Math.log10(1 + (frequency / 1000) ** 10);
const x = (f: number) => 48 + 304 * Math.log10(f / 100);
const y = (f: number) => 20 + 1.3 * loss(f);
const response = Array.from({ length: 201 }, (_, i) => {
  const f = 100 * 10 ** (i / 100);
  return x(f) + ',' + y(f);
}).join(' ');

function ListeningExample() {
  const { t, number } = usePreferences();
  const [frequency, setFrequency] = useState(1000);
  return (
    <figure className="manual-demo">
      <figcaption>
        {t('Analoger Butterworth-Tiefpass · 5. Ordnung', 'Analog Butterworth low-pass · Order 5')}
      </figcaption>
      <svg viewBox="0 0 680 185" aria-hidden="true">
        {[0, 20, 40, 60, 80, 100].map((db) => (
          <g key={db}>
            <path d={`M48 ${20 + 1.3 * db}H656`} />
            <text x="40" y={25 + 1.3 * db} textAnchor="end">
              {-db}
            </text>
          </g>
        ))}
        {[100, 200, 500, 1000, 2000, 5000, 10000].map((f) => (
          <g key={f}>
            <path d={`M${x(f)} 20V150`} />
            <text x={x(f)} y="174" textAnchor="middle">
              {f < 1000 ? f : f / 1000 + 'k'}
            </text>
          </g>
        ))}
        <polyline points={response} fill="none" stroke="var(--trace-s21)" strokeWidth="3" />
        <line x1={x(frequency)} y1="12" x2={x(frequency)} y2="150" stroke="var(--trace-s11)" strokeDasharray="4 4" />
        <circle
          cx={x(frequency)}
          cy={y(frequency)}
          r="6"
          fill="var(--trace-s11)"
          stroke="var(--surface)"
          strokeWidth="2"
        />
      </svg>
      <label>
        {t('Testfrequenz', 'Test frequency')}
        <input
          type="range"
          min="0"
          max="200"
          value={Math.round(Math.log10(frequency / 100) * 100)}
          aria-valuetext={frequency + ' Hz'}
          onChange={(e) => setFrequency(Math.round(100 * 10 ** (+e.target.value / 100)))}
        />
        <output>
          {frequency} Hz · {number(-loss(frequency), 4)} dB
        </output>
      </label>
      <p>
        {t(
          'Verschiebe den Regler und lies den Betrag von S₂₁ ab. Das Beispiel ändert dein Projekt nicht.',
          'Move the slider to read the magnitude of S₂₁. This example leaves your project unchanged.',
        )}
      </p>
    </figure>
  );
}

const screens = import.meta.glob<string>(
  [
    './manual-screens/*.webp',
    '../landing/screens/*-{analog,wdf,play,layers,fir,spectro-chart,water-chart,report}.webp',
  ],
  {
    eager: true,
    import: 'default',
    query: '?url',
  },
);
const ratios: Record<string, number> = {
  meters: 14,
  analog: 1.4,
  circuit: 2.68,
  bandpass: 2.68,
  mask: 2.31,
  edit: 2.03,
  response: 2.46,
  wdf: 1.4,
  adaptor: 3.68,
  mapping: 2.29,
  iir: 3.9,
  fir: 1.4,
  average: 1.425,
  play: 1.4,
  bank: 2.17,
  tune: 13.6,
  mix: 1.575,
  layers: 1.13,
  spectrum: 1.61,
  'water-chart': 1.53,
  'spectro-chart': 1.73,
  markers: 1.33,
  export: 0.76,
  report: 1.58,
};

function Screenshot({ figure }: { figure: Illustration }) {
  const { t, language, theme } = usePreferences();
  const [name, caption] = figure;
  const file = language + '-' + (theme === 'dark' && name !== 'report' ? 'dark-' : '') + name + '.webp';
  const src = screens['./manual-screens/' + file] ?? screens['../landing/screens/' + file];
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  return (
    <figure className="manual-shot">
      <button
        className="manual-thumbnail"
        data-shot={name}
        aria-label={t('Vergrößern', 'Enlarge') + ' · ' + caption}
        onClick={() => dialog.current?.showModal()}
      >
        <img src={src} style={{ aspectRatio: String(ratios[name]) }} alt={caption} decoding="async" />
        <Maximize2 size={26} />
      </button>
      <figcaption>{caption}</figcaption>
      <dialog
        ref={dialog}
        aria-label={caption}
        onClose={() => setZoom(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="manual-tools">
          <button onClick={() => setZoom(!zoom)}>
            {zoom ? t('Einpassen', 'Fit') : t('Originalgröße', 'Actual size')}
          </button>
          <button aria-label={t('Schließen', 'Close')} onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <div className={zoom ? 'manual-zoom actual' : 'manual-zoom'} tabIndex={0}>
          <img src={src} alt={caption} />
        </div>
      </dialog>
    </figure>
  );
}

const embedded: Record<string, string> =
  import.meta.env.MODE === 'standalone' ? JSON.parse(document.getElementById('embedded-examples')!.textContent!) : {};

function Samples({ reports = false }: { reports?: boolean }) {
  const { t, language } = usePreferences();
  const report = 'reports/Butterworth-5kHz-' + language;
  const entries = reports
    ? [
        [report + '.pdf', 'PDF'],
        [report + '.tex', 'LaTeX'],
      ]
    : [
        ['butterworth.filterstudio.json', t('Butterworth · Tiefpass', 'Butterworth · low-pass')],
        ['chebyshev.filterstudio.json', t('Chebyshev · Tiefpass', 'Chebyshev · low-pass')],
        ['chebyshev-bandpass.filterstudio.json', t('Chebyshev · Bandpass', 'Chebyshev · band-pass')],
        ['cauer.filterstudio.json', t('Cauer · Tiefpass', 'Cauer · low-pass')],
        ['cauer-bandstop.filterstudio.json', t('Cauer · Bandsperre', 'Cauer · band-stop')],
      ];
  return (
    <div className="manual-downloads">
      <h3>
        {reports
          ? t('Butterworth · 5 kHz · Bericht', 'Butterworth · 5 kHz · report')
          : t('Projektdateien · JSON', 'Project files · JSON')}
      </h3>
      {entries.map(([name, label]) => (
        <a key={name} href={embedded[name] ?? './examples/' + name} download={name.split('/').pop()}>
          <Download size={15} />
          {label}
        </a>
      ))}
    </div>
  );
}

function Practice({ experiment, id }: { experiment: Experiment; id: string }) {
  const { t } = usePreferences();
  return (
    <article className="manual-practice" id={'lab-' + id}>
      <span className="section-eyebrow">{t('VERSUCH', 'TRY IT')}</span>
      <h3>
        <a href={'#lab-' + id}>{experiment.title}</a>
      </h3>
      <ol>
        {experiment.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p>
        <strong>{t('Ergebnis', 'Result')}</strong> {experiment.result}
      </p>
    </article>
  );
}

export default function ManualPage() {
  const { t, language, setLanguage, theme, setTheme } = usePreferences();
  const chapters = useMemo(() => {
    const details = guides(t);
    return manual(t).map((c) => ({ ...c, ...details[c.id] }));
  }, [t]);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('start');
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = chapters.filter((c) => {
    const full = [
      c.title,
      ...c.entries.flat(),
      ...(c.figures ?? []).map((f) => f[1]),
      c.experiment?.title,
      ...(c.experiment?.steps ?? []),
      c.experiment?.result,
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => full.includes(term));
  });
  useEffect(() => {
    document.title = t('Bedienungsanleitung', 'User manual') + ' · Filterstudio';
  }, [t]);
  useEffect(() => {
    const jump = () => document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const frame = requestAnimationFrame(jump);
    const update = () => {
      const visible = Array.from(document.querySelectorAll('.manual-section')).filter(
        (section) => section.getBoundingClientRect().top <= 145,
      );
      setActive(visible.at(-1)?.id ?? 'start');
    };
    window.addEventListener('hashchange', jump);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', jump);
      window.removeEventListener('scroll', update);
    };
  }, [language]);
  useEffect(() => {
    const list = document.querySelector('.manual-index');
    const link = list?.querySelector('[aria-current]');
    if (!list || !link || query.trim()) return;
    const bounds = list.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
  }, [active, query]);
  return (
    <div className="manual" id="top">
      <header className="manual-header">
        <a className="brand" href="?studio" aria-label={t('Studio öffnen', 'Open studio')}>
          <span className="brand-mark">
            <Activity size={23} />
          </span>
          <span>
            filter<span className="brand-light">studio</span>
            <sup>v{import.meta.env.APP_VERSION}</sup>
          </span>
        </a>
        <select
          className="language-select"
          value={language}
          onChange={(e) => setLanguage(e.target.value === 'de' ? 'de' : 'en')}
          aria-label={t('Sprache', 'Language')}
        >
          <option value="de">Deutsch</option>
          <option value="en">English</option>
        </select>
        <button
          className="theme-toggle"
          aria-label={t('Farbschema wechseln', 'Toggle theme')}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button className="button secondary" onClick={() => window.print()} aria-label={t('Drucken', 'Print')}>
          <Printer size={15} />
          <span>{t('Drucken', 'Print')}</span>
        </button>
      </header>
      <div className="manual-body">
        <nav aria-label={t('Inhaltsverzeichnis', 'Contents')}>
          <label>
            <Search size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('Kapitel suchen', 'Search chapters')}
              placeholder={t('Kapitel suchen', 'Search chapters')}
            />
          </label>
          <ol className="manual-index">
            {matches.map((c) => (
              <li key={c.id}>
                <a href={'#' + c.id} aria-current={active === c.id ? 'location' : undefined}>
                  <span>{String(chapters.indexOf(c) + 1).padStart(2, '0')}</span>
                  {c.title}
                </a>
                {c.experiment && query.trim() && (
                  <a className="manual-match" href={'#lab-' + c.id}>
                    {c.experiment.title}
                  </a>
                )}
              </li>
            ))}
          </ol>
          {!matches.length && <p role="status">{t('Keine passenden Kapitel', 'No matching chapters')}</p>}
        </nav>
        <main>
          <span className="section-eyebrow">{t('FILTERSTUDIO · PRAXIS', 'FILTERSTUDIO · FIELD GUIDE')}</span>
          <h1>{t('Bedienungsanleitung', 'User manual')}</h1>
          <p className="manual-lead">
            {t(
              'Entwirf einen Filter, kombiniere ihn mit weiteren Filtern und höre dir das Ergebnis an. Mit dem ersten Versuch prüfst du in wenigen Schritten, was an der Grenzfrequenz passiert.',
              'Design a filter, combine it with other filters and listen to the result. The first experiment shows what happens at the cutoff frequency.',
            )}
          </p>
          <div className="manual-links">
            <a className="button primary" href="?studio" target="_blank" rel="noopener">
              {t('Studio öffnen', 'Open studio')}
              <ArrowUpRight size={15} />
            </a>
            <a href="#examples">{t('Beispielprojekte', 'Example projects')}</a>
            <a href="#lab-playground">{t('Mittelwert bauen', 'Build a moving average')}</a>
            <a href="#lab-sweep">{t('Sweep messen', 'Measure a sweep')}</a>
          </div>
          {chapters.map(({ id, title, entries, figures = [], experiment, related = [] }, index) => (
            <section id={id} key={id} className="manual-section">
              <h2>
                <a href={'#' + id}>
                  <span>{String(index + 1).padStart(2, '0')}</span> {title}
                </a>
              </h2>
              {id === 'examples' && <Samples />}
              {id === 'formats' && <Samples reports />}
              {entries.map(([label, body], i) => (
                <Fragment key={label}>
                  <div className="manual-entry">
                    <h3>{label}</h3>
                    <p>{body}</p>
                  </div>
                  {figures.map(
                    (figure, j) =>
                      i === Math.min(entries.length - 1, id === 'start' ? 1 : j * 2) && (
                        <Screenshot key={figure[0]} figure={figure} />
                      ),
                  )}
                </Fragment>
              ))}
              {id === 'start' && <ListeningExample />}
              {experiment && <Practice id={id} experiment={experiment} />}
              {id === 'projects' && (
                <a
                  className="manual-top"
                  href="https://github.com/drlechk/filterstudio/releases/latest"
                  target="_blank"
                  rel="noopener"
                >
                  {t('Standalone-Datei auf GitHub', 'Standalone download on GitHub')} <ArrowUpRight size={14} />
                </a>
              )}
              {id === 'automation' && (
                <a
                  className="manual-top"
                  href="https://github.com/drlechk/filterstudio/tree/main/docs/api"
                  target="_blank"
                  rel="noopener"
                >
                  REST · Swagger · MCP <ArrowUpRight size={14} />
                </a>
              )}
              <div className="manual-related">
                {related.map((key) => (
                  <a key={key} href={'#' + key}>
                    {chapters.find((c) => c.id === key)?.title}
                  </a>
                ))}
                <a href="#top" className="manual-top">
                  <ArrowUp size={13} />
                  {t('Zum Anfang', 'Back to top')}
                </a>
              </div>
            </section>
          ))}
        </main>
      </div>
    </div>
  );
}
