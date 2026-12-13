import workletUrl from './wdf.worklet.ts?worker&url';
import { canListen, clockRate, external, type Frame, type Source, type Signal } from './audio';
import type { WdfModel } from '../lib/wdf';
import type { Translator } from '../lib/preferences';

export function signals(sources: Source[]): Signal[] {
  return sources.map(({ file: _file, url: _url, ...signal }) => signal);
}

type Connection = { source: Source; close: () => void };
export type Controls = { sources: Source[]; dry: boolean; volume: number };

export function startSession(
  model: WdfModel,
  controls: Controls,
  receive: (b: Frame) => void,
  fail: (message: string) => void,
  ready: () => void,
  t: Translator,
) {
  const audible = canListen(model.sampleRate);
  const context = new AudioContext({ sampleRate: clockRate(model.sampleRate) });
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  let closed = false;
  let node: AudioWorkletNode | undefined;
  const connections = new Map<number, Connection>();

  async function connect(source: Source, i: number) {
    const current = connections.get(i);
    if (current) {
      const old = current.source;
      if (source.enabled && old.kind === source.kind && old.file === source.file && old.url === source.url) return;
      current.close();
      connections.delete(i);
    }
    if (!audible || !source.enabled || !external(source.kind)) return;
    const connection: Connection = { source, close: () => {} };
    connections.set(i, connection);
    const valid = () => !closed && connections.get(i) === connection;
    const error =
      source.kind === 'mic'
        ? t(
            'Kein Mikrofonzugriff. Prüfe Gerät und Berechtigung.',
            'Microphone unavailable. Check the device and permission.',
          )
        : source.kind === 'file'
          ? t('Die Audiodatei konnte nicht abgespielt werden.', 'Could not play the audio file.')
          : t(
              'Stream nicht verfügbar. Prüfe die direkte Audio-URL, das Format und die CORS-Freigabe.',
              'Stream unavailable. Check the direct audio URL, format and CORS permission.',
            );
    try {
      if (source.kind === 'mic') {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 2,
          },
        });
        const stop = () => media.getTracks().forEach((track) => track.stop());
        if (!valid()) return stop();
        connection.close = stop;
        const input = context.createMediaStreamSource(media);
        connection.close = () => {
          input.disconnect();
          stop();
        };
        media.getAudioTracks()[0].onended = () => {
          if (valid()) fail(error);
        };
        input.connect(node!, 0, i);
      } else {
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.loop = source.kind === 'file';
        const url = audio.loop ? URL.createObjectURL(source.file!) : source.url;
        const input = context.createMediaElementSource(audio);
        connection.close = () => {
          input.disconnect();
          audio.onerror = null;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          if (audio.loop) URL.revokeObjectURL(url);
        };
        input.connect(node!, 0, i);
        audio.onerror = () => {
          if (valid()) fail(error);
        };
        audio.src = url;
        await audio.play();
      }
    } catch {
      if (valid()) fail(error);
    }
  }

  function update(next: Controls) {
    controls = next;
    if (!node || closed) return;
    master.gain.setTargetAtTime(audible ? next.volume : 0, context.currentTime, 0.012);
    node.port.postMessage({ signals: signals(next.sources), dry: next.dry });
    next.sources.forEach((s, i) => void connect(s, i));
  }
  function stop() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    connections.forEach((c) => c.close());
    connections.clear();
    node?.port.close();
    node?.disconnect();
    void context.close();
  }
  const timeout = window.setTimeout(() => {
    if (!closed && !node)
      fail(
        t(
          'Audiostart dauert zu lange. Prüfe Audioausgabe und Browser.',
          'Audio startup timed out. Check your output device and browser.',
        ),
      );
  }, 10000);
  async function run() {
    try {
      await Promise.all([context.resume(), context.audioWorklet.addModule(workletUrl)]);
      if (closed) return;
      node = new AudioWorkletNode(context, 'studio-wdf', {
        numberOfInputs: controls.sources.length,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: { model, signals: signals(controls.sources) },
      });
      node.onprocessorerror = () => {
        if (!closed) fail(t('WDF-Verarbeitung abgebrochen.', 'WDF processing stopped.'));
      };
      node.port.onmessage = (event) => {
        if (!closed) receive(event.data);
      };
      node.connect(master);
      update(controls);
      clearTimeout(timeout);
      ready();
    } catch (e) {
      if (!closed)
        fail(
          t(
            'Audiostart fehlgeschlagen. HTTPS oder localhost erforderlich.',
            'Audio could not start. Use HTTPS or localhost.',
          ) +
            ' ' +
            String(e),
        );
    }
  }
  void run();
  return { stop, update };
}
