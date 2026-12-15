import { audioEngine, frame, type AudioSetup, type Signal } from './audio';

type Update = { signals: Signal[]; dry: boolean } | Pick<AudioSetup, 'model' | 'factor'>;

declare class AudioWorkletProcessor {
  port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof WdfWorklet): void;

class WdfWorklet extends AudioWorkletProcessor {
  private engine;
  private block = frame(1024);
  private offset = 0;
  private dry = false;

  constructor(options: { processorOptions: AudioSetup }) {
    super();
    this.engine = audioEngine(options.processorOptions);
    this.port.onmessage = ({ data }: MessageEvent<Update>) => {
      if ('model' in data) {
        this.engine.replaceFilter(data.model, data.factor);
        return;
      }
      this.engine.configure(data.signals);
      this.dry = data.dry;
    };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    const output = outputs[0];
    const n = output[0].length;
    if (this.block[0].length % n || this.offset + n > this.block[0].length) {
      this.offset = 0;
      this.block = frame(Math.ceil(1024 / n) * n);
    }
    this.engine.render(this.block, this.offset, n, inputs);
    for (let ch = 0; ch < 2; ch++) {
      const samples = this.block[(this.dry ? 0 : 2) + ch];
      for (let i = 0; i < n; i++) output[ch][i] = samples[this.offset + i];
    }
    this.offset += n;
    if (this.offset === this.block[0].length) {
      this.port.postMessage(
        this.block,
        this.block.map((row) => row.buffer),
      );
      this.block = frame(Math.ceil(1024 / n) * n);
      this.offset = 0;
    }
    return true;
  }
}
registerProcessor('studio-wdf', WdfWorklet);
