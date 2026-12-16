import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { PreferencesProvider } from '../lib/preferences';
import { localBuffer, prepareLocalAudio } from './local-audio';
import { LocalAudioPicker } from './LocalAudioPicker';
import { fileInfo, mediaInfo } from './media-info';
import { newSource } from './Sources';
import { signals } from './session';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function wav() {
  const bytes = new Uint8Array(52);
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode('RIFF'));
  view.setUint32(4, 44, true);
  bytes.set(new TextEncoder().encode('WAVEfmt '), 8);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, 44100, true);
  view.setUint32(28, 176400, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  bytes.set(new TextEncoder().encode('data'), 36);
  view.setUint32(40, 8, true);
  view.setInt16(44, 16384, true);
  view.setInt16(46, -8192, true);
  return new File([bytes], 'recording.wav');
}

it.each(['en', 'de'])('offers a local file on every source and explains privacy in %s', language => {
  vi.stubGlobal('location', new URL('https://example.test/?lang=' + language));
  const source = newSource(48000);
  const picker = () => renderToStaticMarkup(
    <PreferencesProvider>
      <LocalAudioPicker source={source} set={() => {}}><select /></LocalAudioPicker>
    </PreferencesProvider>,
  );
  expect(picker()).toContain('type="file"');
  expect(picker()).toContain('.flac');
  expect(picker()).toContain('.pcm');
  expect(picker()).toContain('.s24be');
  source.kind = 'file';
  source.file = wav();
  const html = picker();
  expect(html).toContain(source.file.name);
  expect(html).toContain('WAV · RAW/PCM');
  expect(html).toContain('Ogg Vorbis');
  expect(html).toContain(language === 'de' ? 'Kein Upload' : 'No upload');
  expect(html).toContain(language === 'de' ? 'Datei entfernen' : 'Remove file');
  expect(signals([source])[0]).not.toHaveProperty('file');
});

function mediaProbe() {
  const audio = { onerror: () => {}, oncanplay: () => {}, removeAttribute: vi.fn(), load: vi.fn(), src: '' };
  vi.stubGlobal('Audio', class { constructor() { return audio; } });
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  return { audio, revoke, fetcher };
}

it('uses a temporary blob URL for native audio and releases it after probing', async () => {
  const { audio, revoke, fetcher } = mediaProbe();
  const file = wav();
  const read = vi.spyOn(file, 'arrayBuffer');
  const result = prepareLocalAudio(file, new AbortController().signal);
  expect(audio.src).toMatch(/^blob:/);
  audio.oncanplay();
  await result;
  expect(read).not.toHaveBeenCalled();
  expect(revoke).toHaveBeenCalledWith(audio.src);
  expect(localBuffer(file)).toBeUndefined();
  expect(fetcher).not.toHaveBeenCalled();
});

it('cancels a pending selection without reading its contents or holding its URL', async () => {
  const { audio, revoke, fetcher } = mediaProbe();
  const controller = new AbortController();
  const file = wav();
  const read = vi.spyOn(file, 'arrayBuffer');
  const result = prepareLocalAudio(file, controller.signal);
  controller.abort();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(revoke).toHaveBeenCalledWith(audio.src);
  expect(read).not.toHaveBeenCalled();
  expect(fetcher).not.toHaveBeenCalled();
});

it('decodes an unsupported native WAV locally and reuses the PCM for this File only', async () => {
  const { audio, fetcher } = mediaProbe();
  vi.stubGlobal('AudioBuffer', class {
    sampleRate: number;
    channels: Float32Array[];
    constructor({ sampleRate, numberOfChannels, length }: AudioBufferOptions) {
      this.sampleRate = sampleRate;
      this.channels = Array.from({ length: numberOfChannels! }, () => new Float32Array(length));
    }
    getChannelData(i: number) { return this.channels[i]; }
  });
  const file = wav();
  const signal = new AbortController().signal;
  const result = prepareLocalAudio(file, signal);
  audio.onerror();
  await result;
  const pcm = localBuffer(file)!;
  expect(pcm.getChannelData(0)[0]).toBeCloseTo(0.5);
  expect(pcm.getChannelData(1)[0]).toBeCloseTo(-0.25);
  expect(await fileInfo(file)).toMatchObject({ rate: 44100 });
  await prepareLocalAudio(file, signal);
  expect(localBuffer(file)).toBe(pcm);
  expect(localBuffer(wav())).toBeUndefined();
  expect(fetcher).not.toHaveBeenCalled();
});

it('reads FLAC and AIFF source clocks and tolerates incomplete headers', () => {
  const bytes = new Uint8Array(40);
  bytes.set(new TextEncoder().encode('fLaC'));
  new DataView(bytes.buffer).setUint32(18, 96000 << 12);
  expect(mediaInfo(bytes)).toMatchObject({ codec: 'FLAC', rate: 96000 });
  bytes.fill(0);
  bytes.set(new TextEncoder().encode('FORM'));
  bytes.set(new TextEncoder().encode('AIFFCOMM'), 8);
  bytes[19] = 18;
  bytes.set([0x40, 0x0e, 0xac, 0x44], 28);
  expect(mediaInfo(bytes)).toMatchObject({ codec: 'AIFF', rate: 44100 });
  for (const header of ['OggS', 'fLaC', 'FORM', 'caff', 'wvpk', 'TTA1']) {
    expect(mediaInfo(new TextEncoder().encode(header)).rate).toBeUndefined();
  }
});
