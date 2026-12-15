import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUp, Moon, Printer, Search, Sun } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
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

export default function ManualPage() {
  const { t, language, setLanguage, theme, setTheme } = usePreferences();
  const chapters = useMemo(() => manual(t), [t]);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('start');
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = chapters.filter((c) => {
    const full = [c.title, ...c.entries.flat()].join(' ').toLowerCase();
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
  }, []);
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
          <ol>
            {matches.map((c) => (
              <li key={c.id}>
                <a href={'#' + c.id} aria-current={active === c.id ? 'location' : undefined}>
                  <span>{String(chapters.indexOf(c) + 1).padStart(2, '0')}</span>
                  {c.title}
                </a>
              </li>
            ))}
          </ol>
          {!matches.length && <p role="status">{t('Keine passenden Kapitel', 'No matching chapters')}</p>}
        </nav>
        <main>
          <span className="section-eyebrow">{t('FILTERSTUDIO · GRUNDLAGEN', 'FILTERSTUDIO · FUNDAMENTALS')}</span>
          <h1>{t('Bedienungsanleitung', 'User manual')}</h1>
          <p className="manual-lead">
            {t(
              'Entwirf einen Filter, kombiniere ihn mit weiteren Filtern und höre dir das Ergebnis an. Mit dem ersten Versuch prüfst du in wenigen Schritten, was an der Grenzfrequenz passiert.',
              'Design a filter, combine it with other filters and listen to the result. The first experiment shows what happens at the cutoff frequency.',
            )}
          </p>
          {chapters.map(({ id, title, entries }, index) => (
            <section id={id} key={id} className="manual-section">
              <h2>
                <a href={'#' + id}>
                  <span>{String(index + 1).padStart(2, '0')}</span> {title}
                </a>
              </h2>
              {entries.map(([label, body]) => (
                <div key={label}>
                  <h3>{label}</h3>
                  <p>{body}</p>
                </div>
              ))}
              {id === 'start' && <ListeningExample />}
              <a href="#top" className="manual-top">
                <ArrowUp size={13} />
                {t('Zum Anfang', 'Back to top')}
              </a>
            </section>
          ))}
        </main>
      </div>
    </div>
  );
}
