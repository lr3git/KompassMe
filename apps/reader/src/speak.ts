/** Read-aloud with the device's German voice. Voices load late on some devices, so we listen. */
let voices: SpeechSynthesisVoice[] = [];
const load = () => {
  try {
    voices = speechSynthesis.getVoices();
  } catch {
    voices = [];
  }
};
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  load();
  speechSynthesis.addEventListener?.('voiceschanged', load);
}

const germanVoice = () =>
  voices.find((x) => x.lang === 'de-AT') ||
  voices.find((x) => x.lang.replace('_', '-').startsWith('de'));

/** True when the device can read German aloud; listen-and-write needs it. */
export function hasGermanVoice(): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  if (!voices.length) load();
  if (new URLSearchParams(location.search).has('ohne-stimme')) return false;
  return !!germanVoice();
}

export function speak(text: string, slow = false): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const v = germanVoice();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = v?.lang || 'de-DE';
  if (v) u.voice = v;
  u.rate = slow ? 0.6 : 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return true;
}
