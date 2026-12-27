/** Quiet, short sounds made in the browser. One audio context for the page, opened by the first press of a button. */

let context: AudioContext | null = null;
const LEVEL = 0.07;

function open(): AudioContext | null {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch { return null; } // no sound on this device: the page then says so
}

/** A gain that fades in and out, so that a tone never clicks. */
function envelope(audio: AudioContext, start: number, seconds: number, level: number): GainNode {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + 0.03);
  gain.gain.setValueAtTime(level, start + seconds - 0.08);
  gain.gain.linearRampToValueAtTime(0, start + seconds);
  gain.connect(audio.destination);
  return gain;
}

/** Plays groups of notes one after another; the notes of one group sound together. False when there is no sound. */
export function playNotes(groups: number[][], seconds = 0.9): boolean {
  const audio = open();
  if (!audio) return false;
  groups.forEach((group, i) => {
    const start = audio.currentTime + 0.03 + i * seconds;
    for (const frequency of group) for (const [times, share] of [[1, 1], [2, 0.35], [3, 0.2], [4, 0.12], [5, 0.08]] as const) {
      const tone = audio.createOscillator();
      tone.frequency.value = frequency * times;
      tone.connect(envelope(audio, start, seconds, (LEVEL * share) / group.length));
      tone.start(start);
      tone.stop(start + seconds);
    }
  });
  return true;
}

/** A buzzing voice through two or three resonances: the simplest picture of a vowel. */
export function playVowel(f1: number, f2: number, seconds = 0.8): boolean {
  const audio = open();
  if (!audio) return false;
  const start = audio.currentTime + 0.03;
  const voice = audio.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(130, start);
  voice.frequency.linearRampToValueAtTime(110, start + seconds);
  const out = envelope(audio, start, seconds, LEVEL * 3);
  for (const [frequency, width, share] of [[f1, 70, 1], [f2, 100, 0.6], [2700, 160, 0.2]] as const) {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = frequency / width;
    const part = audio.createGain();
    part.gain.value = share;
    voice.connect(filter).connect(part).connect(out);
  }
  voice.start(start);
  voice.stop(start + seconds);
  return true;
}
