import { afterEach, expect, it, vi } from 'vitest';
import { canPlayStation, catalogStations, relatedGenre, searchStations, stations } from './radio';

const station = { name: '  Test  FM ', url: 'https://radio.example.org/live', codec: 'MP3', bitrate: 128,
  countrycode: 'DE', tags: 'ambient,downtempo', lastcheckok: 1, hls: 0 };
afterEach(() => vi.unstubAllGlobals());

it('selects direct HTTPS audio, normalizes labels and deduplicates resolved URLs', () => {
  const resolved = 'https://radio.example.org/stream';
  const results = catalogStations([
    null, { ...station, hls: 1 }, { ...station, codec: 'UNKNOWN' }, { ...station, lastcheckok: 0 },
    ...['', 'not a URL', 'http://example.org/live', 'https://example.org/live.m3u8?x=1',
      'https://127.0.0.1/live', 'https://ice5.somafm.com/dronezone-128-mp3'].map(url => ({ ...station, url })),
    { ...station, url_resolved: resolved }, { ...station, url: resolved },
    { ...station, codec: 'AAC+', url_resolved: 'http://example.org/unsupported' },
  ]);
  expect(results).toEqual([
    { name: 'Test FM', url: resolved, details: 'DE · MP3 · 128 kb/s · ambient, downtempo' },
    { name: 'Test FM', url: station.url, details: 'DE · AAC+ · 128 kb/s · ambient, downtempo' },
  ]);
  expect(() => catalogStations({})).toThrow();
});

it('offers only additional stream formats that the active playback path can handle', () => {
  const rows = ['MP3', 'AAC+', 'OGG', 'Ogg Vorbis', 'opus', 'FLAC', 'WMA'].map((codec, i) =>
    ({ ...station, url: station.url + i, codec, name: codec }));
  const names = () => catalogStations(rows).map(s => s.name);
  vi.stubGlobal('Audio', class {
    canPlayType(type: string) { return type.includes('vorbis') || type === 'audio/flac' ? 'probably' : ''; }
  });
  expect(names()).toEqual(['MP3', 'AAC+', 'OGG', 'Ogg Vorbis', 'FLAC']);
  vi.stubGlobal('Audio', class { canPlayType() { return 'maybe'; } });
  expect(names()).toEqual(['MP3', 'AAC+', 'OGG', 'Ogg Vorbis', 'opus', 'FLAC']);
});

it('searches by name and lowercase topic, translates common German tags and merges matches', async () => {
  const fetcher = vi.fn(async (_url: string) => Response.json([station]));
  vi.stubGlobal('fetch', fetcher);
  const signal = new AbortController().signal;
  expect(await searchStations('  ', signal)).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
  expect(await searchStations(' Ambient ', signal)).toHaveLength(1);
  expect(await searchStations('Klassik', signal)).toHaveLength(1);
  const queries = fetcher.mock.calls.map(([url]) => new URL(url).searchParams);
  expect(queries.map(q => q.get('name') ?? q.get('tag'))).toEqual(['Ambient', 'ambient', 'Klassik', 'classical']);
  expect(queries.every(q => q.get('hidebroken') === 'true' && q.get('is_https') === 'true')).toBe(true);
});

it('offers genre alternatives for the three unavailable presets', async () => {
  expect(stations.every(s => !s.url.includes('somafm'))).toBe(true);
  expect(['Groove Salad', 'SomaFM - Drone Zone', 'Secret Agent'].map(relatedGenre))
    .toEqual(['Downtempo', 'Ambient', 'Lounge']);
  const fetcher = vi.fn(async (_url: string) => Response.json([]));
  vi.stubGlobal('fetch', fetcher);
  await searchStations('Drone Zone', new AbortController().signal);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(new URL(fetcher.mock.calls[0][0]).searchParams.get('tag')).toBe('ambient');
});

it('retries a mirror, handles partial failure and stops on cancellation', async () => {
  const fetcher = vi.fn(async (url: string) =>
    url.includes('de1.') && url.includes('tag=') ? Response.json([station]) : new Response('', { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  const controller = new AbortController();
  expect(await searchStations('Jazz', controller.signal)).toHaveLength(1);
  expect(fetcher).toHaveBeenCalledTimes(4);
  fetcher.mockRejectedValue(new Error('offline'));
  await expect(searchStations('Jazz', controller.signal)).rejects.toThrow(/unavailable/);
  fetcher.mockClear();
  controller.abort();
  await expect(searchStations('Jazz', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetcher).not.toHaveBeenCalled();
});

it.each(['ready', 'blocked', 'cancelled'])('releases the silent browser probe when %s', async state => {
  class Probe {
    crossOrigin = '';
    oncanplay: (() => void) | null = null;
    onerror: (() => void) | null = null;
    removeAttribute = vi.fn();
    load = vi.fn();
  }
  const audio = new Probe();
  vi.stubGlobal('Audio', class { constructor() { return audio; } });
  vi.stubGlobal('window', globalThis);
  const controller = new AbortController();
  const result = canPlayStation(station.url, controller.signal);
  expect(audio.crossOrigin).toBe('anonymous');
  if (state === 'ready') audio.oncanplay!();
  else if (state === 'blocked') audio.onerror!();
  else controller.abort();
  expect(await result).toBe(state === 'ready');
  expect(audio.load).toHaveBeenCalledOnce();
  expect(audio.removeAttribute).toHaveBeenCalledWith('src');
  expect(audio.oncanplay).toBeNull();
  expect(audio.onerror).toBeNull();
});
