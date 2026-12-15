import { useEffect, useReducer, useState } from 'react';
import { FileAudio } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Source } from './audio';
import { filePlayback } from './local-audio';

export function playbackTime(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(Math.floor(seconds) % 60);
}

export function FileSeek({ sources, running = false }: { sources: Source[]; running?: boolean }) {
  const { t } = usePreferences();
  const [selected, setSelected] = useState<number>();
  const files = sources.filter((s): s is Source & { file: File } => s.kind === 'file' && !!s.file);
  const source = files.find(s => s.id === selected) ?? files.find(s => s.enabled) ?? files[0];
  const [, refresh] = useReducer(value => value + 1, 0);
  const live = running && source?.enabled;
  useEffect(() => {
    if (!live) return;
    // Sample the real playback clock so stalls, seeks and loops cannot cause drift.
    const timer = window.setInterval(refresh, 125);
    return () => window.clearInterval(timer);
  }, [live]);
  if (!source) return null;
  const { file, id } = source;
  const playback = filePlayback(file);
  const { duration, position } = playback;
  const remaining = Math.ceil(Math.max(0, duration - position));
  const label = t('Wiedergabeposition', 'Playback position') + ' · S' + id + ' · ' + file.name;
  const countdown = t('Restzeit', 'Time remaining');
  return (
    <div className="file-seek">
      <FileAudio size={15} aria-hidden="true" />
      {files.length > 1 ? (
        <select aria-label={t('Audiodatei auswählen', 'Select audio file')} title={file.name}
          value={id} onChange={event => setSelected(+event.target.value)}>
          {files.map(s => (
            <option key={s.id} value={s.id}>
              S{s.id} · {s.file.name}{!s.enabled && t(' (aus)', ' (off)')}
            </option>
          ))}
        </select>
      ) : <span className="file-seek-name" title={file.name}>{file.name}</span>}
      <input type="range" min={0} max={duration} step="any" disabled={!duration}
        aria-label={label} aria-valuetext={playbackTime(position) + ' / ' + playbackTime(duration)}
        value={position} onChange={event => {
          playback.seek(event.currentTarget.valueAsNumber);
          refresh();
        }} />
      <span className="file-remaining" title={countdown} aria-label={countdown}>
        {duration ? '−' + playbackTime(remaining) : '−−:−−'}
      </span>
    </div>
  );
}
