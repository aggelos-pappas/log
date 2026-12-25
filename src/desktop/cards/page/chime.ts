const steps = [659.26, 783.99, 987.77, 1174.66];
const partials = [{ times: 1, gain: 0.5, fall: 0.95 }, { times: 2.01, gain: 0.16, fall: 0.5 }, { times: 3.98, gain: 0.07, fall: 0.22 }];
const fifthLater = 0.085;
const restMs = 4000;

let sound: { context: AudioContext; out: GainNode } | null = null;
let resting: ReturnType<typeof setTimeout> | undefined;

function ready(): { context: AudioContext; out: GainNode } {
  if (sound) return sound;
  const context = new AudioContext();
  const out = context.createGain();
  const soften = new BiquadFilterNode(context, { type: "lowpass", frequency: 5200, Q: 0.4 });
  const echo = new DelayNode(context, { delayTime: 0.13 });
  const echoGain = new GainNode(context, { gain: 0.16 });
  const limit = new DynamicsCompressorNode(context, { threshold: -14, ratio: 6 });
  out.connect(soften).connect(limit).connect(context.destination);
  soften.connect(echo).connect(echoGain).connect(limit);
  sound = { context, out };
  return sound;
}

function strike(context: AudioContext, out: GainNode, pitch: number, at: number, loud: number): void {
  for (const { times, gain, fall } of partials) {
    const tone = new OscillatorNode(context, { type: "sine", frequency: pitch * times });
    const shape = new GainNode(context, { gain: 0 });
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(gain * loud, at + 0.006);
    shape.gain.exponentialRampToValueAtTime(0.0001, at + fall);
    tone.connect(shape).connect(out);
    tone.start(at);
    tone.stop(at + fall + 0.02);
  }
}

export async function chime(step: number, volume: number): Promise<void> {
  if (volume <= 0) return;
  const { context, out } = ready();
  clearTimeout(resting);
  if (context.state !== "running") await context.resume();
  out.gain.setValueAtTime(volume, context.currentTime);
  const pitch = steps[Math.min(step, steps.length - 1)]!;
  const now = context.currentTime + 0.01;
  strike(context, out, pitch, now, 0.55);
  strike(context, out, pitch * 1.5, now + fifthLater, 0.42);
  resting = setTimeout(() => void context.suspend(), restMs);
}
