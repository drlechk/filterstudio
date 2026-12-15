import { flushSync } from 'react-dom';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Activity } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import { formatEngineering } from '../lib/network';
import { Analyzer } from './Analyzer';
import { findAnalyzer } from './feed';
import './Simulator.css';

const unavailable = () => null;
const noop = () => () => {};

export default function DetachedAnalyzer({ id }: { id: string }) {
  const { t } = usePreferences();
  const [entry, setEntry] = useState(() => findAnalyzer(id));
  const feed = entry?.feed;
  const snapshot = useSyncExternalStore(feed?.subscribe ?? noop, feed?.getSnapshot ?? unavailable);
  useEffect(() => {
    const check = () => setEntry(findAnalyzer(id));
    const poll = window.setInterval(check, 1000);
    const hide = () => flushSync(() => setEntry(undefined));
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', check);
    return () => {
      clearInterval(poll);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', check);
    };
  }, [id]);
  if (!snapshot || !entry)
    return (
      <main className="detached-unavailable">
        <h1>{t('Simulator nicht verbunden', 'Simulator disconnected')}</h1>
        <a className="button secondary" href="?studio">
          {t('Studio öffnen', 'Open studio')}
        </a>
      </main>
    );
  return (
    <div className="detached-canvas-shell sim sim-detached">
      <header className="detached-canvas-header">
        <div className="detached-canvas-title">
          <Activity size={20} />
          <div>
            <strong>{snapshot.name}</strong>
            <span>
              {formatEngineering(snapshot.rate, 'Hz', 6)} ·{' '}
              {snapshot.running ? 'Live' : snapshot.preview ? t('Vorschau', 'Preview') : t('Gestoppt', 'Stopped')}
            </span>
          </div>
        </div>
        <button className="button secondary" onClick={() => window.opener?.focus()}>
          Simulator
        </button>
      </header>
      <main>
        <Analyzer {...snapshot} feed={entry.feed} initial={entry.initial} />
      </main>
    </div>
  );
}
