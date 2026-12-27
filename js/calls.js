// What the caller says for each ball. Pure (no DOM, no i18n import) so it
// can be tested under Node; the language is passed in.
//
// Traditional British 90-ball nicknames exist only in English. Spanish
// 90-ball calls use the digit-by-digit style ("dos, dos… veintidós").
// 75-ball calls are American style: column letter then number ("B… 7").

import { letterFor } from "./patterns.js";

export const NICKNAMES_EN = [
  null,
  "Kelly's eye",
  "One little duck",
  "Cup of tea",
  "Knock at the door",
  "Man alive",
  "Half a dozen",
  "Lucky seven",
  "Garden gate",
  "Doctor's orders",
  "Cock and hen",
  "Legs eleven",
  "One dozen",
  "Unlucky for some",
  "Valentine's day",
  "Young and keen",
  "Sweet sixteen",
  "Dancing queen",
  "Coming of age",
  "Goodbye teens",
  "One score",
  "Key of the door",
  "Two little ducks",
  "Thee and me",
  "Two dozen",
  "Duck and dive",
  "Pick and mix",
  "Gateway to heaven",
  "Overweight",
  "Rise and shine",
  "Dirty Gertie",
  "Get up and run",
  "Buckle my shoe",
  "All the threes",
  "Ask for more",
  "Jump and jive",
  "Three dozen",
  "More than eleven",
  "Christmas cake",
  "Thirty-nine steps",
  "Naughty forty",
  "Time for fun",
  "Winnie the Pooh",
  "Down on your knees",
  "Droopy drawers",
  "Halfway there",
  "Up to tricks",
  "Four and seven",
  "Four dozen",
  "P.C.",
  "Half a century",
  "Tweak of the thumb",
  "Danny La Rue",
  "Stuck in the tree",
  "Clean the floor",
  "Snakes alive",
  "Was she worth it?",
  "Heinz varieties",
  "Make them wait",
  "Brighton line",
  "Five dozen",
  "Baker's bun",
  "Tickety-boo",
  "Tickle me",
  "Red raw",
  "Old age pension",
  "Clickety click",
  "Stairway to heaven",
  "Saving grace",
  "Either way up",
  "Three score and ten",
  "Bang on the drum",
  "Six dozen",
  "Queen bee",
  "Hit the floor",
  "Strive and strive",
  "Trombones",
  "Sunset strip",
  "Heaven's gate",
  "One more time",
  "Eight and blank",
  "Stop and run",
  "Straight on through",
  "Time for tea",
  "Seven dozen",
  "Staying alive",
  "Between the sticks",
  "Torquay in Devon",
  "Two fat ladies",
  "Nearly there",
  "Top of the shop",
];

// Nickname to show on screen, or null. 90-ball English only.
export function displayNickname(n, lang, useNicknames, type = "90") {
  if (type !== "90" || lang !== "en" || !useNicknames) return null;
  return NICKNAMES_EN[n] ?? null;
}

// Text handed to speech synthesis. Digits are left as numerals so the
// chosen voice pronounces them natively in its own language.
export function callPhrase(n, lang, useNicknames, type = "90") {
  if (type === "75") return `${letterFor(n)}… ${n}.`;
  const digits = String(n).split("").join(", ");
  if (lang === "es") {
    return n < 10 ? `Solo el ${n}.` : `${digits}… ${n}.`;
  }
  const nick = displayNickname(n, lang, useNicknames);
  if (n < 10) return nick ? `${nick}… number ${n}.` : `On its own, number ${n}.`;
  return nick ? `${nick}… ${n}.` : `${digits}… ${n}.`;
}
