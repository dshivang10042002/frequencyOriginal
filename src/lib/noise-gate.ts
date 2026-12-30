import { RoomEvent, Track, type LocalAudioTrack, type Room } from "livekit-client";

// Runs on the audio thread. Opens for sound clearly above the room's noise floor.
export const GATE = `
class Gate extends AudioWorkletProcessor {
  constructor() {
    super();
    this.floor = 0.005; this.gain = 0; this.hold = 0; this.i = 0;
    this.delay = new Float32Array(Math.round(sampleRate * 0.01)); // keeps word beginnings
  }
  process([input], [output]) {
    const x = input[0]; if (!x) return true;
    let sum = 0; for (const v of x) sum += v * v;
    const level = Math.sqrt(sum / x.length);
    const loud = level > Math.max(0.015, this.floor * 3);
    // learn the floor quickly when it drops, very slowly while it rises
    this.floor += (level - this.floor) * (level < this.floor ? 0.05 : loud ? 0.0002 : 0.01);
    if (loud) this.hold = sampleRate * 0.3; else this.hold -= x.length;
    const target = this.hold > 0 ? 1 : 0;
    for (let n = 0; n < x.length; n++) {
      this.gain += (target - this.gain) * (target ? 0.02 : 0.001);
      const out = this.delay[this.i] * this.gain;
      this.delay[this.i] = x[n]; this.i = (this.i + 1) % this.delay.length;
      for (const ch of output) ch[n] = out;
    }
    return true;
  }
}
registerProcessor("noise-gate", Gate);`;

function gateProcessor(ctx: AudioContext) {
  let nodes: AudioNode[] = [];
  const processor = {
    name: "noise-gate",
    processedTrack: undefined as unknown as MediaStreamTrack,
    async init({ track }: { track: MediaStreamTrack }) {
      const source = ctx.createMediaStreamSource(new MediaStream([track]));
      const gate = new AudioWorkletNode(ctx, "noise-gate", { outputChannelCount: [1] });
      const sink = ctx.createMediaStreamDestination();
      source.connect(gate).connect(sink);
      nodes = [source, gate, sink];
      processor.processedTrack = sink.stream.getAudioTracks()[0]!;
    },
    async restart(opts: { track: MediaStreamTrack }) {
      await processor.destroy();
      await processor.init(opts);
    },
    async destroy() {
      nodes.forEach((n) => n.disconnect());
      processor.processedTrack?.stop();
    },
  };
  return processor;
}

/** Gates the mic in this room. If anything fails, the plain mic keeps working. */
export function addNoiseGate(room: Room) {
  let ctx: AudioContext | undefined;
  let loaded: Promise<void> | undefined;
  room.on(RoomEvent.LocalTrackPublished, async (publication) => {
    if (publication.source !== Track.Source.Microphone || !publication.track) return;
    const track = publication.track as LocalAudioTrack;
    try {
      ctx ??= new AudioContext();
      await ctx.resume();
      if (ctx.state !== "running") return;
      loaded ??= ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([GATE], { type: "text/javascript" })));
      await loaded;
      track.setAudioContext(ctx);
      await track.setProcessor(gateProcessor(ctx) as unknown as Parameters<LocalAudioTrack["setProcessor"]>[0]);
    } catch (e) {
      console.warn("Noise gate unavailable", e);
    }
  });
  room.on(RoomEvent.Disconnected, () => { void ctx?.close(); ctx = undefined; loaded = undefined; });
}
