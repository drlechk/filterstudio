import { useLayoutEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Source } from './audio';
import { canPlayStation, radioFormats, relatedGenre, searchStations, stations, type Station } from './radio';

export function RadioPicker({ source, title, set }: {
  source: Source;
  title: string;
  set: (patch: Partial<Source>) => void;
}) {
  const { t } = usePreferences();
  const [formats] = useState(radioFormats);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Station[]>();
  const [status, setStatus] = useState<'idle' | 'searching' | 'offline' | 'checking' | 'unavailable'>('idle');
  const pending = useRef<AbortController | null>(null);
  const commit = useRef(set);
  // A probe can finish after changes to levels, other layers or playback.
  useLayoutEffect(() => { commit.current = set; }, [set]);
  useLayoutEffect(() => {
    setQuery('');
    setResults(undefined);
  }, [source.id]);
  useLayoutEffect(() => {
    setStatus('idle');
    return () => pending.current?.abort();
  }, [source.id, source.url]);

  function clear() {
    pending.current?.abort();
    setStatus('idle');
    setResults(undefined);
  }
  async function search(term: string) {
    clear();
    setQuery(term);
    if (!term.trim()) return;
    const controller = pending.current = new AbortController();
    setStatus('searching');
    try {
      const matches = await searchStations(term, controller.signal);
      if (controller.signal.aborted) return;
      setResults(matches);
      setStatus('idle');
    } catch {
      if (!controller.signal.aborted) setStatus('offline');
    }
  }
  async function choose(station: Station) {
    pending.current?.abort();
    const controller = pending.current = new AbortController();
    setStatus('checking');
    const ok = await canPlayStation(station.url, controller.signal);
    if (controller.signal.aborted) return;
    if (!ok) return setStatus('unavailable');
    setStatus('idle');
    commit.current({ url: station.url, stationName: station.name });
  }

  const preset = stations.find(item => item.url === source.url);
  const genre = relatedGenre(query);
  const label = t('Sender oder Thema', 'Station or topic');
  const submit = t('Radio Browser durchsuchen', 'Search Radio Browser');
  return (
    <div className="radio-picker">
      <select aria-label={title + ' · ' + t('Sender', 'Station')}
        value={preset || source.stationName ? source.url : ''}
        onChange={e => {
          clear();
          set({ url: e.target.value, stationName: undefined });
        }}>
        {!preset && source.stationName && <option value={source.url}>{source.stationName}</option>}
        {stations.map(({ name, url }) => <option key={url} value={url}>{name}</option>)}
        <option value="">{t('Eigene URL', 'Custom URL')}</option>
      </select>
      <form className="radio-search" role="search" aria-label={title + ' · Radio Browser'}
        onSubmit={e => { e.preventDefault(); void search(query); }}>
        <input type="search" maxLength={100} aria-label={title + ' · ' + label} placeholder={label}
          value={query} onChange={e => { clear(); setQuery(e.target.value); }} />
        <button type="submit" className="icon-button" disabled={!query.trim()} title={submit} aria-label={submit}>
          <Search size={16} />
        </button>
      </form>
      <div className="radio-topics">
        {['Downtempo', 'Ambient', 'Lounge'].map(topic =>
          <button type="button" key={topic} onClick={() => void search(topic)}>{topic}</button>)}
      </div>
      <div className="sim-row radio-credit">
        <a href="https://www.radio-browser.info/" target="_blank" rel="noreferrer">Radio Browser ↗</a>
        {results || status !== 'idle' ? <button type="button" onClick={clear}>
          {t('Schließen', 'Close')} <X size={12} />
        </button> : <span>{[...formats].filter(codec => codec !== 'AAC+' && codec !== 'VORBIS').join(' / ')}</span>}
      </div>
      <div role="status" className="radio-feedback">
        {status === 'searching' && t('Suche läuft …', 'Searching …')}
        {status === 'offline' && t('Katalog nicht erreichbar. Erneut suchen oder einen voreingestellten Sender wählen.',
          'Catalog unavailable. Retry or select a preset.')}
        {genre && results && <p>{t(`SomaFM sperrt die Einbindung. Alternativen für ${genre}.`,
          `SomaFM blocks embedded playback. Alternatives for ${genre}.`)}</p>}
        {results?.length === 0 && t('Keine passenden HTTPS-Streams gefunden.', 'No matching HTTPS streams found.')}
        {status === 'checking' && t('Prüfe Wiedergabe …', 'Checking playback …')}
        {status === 'unavailable' && t('Stream nicht abspielbar. Die bisherige Quelle bleibt ausgewählt.',
          'Cannot play this stream. The previous source stays selected.')}
      </div>
      {!!results?.length && <div className="radio-results" role="group" aria-label={t('Suchergebnisse', 'Search results')}>
        {results.map(station => <button key={station.url} type="button" title={station.name + ' · ' + new URL(station.url).hostname}
          aria-pressed={station.url === source.url} onClick={() => void choose(station)}>
          <strong>{station.name}</strong>
          <small>{station.details}</small>
        </button>)}
      </div>}
      <input type="url" aria-label={title + ' · URL'} key={source.url} defaultValue={source.url} placeholder="https://…"
        onBlur={e => {
          const url = e.target.value.trim();
          if (url !== source.url) {
            clear();
            set({ url, stationName: undefined });
          }
        }}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') e.currentTarget.value = source.url;
        }} />
      <small>{t('Direkter Audiostream mit CORS-Freigabe. Ein Klick auf einen Treffer prüft die Verbindung zum Sender.',
        'Direct audio with CORS permission. Selecting a result checks the connection to the station.')}</small>
    </div>
  );
}
