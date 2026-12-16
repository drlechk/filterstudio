import { localBuffer, rawSettings } from './local-audio';

export type MediaInfo = {
  title?: string;
  artist?: string;
  album?: string;
  station?: string;
  genre?: string;
  rate?: number;
  codec?: string;
};
const text = (b: Uint8Array, enc = 'windows-1252') => new TextDecoder(enc).decode(b).split('\0')[0].trim();
const size = (b: Uint8Array, sync = false) => b.reduce((n, v) => n * (sync ? 128 : 256) + v, 0);
const tagEnd = (b: Uint8Array) => (text(b.subarray(0, 3)) === 'ID3' ? 10 + size(b.subarray(6, 10), true) : 0);

export function mediaInfo(data: Uint8Array, tail?: Uint8Array): MediaInfo {
  const info: MediaInfo = {};
  const end = tagEnd(data),
    version = data[3],
    short = version === 2;
  const fields: Record<string, 'title' | 'artist' | 'album'> = {
    TIT2: 'title',
    TPE1: 'artist',
    TALB: 'album',
    TT2: 'title',
    TP1: 'artist',
    TAL: 'album',
  };
  let i = 10;
  if (!short && data[5] & 64) i += size(data.subarray(i, i + 4), version === 4) + (version === 3 ? 4 : 0);
  while (i + (short ? 6 : 10) <= Math.min(end, data.length)) {
    const key = fields[text(data.subarray(i, i + (short ? 3 : 4)))];
    const len = size(data.subarray(i + (short ? 3 : 4), i + (short ? 6 : 8)), version === 4);
    i += short ? 6 : 10;
    if (!len || i + len > Math.min(end, data.length)) break;
    if (key) {
      const bytes = data.subarray(i + 1, i + len);
      const encoding = ['windows-1252', bytes[0] === 254 ? 'utf-16be' : 'utf-16le', 'utf-16be', 'utf-8'][data[i]];
      if (encoding) info[key] = text(bytes, encoding);
    }
    i += len;
  }
  if (tail && text(tail.subarray(0, 3)) === 'TAG') {
    info.title ||= text(tail.subarray(3, 33));
    info.artist ||= text(tail.subarray(33, 63));
    info.album ||= text(tail.subarray(63, 93));
  }
  if (text(data.subarray(0, 4)) === 'RIFF' && text(data.subarray(8, 12)) === 'WAVE') {
    const view = new DataView(data.buffer, data.byteOffset, data.length);
    for (let j = 12; j + 16 <= data.length; ) {
      // The trailing space is part of the four-byte RIFF chunk ID.
      if (String.fromCharCode(...data.subarray(j, j + 4)) === 'fmt ' && view.getUint32(j + 4, true) >= 16)
        return { ...info, codec: 'WAV', rate: view.getUint32(j + 12, true) };
      const n = view.getUint32(j + 4, true);
      j += 8 + n + (n % 2);
    }
    return info;
  }
  // Read the original clock without decoding an entire local recording.
  // Container data can otherwise look like an MPEG sync word.
  const signature = text(data.subarray(end, end + 4));
  const view = new DataView(data.buffer, data.byteOffset, data.length);
  if (signature === '.snd') return { ...info, codec: 'AU', rate: end + 20 <= data.length ? view.getUint32(end + 16) : undefined };
  if (signature === 'qoaf') return { ...info, codec: 'QOA', rate: end + 12 <= data.length ? view.getUint32(end + 8) & 0xffffff : undefined };
  if (signature === 'wvpk') {
    const rates = [6000, 8000, 9600, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000, 64000, 88200, 96000, 192000];
    const rate = end + 28 <= data.length ? rates[(view.getUint32(end + 24, true) >>> 23) & 15] : undefined;
    return { ...info, codec: 'WavPack', rate };
  }
  if (signature === 'TTA1') {
    const rate = end + 14 <= data.length ? view.getUint32(end + 10, true) : undefined;
    return { ...info, codec: 'True Audio', rate };
  }
  if (signature === 'fLaC') {
    // The first STREAMINFO block stores a 20-bit sample rate.
    const rate = end + 22 <= data.length ? view.getUint32(end + 18) >>> 12 : undefined;
    return { ...info, codec: 'FLAC', rate };
  }
  if (signature === 'OggS') {
    const packet = end + 27 + data[end + 26];
    if (packet + 31 <= data.length && text(data.subarray(packet + 9, packet + 13)) === 'fLaC')
      return { ...info, codec: 'Ogg FLAC', rate: view.getUint32(packet + 27) >>> 12 };
    if (text(data.subarray(packet, packet + 8)) === 'OpusHead') return { ...info, codec: 'Opus', rate: 48000 };
    if (packet + 16 <= data.length && text(data.subarray(packet + 1, packet + 7)) === 'vorbis')
      return { ...info, codec: 'Vorbis', rate: view.getUint32(packet + 12, true) };
    return { ...info, codec: 'Ogg' };
  }
  if (signature === 'FORM') {
    for (let j = end + 12; j + 26 <= data.length;) {
      const length = view.getUint32(j + 4);
      if (text(data.subarray(j, j + 4)) === 'COMM' && length >= 18) {
        // AIFF stores its clock as an 80-bit extended float.
        const rate = Math.round(view.getUint32(j + 18) * 2 ** (view.getUint16(j + 16) - 16383 - 31));
        return { ...info, codec: text(data.subarray(end + 8, end + 12)), rate };
      }
      j += 8 + length + length % 2;
    }
    return info;
  }
  if (signature === 'caff') {
    const rate = end + 28 <= data.length ? view.getFloat64(end + 20) : undefined;
    return { ...info, codec: 'CAF', rate };
  }
  if (text(data.subarray(4, 8)) === 'ftyp' || (data.length >= 4 && view.getUint32(0) === 0x1a45dfa3)) return info;
  for (let j = end; j + 4 <= Math.min(data.length, end + 4096); j++) {
    const h = data[j + 1],
      b = data[j + 2];
    if (data[j] !== 255 || (h & 224) !== 224) continue;
    if ((h & 246) === 240) {
      const rate = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350][
        (b >> 2) & 15
      ];
      if (rate) return { ...info, rate, codec: 'AAC' };
    }
    const v = (h >> 3) & 3,
      base = [44100, 48000, 32000][(b >> 2) & 3];
    if (v !== 1 && (h & 6) === 2 && base && b >> 4 && b >> 4 !== 15)
      return { ...info, codec: 'MP3', rate: base / (v === 3 ? 1 : v === 2 ? 2 : 4) };
  }
  return info;
}
const fileCache = new WeakMap<File, Promise<MediaInfo>>();
export function fileInfo(file: File): Promise<MediaInfo> {
  const raw = rawSettings(file);
  if (raw) return Promise.resolve({ rate: raw.sampleRate, codec: 'RAW · ' + raw.format.toUpperCase() });
  let pending = fileCache.get(file);
  if (!pending) {
    pending = Promise.all([file.slice(0, 1048576).arrayBuffer(), file.slice(-128).arrayBuffer()])
      .then(async ([head, tail]) => {
        const bytes = new Uint8Array(head);
        const info = mediaInfo(bytes, new Uint8Array(tail));
        const end = tagEnd(bytes);
        if (end >= bytes.length && end < file.size)
          Object.assign(info, mediaInfo(new Uint8Array(await file.slice(end, end + 4096).arrayBuffer())));
        const buffer = localBuffer(file);
        return buffer ? { ...info, rate: buffer.sampleRate } : info;
      })
      .catch(() => ({}));
    fileCache.set(file, pending);
  }
  return pending;
}
export function icyTitle(bytes: Uint8Array) {
  const match = /StreamTitle='([^\0]*?)';/i.exec(new TextDecoder('latin1').decode(bytes));
  if (!match) return;
  const start = match.index + 13,
    part = bytes.subarray(start, start + match[1].length);
  const title = text(part, 'utf-8');
  return title.includes('�') ? text(part) : title;
}

