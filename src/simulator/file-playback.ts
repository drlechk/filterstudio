// Each selection has its own clock, independent of the mixer and filter state.
// Before Start, seeking sets the initial offset. Stop rewinds the recording.
export class FilePlayback {
  private offset = 0;
  private player?: { position: () => number; seek: (time: number) => void };
  duration = 0;

  setDuration(seconds: number) {
    if (Number.isFinite(seconds) && seconds > 0) this.duration = seconds;
  }

  get position() {
    return this.player?.position() ?? this.offset;
  }

  seek(time: number) {
    if (!this.duration || !Number.isFinite(time)) return;
    this.offset = Math.max(0, Math.min(time, this.duration));
    this.player?.seek(this.offset);
  }

  private reset() {
    this.player = undefined;
    this.offset = 0;
  }

  attachMedia(audio: HTMLAudioElement) {
    // The blob URL has just been assigned. Wait for the new element's metadata
    // before applying a seek, including one made while the file is opening.
    audio.ondurationchange = () => this.setDuration(audio.duration);
    audio.onloadedmetadata = () => {
      this.setDuration(audio.duration);
      this.player = {
        position: () => audio.currentTime,
        seek: time => { audio.currentTime = time; },
      };
      if (this.offset) this.seek(this.offset);
    };
    return () => {
      audio.onloadedmetadata = audio.ondurationchange = null;
      this.reset();
    };
  }

  playBuffer(context: AudioContext, buffer: AudioBuffer, node: AudioNode, port: number) {
    this.setDuration(buffer.duration);
    let input: AudioBufferSourceNode | undefined;
    let origin = 0;
    function stop() {
      input?.stop();
      input?.disconnect();
    }
    function seek(time: number) {
      // Buffer sources are single-use. Replace just this input, leaving all
      // other layers and the running audio worklet connected.
      stop();
      input = context.createBufferSource();
      input.buffer = buffer;
      input.loop = true;
      input.connect(node, 0, port);
      const now = context.currentTime;
      origin = now - time;
      input.start(now, time % buffer.duration);
    }
    seek(this.offset);
    this.player = { position: () => (context.currentTime - origin) % buffer.duration, seek };
    return () => {
      stop();
      this.reset();
    };
  }
}
