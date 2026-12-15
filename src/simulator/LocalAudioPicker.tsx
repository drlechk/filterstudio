import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FileAudio, X } from 'lucide-react';
import { usePreferences } from '../lib/preferences';
import type { Source } from './audio';
import { audioAccept, prepareLocalAudio } from './local-audio';

export function LocalAudioPicker({ source, set, children }: {
  source: Source;
  set: (patch: Partial<Source>) => void;
  children: ReactNode;
}) {
  const { t } = usePreferences();
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'reading' | 'invalid' | 'multiple'>('idle');
  const pending = useRef<AbortController | null>(null);
  const commit = useRef(set);
  useLayoutEffect(() => { commit.current = set; }, [set]);
  useLayoutEffect(() => {
    setStatus('idle');
    return () => pending.current?.abort();
  }, [source.id, source.kind, source.file]);

  async function choose(files: FileList | null) {
    if (!files?.length) return;
    pending.current?.abort();
    if (files.length > 1) return setStatus('multiple');
    const file = files[0];
    const controller = pending.current = new AbortController();
    setStatus('reading');
    try {
      await prepareLocalAudio(file, controller.signal);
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
  const title = t('Quelle ', 'Source ') + source.id;
  const action = file ? t('Datei ersetzen', 'Replace file') : t('Audiodatei öffnen', 'Open audio file');
  const privacy = t('Nur in diesem Tab. Kein Upload auf einen Server.', 'Only in this tab. No upload to a server.');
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
      <label className="sim-file-button" title={action + ' · ' + privacy}>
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
      {local && <small>{t('Datei hier ablegen oder auswählen.', 'Drop a file here or choose one.')} {privacy}</small>}
      {status === 'reading' && <small role="status">{t('Lese Audiodatei …', 'Reading audio file…')}</small>}
      {status === 'multiple' && <small role="alert">{t('Wähle eine Datei pro Quelle.', 'Choose one file per source.')}</small>}
      {status === 'invalid' && <small role="alert">{t(
        'Die Datei ist beschädigt oder das Format wird nicht unterstützt. Versuche WAV oder MP3.',
        'The file is damaged or its format is unsupported. Try WAV or MP3.',
      )}</small>}
    </div>
  );
}
