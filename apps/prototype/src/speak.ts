/** Read-aloud with the device's German voice, when there is one. */
export function speak(text: string, slow = false) {
  if (!('speechSynthesis' in window)) return false;
  const voices = speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang === 'de-AT') || voices.find((x) => x.lang.startsWith('de'));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = v?.lang || 'de-DE';
  if (v) u.voice = v;
  u.rate = slow ? 0.6 : 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return true;
}
