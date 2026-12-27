// Device-level caller preferences (voice, speed, auto-call interval). Kept
// in their own localStorage key, separate from the versioned game state,
// so they survive new sessions and schema bumps.

const KEY = "crocs-bingo-settings";

const DEFAULTS = {
  voiceEnabled: true,
  voiceURI: { en: "", es: "" }, // chosen voice per language; "" = automatic
  rate: 0.9,
  nicknames: true, // traditional English calls ("Two little ducks")
  autoInterval: 6, // seconds between auto-called balls, after speech ends
};

export const AUTO_MIN = 2;
export const AUTO_MAX = 30;

let current = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return { ...DEFAULTS, ...saved, voiceURI: { ...DEFAULTS.voiceURI, ...(saved.voiceURI || {}) } };
  } catch {
    return { ...DEFAULTS, voiceURI: { ...DEFAULTS.voiceURI } };
  }
}

export function get() {
  return current;
}

export function update(patch) {
  current = { ...current, ...patch };
  current.autoInterval = Math.min(AUTO_MAX, Math.max(AUTO_MIN, Number(current.autoInterval) || DEFAULTS.autoInterval));
  localStorage.setItem(KEY, JSON.stringify(current));
  return current;
}

export function setVoice(lang, uri) {
  update({ voiceURI: { ...current.voiceURI, [lang]: uri } });
}
