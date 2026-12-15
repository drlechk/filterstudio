import { expect, it } from 'vitest';
import { mediaInfo, icyTitle } from './media-info';
import { markerName, addMarker, moveNearest, zoomMarkers } from './markers';
import { AnalyzerFeed } from './feed';
import { frame } from './audio';

it('detects the source clock from a WAV fmt chunk after a padded metadata chunk', () => {
  const wav = new Uint8Array(54);
  const view = new DataView(wav.buffer);
  const ascii = (s: string) => new TextEncoder().encode(s);
  wav.set(ascii('RIFF'));
  view.setUint32(4, wav.length - 8, true);
  wav.set(ascii('WAVEJUNK'), 8);
  view.setUint32(16, 1, true);
  wav.set(ascii('fmt '), 22);
  view.setUint32(26, 16, true);
  view.setUint32(34, 32000, true);
  wav.set(ascii('data'), 46);
  expect(mediaInfo(wav)).toEqual({ codec: 'WAV', rate: 32000 });
});

it('reads tag versions 2.3/2.4, Unicode fields, legacy fallbacks and MPEG sample rates', () => {
  const bytes = (s: string) => Array.from(new TextEncoder().encode(s));
  const title = [3, ...bytes('Grüße')],
    artist = [1, 255, 254, 214, 0];
  const fields = [
    ...bytes('TIT2'),
    0,
    0,
    0,
    title.length,
    0,
    0,
    ...title,
    ...bytes('TPE1'),
    0,
    0,
    0,
    artist.length,
    0,
    0,
    ...artist,
  ];
  for (const v of [3, 4]) {
    const header = new Uint8Array([...bytes('ID3'), v, 0, 0, 0, 0, 0, fields.length, ...fields, 255, 251, 144, 0]);
    const tail = new Uint8Array(128);
    tail.set(bytes('TAGold'));
    tail.set(bytes('Album'), 63);
    expect(mediaInfo(header, tail)).toMatchObject({
      title: 'Grüße',
      artist: 'Ö',
      album: 'Album',
      rate: 44100,
      codec: 'MP3',
    });
  }
  expect(mediaInfo(new Uint8Array([255, 241, 76, 0]))).toEqual({ codec: 'AAC', rate: 48000 });
  expect(mediaInfo(new Uint8Array([255, 243, 148, 0]))).toEqual({ codec: 'MP3', rate: 24000 });
});
it('extracts an ICY stream title', () => {
  expect(icyTitle(new TextEncoder().encode("StreamTitle='Björk – Jóga';StreamUrl='';"))).toBe('Björk – Jóga');
});
it('moves the nearest point, preserves other cursors and supports reversed zoom', () => {
  const markers = addMarker([0.25, 0.75]);
  expect(markers).toEqual([0.25, 0.75, 0.5]);
  expect(moveNearest(markers, 0.55)).toEqual([0.25, 0.75, 0.55]);
  expect(zoomMarkers(markers, 0.75, 0.25)).toEqual([0, 1, 0.5]);
  expect(markerName(26)).toBe('AA');
});
it('streams one read-only frame to independent analyzer subscriptions', () => {
  const feed = new AnalyzerFeed(),
    block = frame(16);
  let a = 0,
    b = 0;
  const stop = feed.listen((f) => {
    expect(f).toBe(block);
    a++;
  });
  feed.listen(() => b++);
  feed.emit(block);
  stop();
  feed.emit(block);
  expect([a, b]).toEqual([1, 2]);
});