// Short, cancellable probe. Browser media elements don't expose ICY blocks.
export async function radioInfo(url: string, signal: AbortSignal): Promise<MediaInfo> {
  if (!/^https?:\/\//i.test(url)) return {};
  const abort = AbortSignal.any([signal, AbortSignal.timeout(4500)]);
  const get = (icy: boolean) =>
    fetch(url, { signal: abort, credentials: 'omit', headers: icy ? { 'Icy-MetaData': '1' } : {} });
  let response = await get(true).catch(() => undefined);
  if (!response?.ok) {
    void response?.body?.cancel();
    response = await get(false);
  }
  const reader = response.body?.getReader();
  if (!reader) return {};
  const interval = Number(response.headers.get('icy-metaint'));
  const buffer = new Uint8Array(131072);
  let length = 0;
  try {
    while (length < buffer.length) {
      const { value, done } = await reader.read();
      if (done) break;
      const n = Math.min(value.length, buffer.length - length);
      buffer.set(value.subarray(0, n), length);
      length += n;
      if (interval > 0 ? length > interval + 16 * buffer[interval] : length >= 16384) break;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  const bytes = buffer.subarray(0, length);
  const info = mediaInfo(bytes);
  info.station = response.headers.get('icy-name') || undefined;
  info.genre = response.headers.get('icy-genre') || undefined;
  const live = icyTitle(interval > 0 ? bytes.subarray(interval + 1, interval + 1 + 16 * bytes[interval]) : bytes);
  if (live) {
    info.title = live;
    delete info.artist;
    delete info.album;
  }
  return info;
}
