// Thin wrapper over the Web Speech API. When the iPad is AirPlay-mirrored,
// speech plays through the TV speakers.
//
// iOS only allows speech after a user gesture, so unlock() must be called
// from a tap (Start Game does this).

import * as Settings from "./settings.js";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
let voices = [];

function loadVoices() {
  if (synth) voices = synth.getVoices();
}
if (synth) {
  loadVoices();
  synth.addEventListener?.("voiceschanged", loadVoices);
}

export function supported() {
  return Boolean(synth);
}

const LOCALE = { en: "en-GB", es: "es-ES" };

export function voicesFor(lang) {
  loadVoices();
  return voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
}

function pickVoice(lang) {
  const list = voicesFor(lang);
  const chosen = Settings.get().voiceURI[lang];
  return (
    list.find((v) => v.voiceURI === chosen) ||
    list.find((v) => v.lang.replace("_", "-") === LOCALE[lang]) ||
    list.find((v) => v.default) ||
    list[0] ||
    null
  );
}

export function unlock() {
  if (!synth) return;
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  synth.speak(u);
}

export function cancel() {
  if (synth) synth.cancel();
}

// Resolves when speech ends. Some iOS versions don't always fire `end`, so
// there's a fallback timeout based on text length — auto-call waits on this.
export function say(text, lang, { force = false } = {}) {
  const s = Settings.get();
  if (!synth || (!s.voiceEnabled && !force)) return Promise.resolve();
  synth.cancel();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang] || lang;
    const voice = pickVoice(lang);
    if (voice) u.voice = voice;
    u.rate = s.rate;
    u.onend = finish;
    u.onerror = finish;
    const timer = setTimeout(finish, 2000 + (text.length * 110) / s.rate);
    synth.speak(u);
  });
}
