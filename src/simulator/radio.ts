export type Station = { name: string; url: string; details?: string };

export const stations: Station[] = [
  { name: 'Jazz24', url: 'https://knkx-live-a.edge.audiocdn.com/6285_128k' },
  { name: 'TripHop Beats · Downtempo', url: 'https://str3.openstream.co/2342' },
  { name: 'Ambient Sleeping Pill', url: 'https://radio.stereoscenic.com/asp-h' },
  { name: 'Hotmix Lounge', url: 'https://streaming.hotmixradio.com/hotmix-lounge-en-mp3' },
  { name: 'Radio Swiss Jazz', url: 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128' },
  { name: 'TSF Jazz', url: 'https://tsfjazz.ice.infomaniak.ch/tsfjazz-high.mp3' },
  { name: 'BR-Klassik', url: 'https://dispatcher.rndfnk.com/br/brklassik/live/mp3/mid' },
];

// These former presets reject playback in third-party web apps. Offer related
// genres explicitly, without presenting a substitute as the original station.
export function relatedGenre(query: string) {
  switch (query.toLowerCase().replace(/\s+/g, '').replace(/^somafm-?/, '')) {
    case 'groovesalad': return 'Downtempo';
    case 'dronezone': return 'Ambient';
    case 'secretagent': return 'Lounge';
  }
}

function streamUrl(raw: unknown) {
  if (typeof raw !== 'string' || !URL.canParse(raw)) return;
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password) return;
  const host = url.hostname.replace(/\.$/, '');
  if (!host.includes('.') || /^\d+(\.\d+){3}$/.test(host) ||
      /(^|\.)(localhost|local|internal|somafm\.com)$/.test(host) || /\.(m3u8?|pls|asx)$/i.test(url.pathname)) return;
  return url.href;
}

export function radioFormats() {
  const formats = new Set(['MP3', 'AAC', 'AAC+']);
  // The station probe uses the browser media element on every platform.
  if (typeof Audio === 'undefined') return formats;
  const audio = new Audio();
  if (audio.canPlayType('audio/ogg; codecs="vorbis"')) formats.add('VORBIS');
  if (audio.canPlayType('audio/ogg; codecs="opus"')) formats.add('OPUS');
  if (formats.has('VORBIS') || formats.has('OPUS')) formats.add('OGG');
  if (audio.canPlayType('audio/flac')) formats.add('FLAC');
  return formats;
}

export function catalogStations(rows: unknown): Station[] {
  if (!Array.isArray(rows)) throw Error('Invalid station catalog');
  const formats = radioFormats();
  const results = new Map<string, Station>();
  for (const row of rows) {
    if (!row || typeof row.name !== 'string' || row.lastcheckok === 0 || row.hls || typeof row.codec !== 'string') continue;
    const codec = row.codec.trim().toUpperCase().replace(/^OGG[ /-]+(VORBIS|OPUS)$/, '$1');
    if (!formats.has(codec)) continue;
    const url = streamUrl(row.url_resolved) ?? streamUrl(row.url);
    const name = row.name.trim().replace(/\s+/g, ' ');
    if (!url || !name || results.has(url) || /\bsoma\s*fm\b/i.test(name)) continue;
    const details = [
      typeof row.countrycode === 'string' && row.countrycode,
      codec, Number(row.bitrate) > 0 && row.bitrate + ' kb/s',
      typeof row.tags === 'string' && row.tags.split(',').slice(0, 2).join(', '),
    ].filter(Boolean).join(' · ');
    results.set(url, { name, url, details });
  }
  return [...results.values()];
}

async function lookup(field: 'name' | 'tag', term: string, signal: AbortSignal) {
  const params = new URLSearchParams({
    [field]: term, hidebroken: 'true', is_https: 'true', order: 'votes', reverse: 'true', limit: '60',
  });
  // Use the pooled host first, then a directory mirror on transport failure.
  for (const host of ['all', 'de1']) {
    signal.throwIfAborted();
    try {
      const response = await fetch(`https://${host}.api.radio-browser.info/json/stations/search?${params}`, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (!response.ok) throw Error('Station catalog unavailable');
      return catalogStations(await response.json());
    } catch (error) {
      if (host === 'de1' || signal.aborted) throw error;
    }
  }
  return [];
}

const tags = new Map([['klassik', 'classical'], ['nachrichten', 'news'], ['entspannung', 'relax'],
  ['elektronik', 'electronic'], ['kultur', 'culture'], ['hörspiel', 'radio drama']]);

export async function searchStations(query: string, signal: AbortSignal) {
  const term = query.trim();
  if (!term) return [];
  const related = relatedGenre(term);
  // The catalog stores tags in lowercase and matches them case-sensitively.
  const topic = related?.toLowerCase() ?? tags.get(term.toLowerCase()) ?? term.toLowerCase();
  const [names, genres] = await Promise.allSettled([
    related ? Promise.resolve([]) : lookup('name', term, signal),
    lookup('tag', topic, signal),
  ]);
  signal.throwIfAborted();
  const byName = names.status === 'fulfilled' ? names.value : [];
  const byGenre = genres.status === 'fulfilled' ? genres.value : [];
  if (!byName.length && !byGenre.length && (names.status === 'rejected' || genres.status === 'rejected'))
    throw Error('Station catalog unavailable');
  const unique = new Map<string, Station>();
  for (const station of [...byName.slice(0, 5), ...byGenre, ...byName.slice(5)]) {
    if (!unique.has(station.url)) unique.set(station.url, station);
  }
  return [...unique.values()].slice(0, 40);
}

// Test only the chosen station with the same decoder and CORS mode as playback.
// No audio is played and a rejected candidate never replaces a running source.
export function canPlayStation(url: string, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise(resolve => {
    const audio = new Audio();
    const timeout = window.setTimeout(cancel, 8000);
    function cancel() { finish(false); }
    function finish(ok: boolean) {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      audio.oncanplay = audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      resolve(ok);
    }
    signal.addEventListener('abort', cancel, { once: true });
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.onerror = cancel;
    audio.oncanplay = () => finish(true);
    audio.src = url;
  });
}
