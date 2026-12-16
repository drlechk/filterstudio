import { useState } from 'react';
import { usePreferences } from '../lib/preferences';
import { rawFrames, sampleBytes, type RawSettings, type SampleFormat } from './raw-audio';

const labels: Record<SampleFormat, string> = {
  s8: 'PCM 8 · Int', u8: 'PCM 8 · UInt', s16: 'PCM 16 · Int', u16: 'PCM 16 · UInt',
  s24: 'PCM 24 · Int', u24: 'PCM 24 · UInt', s32: 'PCM 32 · Int', u32: 'PCM 32 · UInt',
  f32: 'Float 32', f64: 'Float 64', alaw: 'G.711 A-law', mulaw: 'G.711 µ-law',
};

export function RawAudioImport({ file, initial, reading, apply, cancel }: {
  file: File; initial: RawSettings; reading: boolean; apply: (settings: RawSettings) => void; cancel: () => void;
}) {
  const { t, number } = usePreferences();
  const [values, setValues] = useState(initial);
  const patch = (change: Partial<RawSettings>) => setValues({ ...values, ...change });
  const frames = rawFrames(file.size, values);
  return <form className="raw-import" onSubmit={event => {
    event.preventDefault();
    if (frames && !reading) apply(values);
  }}>
    <strong>{t('Rohdaten importieren', 'Import raw audio')} · {file.name}</strong>
    <label>{t('Abtastrate (Hz)', 'Sample rate (Hz)')}
      <input type="number" min={8000} max={192000} required value={values.sampleRate || ''}
        onChange={e => patch({ sampleRate: +e.target.value })} />
    </label>
    <label>{t('Kanäle', 'Channels')}
      <select value={values.channels} onChange={e => patch({ channels: +e.target.value })}>
        <option value="1">Mono</option><option value="2">Stereo</option>
      </select>
    </label>
    <label>{t('Zahlenformat', 'Sample format')}
      <select value={values.format} onChange={e => patch({ format: e.target.value as SampleFormat })}>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <label>{t('Byte-Reihenfolge', 'Byte order')}
      <select disabled={sampleBytes[values.format] === 1} value={values.littleEndian ? 'le' : 'be'}
        onChange={e => patch({ littleEndian: e.target.value === 'le' })}>
        <option value="le">Little Endian</option><option value="be">Big Endian</option>
      </select>
    </label>
    <label>{t('Kanalfolge', 'Channel order')}
      <select disabled={values.channels === 1} value={values.planar ? 'planar' : 'interleaved'}
        onChange={e => patch({ planar: e.target.value === 'planar' })}>
        <option value="interleaved">LRLR…</option><option value="planar">LL…RR…</option>
      </select>
    </label>
    <label>{t('Offset (Bytes)', 'Offset (bytes)')}
      <input type="number" min={0} required max={file.size - 1} value={values.offset}
        onChange={e => patch({ offset: +e.target.value })} />
    </label>
    <small role="status">{frames
      ? t('Dauer', 'Duration') + ' · ' + number(frames / values.sampleRate, 5) + ' s'
      : t('Prüfe Abtastrate (8–192 kHz), Offset und vollständige Abtastwerte pro Kanal.',
        'Check the sample rate (8–192 kHz), offset and whole samples per channel.')}</small>
    <button className="button secondary" type="button" onClick={cancel}>{t('Abbrechen', 'Cancel')}</button>
    <button className="button" disabled={!frames || reading}>{t('Importieren', 'Import')}</button>
  </form>;
}
