// A 50 ms mono packet, downsampled to 16 kHz.
class SpeechPacket extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Int16Array(800);
    this.i = 0;
    this.phase = 0;
    this.sum = 0;
    this.n = 0;
  }
  process(inputs) {
    let channel = inputs[0]?.[0];
    if (channel)
      for (let sample of channel) {
        this.sum += sample;
        this.n++;
        this.phase += 16000;
        if (this.phase >= sampleRate) {
          this.phase -= sampleRate;
          this.buf[this.i++] = Math.max(
            -32767,
            Math.min(32767, (this.sum * 32767) / this.n),
          );
          this.sum = this.n = 0;
          if (this.i === 800) {
            this.port.postMessage(this.buf.buffer);
            this.i = 0;
          }
        }
      }
    return true;
  }
}
registerProcessor("speech-packet", SpeechPacket);
