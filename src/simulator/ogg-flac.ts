// An Ogg page begins with a 27-byte header and a variable-length lacing
// table. The first packet identifies the codec.
export function recordingCodec(bytes: Uint8Array) {
  const magic = String.fromCharCode(...bytes.subarray(0, 4));
  if (magic === 'fLaC') return 'flac';
  if (magic !== 'OggS') return;
  const start = 27 + bytes[26];
  const id = String.fromCharCode(...bytes.subarray(start, start + 13));
  if (id.startsWith('OpusHead')) return 'opus';
  if (id.startsWith('\x01vorbis')) return 'vorbis';
  if (id.endsWith('fLaC')) return 'flac';
}

export function recordingDecoder(codec: NonNullable<ReturnType<typeof recordingCodec>>) {
  switch (codec) {
    case 'flac': return import('@audio/decode-flac');
    case 'opus': return import('@audio/decode-opus');
    case 'vorbis': return import('@audio/decode-vorbis');
  }
}

export async function openStreamDecoder(bytes: Uint8Array) {
  const codec = recordingCodec(bytes);
  if (codec) return (await recordingDecoder(codec)).decoder();
}
