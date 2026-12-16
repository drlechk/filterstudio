import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FileAudio, X } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Source } from './audio';
import { RawAudioImport } from './RawAudioImport';
import { rawDefaults, type RawSettings } from './raw-audio';
import { audioAccept, prepareLocalAudio, rawSettings } from './local-audio';

export function LocalAudioPicker({ source, set, children, rate = 48000 }: {
  source: Source;
  rate?: number;
  set: (patch: Partial<Source>) => void;
  children: ReactNode;
}) {
  const { t } = usePreferences();
  const [raw, setRaw] = useState<{ file: File; settings: RawSettings }>();
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'reading' | 'invalid' | 'multiple'>('idle');
  const pending = useRef<AbortController | null>(null);
  const commit = useRef(set);
  useLayoutEffect(() => { commit.current = set; }, [set]);
  useLayoutEffect(() => {
    setStatus('idle');
    setRaw(undefined);
    return () => pending.current?.abort();
  }, [source.id, source.kind, source.file]);

  function choose(files: FileList | null, forceRaw = false) {
    if (!files?.length) return;
    pending.current?.abort();
    setRaw(undefined);
    if (files.length > 1) return setStatus('multiple');
    const file = files[0];
    const settings = rawDefaults(file.name, rate) ?? (forceRaw ? rawDefaults('.raw', rate) : undefined);
    if (settings) {
      setStatus('idle');
      setRaw({ file, settings });
    } else void load(file);
  }

  async function load(file: File, settings?: RawSettings) {
    pending.current?.abort();
    const controller = pending.current = new AbortController();
    setStatus('reading');
    try {
      await prepareLocalAudio(file, controller.signal, settings);
      if (!controller.signal.aborted) {
        setStatus('idle');
        commit.current({ kind: 'file', file });
      }
    } catch {
      if (!controller.signal.aborted) setStatus('invalid');
    }
  }

  const local = source.kind === 'file';
  const file = local && source.file;
  const imported = file && rawSettings(file);
  const title = t('Quelle ', 'Source ') + source.id;
  const action = file ? t('Datei ersetzen', 'Replace file') : t('Audiodatei öffnen', 'Open audio file');
  const privacy = t('Nur in diesem Tab. Kein Upload auf einen Server.', 'Only in this tab. No upload to a server.');
  const formats = 'WAV · RAW/PCM · MP3 · FLAC · Ogg · Opus';
  return (
    <div className="sim-file-choice" data-local={local} data-dragging={dragging}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        void choose(event.dataTransfer.files);
      }}>
      {children}
      <label className="sim-file-button" title={action + ' · ' + formats + ' · ' + privacy}>
        <FileAudio size={16} aria-hidden="true" />
        <span>{local ? action : t('Datei', 'File')}</span>
        <input type="file" accept={audioAccept} aria-label={title + ' · ' + action}
          onChange={event => {
            void choose(event.currentTarget.files);
            event.currentTarget.value = '';
          }} />
      </label>
      {file && <div className="sim-file-name">
        <strong title={file.name}>{file.name}</strong>
        <button type="button" className="sim-remove" aria-label={title + ' · ' + t('Datei entfernen', 'Remove file')}
          onClick={() => set({ file: undefined })}><X size={15} /></button>
      </div>}
      <details className="audio-formats">
        <summary>{local ? formats + ' …' : t('Audioformate', 'Audio formats')}</summary>
        <p>WAV/BWF, RF64, RAW/PCM, AU/SND, AIFF/AIFC, CAF, FLAC, Ogg Vorbis, Opus, AMR, GSM, WavPack, TTA, Musepack, QOA, MOD/XM/S3M/IT.</p>
        <p>{t('Je nach Browser auch MP3, AAC, M4A, MP4, WebM und weitere Formate.',
          'Depending on the browser, also MP3, AAC, M4A, MP4, WebM and other formats.')}</p>
        <p>RAW · PCM 8/16/24/32 Bit, Float 32/64 Bit, A-law, µ-law.</p>
        <label className="sim-file-button">{t('Beliebige Datei als RAW öffnen', 'Open any file as RAW')}
          <input type="file" aria-label={title + ' · RAW'} onChange={e => {
            choose(e.currentTarget.files, true);
            e.currentTarget.value = '';
          }} />
        </label>
      </details>
      {imported && !raw && <small>RAW · {imported.format.toUpperCase()} · {imported.sampleRate} Hz · {imported.channels === 1 ? 'Mono' : 'Stereo'}</small>}
      {raw && <RawAudioImport key={raw.file.name + raw.file.lastModified} file={raw.file} initial={raw.settings}
        reading={status === 'reading'} apply={settings => void load(raw.file, settings)}
        cancel={() => { pending.current?.abort(); setRaw(undefined); setStatus('idle'); }} />}
      {local && <small>{t('Datei hier ablegen oder auswählen.', 'Drop a file here or choose one.')} {privacy}</small>}
      {status === 'reading' && <small role="status">{t('Lese Audiodatei …', 'Reading audio file…')}</small>}
      {status === 'multiple' && <small role="alert">{t('Wähle eine Datei pro Quelle.', 'Choose one file per source.')}</small>}
      {status === 'invalid' && <small role="alert">{raw ? t(
        'Rohdaten nicht lesbar. Prüfe Zahlenformat und Byte-Reihenfolge.',
        'Cannot read raw audio. Check sample format and byte order.',
      ) : t(
        'Die Datei ist beschädigt oder das Format wird nicht unterstützt. Versuche WAV oder MP3.',
        'The file is damaged or its format is unsupported. Try WAV or MP3.',
      )}</small>}
    </div>
  );
}
