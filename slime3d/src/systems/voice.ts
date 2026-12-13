/**
 * Spoken narration through the browser's own speech voices (no audio files). Every line also
 * waits a minimum reading time, so it still paces correctly where no voice is available.
 */
import { volume } from './audio';

let chosen: SpeechSynthesisVoice | null = null;
const has = typeof window !== 'undefined' && 'speechSynthesis' in window;

function pick(): SpeechSynthesisVoice | null {
  if (chosen || !has) return chosen;
  const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  // A woman narrator: Edge's natural voices first (Sonia, Libby, Aria, Jenny, Ava, Emma), then Windows' Zira.
  const female = /sonia|libby|maisie|aria|jenny|ava|emma|michelle|natasha|clara|heera|zira|hazel|susan|female|samantha|karen|serena/i;
  const rank = (v: SpeechSynthesisVoice): number =>
    (female.test(v.name) ? 8 : 0) + (/natural/i.test(v.name) ? 4 : 0) + (/sonia|libby|aria|jenny/i.test(v.name) ? 2 : 0) + (/en-GB/i.test(v.lang) ? 1 : 0);
  chosen = vs.sort((a, b) => rank(b) - rank(a))[0] ?? null;
  return chosen;
}
if (has) speechSynthesis.addEventListener?.('voiceschanged', () => { chosen = null; pick(); });

/** Reading time for a line, ms. */
export const readMs = (text: string): number => Math.max(1800, text.length * 58);

/** Speak one line; resolves when it has been spoken and read (never before readMs, never hangs). */
export function speak(text: string, pitch = 1, rate = 0.94): Promise<void> {
  const start = performance.now();
  const min = readMs(text);
  return new Promise((resolve) => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      const wait = min - (performance.now() - start);
      if (wait > 0) { setTimeout(finish, wait); return; }
      done = true;
      resolve();
    };
    setTimeout(() => { if (!done) { done = true; resolve(); } }, min + 3500); // a voice that never ends
    if (!has || volume() <= 0.01) { setTimeout(finish, min); return; }
    const u = new SpeechSynthesisUtterance(text);
    const v = pick();
    if (v) u.voice = v;
    u.pitch = pitch;
    u.rate = rate;
    u.volume = Math.min(1, volume() * 1.1);
    u.onend = finish;
    u.onerror = finish;
    speechSynthesis.speak(u);
  });
}

/** Stop whatever is being said. */
export function hush(): void { if (has) speechSynthesis.cancel(); }

/** True while a line is still being spoken. */
export const speaking = (): boolean => has && speechSynthesis.speaking;
