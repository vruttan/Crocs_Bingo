// Game types and their prizes ("stages"). Pure data, no DOM.
//
// 90-ball (UK): tickets of 3 rows × 9 columns; prizes One Line → Two Lines
// → Full House.
// 75-ball (US): 5×5 cards under B-I-N-G-O with a free centre square; the
// prize is a pattern. Each 75-ball pattern has a 5×5 mask (rows top to
// bottom) used for the on-screen diagram. "anyLine" can be any row, column
// or diagonal; its mask just shows one example row.

export const GAME_TYPES = {
  90: { total: 90, stages: ["oneLine", "twoLines", "fullHouse"], defaultStages: ["oneLine", "twoLines", "fullHouse"] },
  75: {
    total: 75,
    stages: ["anyLine", "fourCorners", "letterX", "postageStamp", "outsideEdge", "fullCard"],
    defaultStages: ["anyLine", "fullCard"],
  },
};

export const TYPE_IDS = ["90", "75"];

const m = (...rows) => rows.map((r) => r.split("").map((c) => c === "#"));

export const PATTERN_MASKS = {
  anyLine: m(".....", ".....", "#####", ".....", "....."),
  fourCorners: m("#...#", ".....", ".....", ".....", "#...#"),
  letterX: m("#...#", ".#.#.", "..#..", ".#.#.", "#...#"),
  postageStamp: m("...##", "...##", ".....", ".....", "....."),
  outsideEdge: m("#####", "#...#", "#...#", "#...#", "#####"),
  fullCard: m("#####", "#####", "#####", "#####", "#####"),
};

export const BINGO_LETTERS = "BINGO";

// Column letter for a 75-ball number (B 1–15, I 16–30, N 31–45, G 46–60, O 61–75).
export function letterFor(n) {
  return BINGO_LETTERS[Math.floor((n - 1) / 15)];
}

export function totalFor(type) {
  return GAME_TYPES[type].total;
}
