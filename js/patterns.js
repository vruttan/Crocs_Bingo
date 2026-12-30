// The built-in pattern library for 75-ball bingo (the only game the app
// plays). Pure data/helpers, no DOM or storage, so tests run under Node.
//
// 5×5 cards under B-I-N-G-O with a free centre square; each prize
// ("stage") is a pattern. A pattern has one or more 5×5 masks (rows top to
// bottom); the player wins by covering ANY one of them. Multi-mask patterns
// ("Any Line", the "Crazy" ones that can be rotated) are shown on screen as
// a diagram that cycles through the masks. The app never checks cards
// against masks — the venue's own paper tickets are checked by the caller —
// so the masks exist to show players exactly what to aim for.

export const BINGO_LETTERS = "BINGO";

// ---- mask helpers ----

// Parses rows like "#...#" into a 5×5 boolean grid.
export function mask(...rows) {
  if (rows.length !== 5 || rows.some((r) => r.length !== 5)) throw new Error(`bad mask: ${rows}`);
  return rows.map((r) => r.split("").map((c) => c === "#"));
}

const empty = () => Array.from({ length: 5 }, () => new Array(5).fill(false));

// Rotates 90° clockwise.
export function rotate(m) {
  return m.map((row, r) => row.map((_, c) => m[4 - c][r]));
}

export function maskKey(m) {
  return m.map((row) => row.map((on) => (on ? "#" : ".")).join("")).join("/");
}

// All distinct rotations of a mask (1, 2 or 4 of them).
export function rotations(m) {
  const out = [];
  const seen = new Set();
  let cur = m;
  for (let i = 0; i < 4; i++) {
    const key = maskKey(cur);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cur);
    }
    cur = rotate(cur);
  }
  return out;
}

function union(...masks) {
  const out = empty();
  for (const m of masks) m.forEach((row, r) => row.forEach((on, c) => on && (out[r][c] = true)));
  return out;
}

function cells(list) {
  const out = empty();
  for (const [r, c] of list) out[r][c] = true;
  return out;
}

const ROWS = [0, 1, 2, 3, 4].map((r) => cells([0, 1, 2, 3, 4].map((c) => [r, c])));
const COLS = [0, 1, 2, 3, 4].map((c) => cells([0, 1, 2, 3, 4].map((r) => [r, c])));
const DIAG = [cells([0, 1, 2, 3, 4].map((i) => [i, i])), cells([0, 1, 2, 3, 4].map((i) => [i, 4 - i]))];
const ALL_LINES = [...ROWS, ...COLS, ...DIAG];
const CORNERS = mask("#...#", ".....", ".....", ".....", "#...#");

// Every distinct block of h×w cells sitting in a corner.
function cornerBlocks(h, w) {
  const out = [];
  for (const [r0, c0] of [
    [0, 0],
    [0, 5 - w],
    [5 - h, 0],
    [5 - h, 5 - w],
  ]) {
    const list = [];
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) list.push([r, c]);
    out.push(cells(list));
  }
  return out;
}

const crazy = (m) => rotations(m);

// ---- library ----
// `masks` = winning alternatives; `examples` = true when the masks are only
// a sample of the ways to win (e.g. "any two lines" has 66 combinations).

const P = (id, group, en, es, masks, extra = {}) => ({ id, group, name: { en, es }, masks, ...extra });

export const PATTERN_GROUPS = ["classic", "blocks", "shapes", "letters", "crazy"];

export const LIBRARY = [
  // Classic
  P("anyLine", "classic", "Any Line", "Cualquier Línea", ALL_LINES, { hint: { en: "Any row, column or diagonal", es: "Cualquier fila, columna o diagonal" } }),
  P("anyTwoLines", "classic", "Two Lines", "Dos Líneas", [union(ROWS[0], ROWS[4]), union(COLS[1], COLS[3]), union(...DIAG), union(ROWS[1], COLS[3])], {
    examples: true,
    hint: { en: "Any two lines", es: "Dos líneas cualesquiera" },
  }),
  P("anyThreeLines", "classic", "Three Lines", "Tres Líneas", [union(ROWS[0], ROWS[2], ROWS[4]), union(COLS[0], COLS[2], COLS[4]), union(ROWS[1], COLS[1], DIAG[0])], {
    examples: true,
    hint: { en: "Any three lines", es: "Tres líneas cualesquiera" },
  }),
  P("horizontalLine", "classic", "Horizontal Line", "Línea Horizontal", ROWS),
  P("verticalLine", "classic", "Vertical Line", "Línea Vertical", COLS),
  P("diagonalLine", "classic", "Diagonal Line", "Línea Diagonal", DIAG),
  P("fourCorners", "classic", "Four Corners", "Cuatro Esquinas", [CORNERS]),
  P("cornersCentre", "classic", "Corners & Centre", "Esquinas y Centro", [mask("#...#", ".....", "..#..", ".....", "#...#")]),
  P("hardway", "classic", "Hardway", "Línea Difícil", [ROWS[0], ROWS[1], ROWS[3], ROWS[4], COLS[0], COLS[1], COLS[3], COLS[4]], {
    hint: { en: "A line that doesn't use the free space", es: "Una línea sin usar la casilla libre" },
  }),
  P("oneLineOrCorners", "classic", "One Line or 4 Corners", "Línea o 4 Esquinas", [...ALL_LINES, CORNERS], { hint: { en: "Any line, or the four corners", es: "Cualquier línea o las cuatro esquinas" } }),
  P("twoLinesOrLineCorners", "classic", "Two Lines / Line & Corners", "Dos Líneas / Línea y Esquinas", [union(ROWS[0], ROWS[3]), union(COLS[1], COLS[3]), union(ROWS[1], CORNERS), union(COLS[2], CORNERS)], {
    examples: true,
    hint: { en: "Any two lines, or one line + four corners", es: "Dos líneas, o una línea y las cuatro esquinas" },
  }),
  P("fullCard", "classic", "Full Card", "Cartón Lleno", [mask("#####", "#####", "#####", "#####", "#####")], { hint: { en: "Coverall / blackout", es: "Todo el cartón" } }),

  // Frames & blocks
  P("outsideEdge", "blocks", "Picture Frame", "Marco", [mask("#####", "#...#", "#...#", "#...#", "#####")], { hint: { en: "Outside edge", es: "Borde exterior" } }),
  P("insideFrame", "blocks", "Inside Frame", "Marco Interior", [mask(".....", ".###.", ".#.#.", ".###.", ".....")]),
  P("insideCorners", "blocks", "Inside Corners", "Esquinas Interiores", [mask(".....", ".#.#.", ".....", ".#.#.", ".....")]),
  P("postageStamp", "blocks", "Postage Stamp", "Sello", cornerBlocks(2, 2), { hint: { en: "2×2 in any corner", es: "2×2 en cualquier esquina" } }),
  P("sixPack", "blocks", "Six Pack", "Bloque de Seis", [...cornerBlocks(2, 3), ...cornerBlocks(3, 2)], { hint: { en: "2×3 in any corner", es: "2×3 en cualquier esquina" } }),
  P("ninePack", "blocks", "Nine Pack", "Bloque de Nueve", cornerBlocks(3, 3), { hint: { en: "3×3 in any corner", es: "3×3 en cualquier esquina" } }),
  P("centreSquare", "blocks", "Centre Square", "Cuadro Central", [mask(".....", ".###.", ".###.", ".###.", ".....")]),
  P("smashedWindow", "blocks", "Smashed Window", "Ventana Rota", [mask("#####", "#####", "#####", "###.#", "#####")], { hint: { en: "Full card except the open square shown", es: "Cartón lleno menos la casilla abierta indicada" } }),
  P("checkerboard", "blocks", "Checkerboard", "Tablero de Ajedrez", [mask("#.#.#", ".#.#.", "#.#.#", ".#.#.", "#.#.#")]),

  // Shapes
  P("plus", "shapes", "Plus Sign", "Cruz", [mask("..#..", "..#..", "#####", "..#..", "..#..")]),
  P("letterX", "shapes", "Letter X", "Letra X", [mask("#...#", ".#.#.", "..#..", ".#.#.", "#...#")]),
  P("diamond", "shapes", "Diamond", "Diamante", [mask("..#..", ".#.#.", "#...#", ".#.#.", "..#..")]),
  P("star", "shapes", "Star", "Estrella", [mask("..#..", ".###.", "#####", ".###.", "#...#")]),
  P("pyramid", "shapes", "Pyramid", "Pirámide", [mask(".....", ".....", "..#..", ".###.", "#####")]),
  P("arrow", "shapes", "Arrow", "Flecha", [mask("..###", "...##", "..#.#", ".#...", "#....")]),
  P("kite", "shapes", "Kite", "Cometa", [mask("###..", "###..", "###..", "...#.", "....#")]),
  P("heart", "shapes", "Heart", "Corazón", [mask(".#.#.", "#####", "#####", ".###.", "..#..")]),
  P("christmasTree", "shapes", "Christmas Tree", "Árbol de Navidad", [mask("..#..", ".###.", "#####", "..#..", ".###.")]),
  P("airplane", "shapes", "Airplane", "Avión", [mask("..#..", "#####", "..#..", "..#..", ".###.")]),
  P("hourglass", "shapes", "Hourglass", "Reloj de Arena", [mask("#####", ".###.", "..#..", ".###.", "#####")]),
  P("bowTie", "shapes", "Bow Tie", "Pajarita", [mask("#...#", "##.##", "#####", "##.##", "#...#")]),
  P("umbrella", "shapes", "Umbrella", "Paraguas", [mask(".###.", "#####", "..#..", "..#..", ".##..")]),
  P("champagneGlass", "shapes", "Champagne Glass", "Copa de Champán", [mask("#####", ".###.", "..#..", "..#..", ".###.")]),
  P("sputnik", "shapes", "Sputnik", "Sputnik", [mask("#...#", ".###.", ".###.", ".###.", "#...#")]),
  P("numberSign", "shapes", "Number Sign", "Almohadilla", [mask(".#.#.", "#####", ".#.#.", "#####", ".#.#.")], { hint: { en: "The # sign", es: "El signo #" } }),
  P("bullseye", "shapes", "Bullseye", "Diana", [mask("#####", "#...#", "#.#.#", "#...#", "#####")]),

  // Letters & numbers
  P("letterB", "letters", "Letter B", "Letra B", [mask("####.", "#...#", "####.", "#...#", "####.")]),
  P("letterI", "letters", "Letter I", "Letra I", [mask("#####", "..#..", "..#..", "..#..", "#####")]),
  P("letterN", "letters", "Letter N", "Letra N", [mask("#...#", "##..#", "#.#.#", "#..##", "#...#")]),
  P("letterG", "letters", "Letter G", "Letra G", [mask("#####", "#....", "#.###", "#...#", "#####")]),
  P("letterO", "letters", "Letter O", "Letra O", [mask("#####", "#...#", "#...#", "#...#", "#####")]),
  P("letterC", "letters", "Letter C", "Letra C", [mask("#####", "#....", "#....", "#....", "#####")]),
  P("letterE", "letters", "Letter E", "Letra E", [mask("#####", "#....", "#####", "#....", "#####")]),
  P("letterH", "letters", "Letter H", "Letra H", [mask("#...#", "#...#", "#####", "#...#", "#...#")]),
  P("letterL", "letters", "Letter L", "Letra L", [mask("#....", "#....", "#....", "#....", "#####")]),
  P("letterT", "letters", "Letter T", "Letra T", [mask("#####", "..#..", "..#..", "..#..", "..#..")]),
  P("letterU", "letters", "Letter U", "Letra U", [mask("#...#", "#...#", "#...#", "#...#", "#####")]),
  P("letterY", "letters", "Letter Y", "Letra Y", [mask("#...#", ".#.#.", "..#..", "..#..", "..#..")]),
  P("letterZ", "letters", "Letter Z", "Letra Z", [mask("#####", "...#.", "..#..", ".#...", "#####")]),
  P("number7", "letters", "Number 7", "Número 7", [mask("#####", "...#.", "..#..", ".#...", "#....")]),

  // Crazy: any rotation counts
  P("crazyL", "crazy", "Crazy L", "L Loca", crazy(mask("#....", "#....", "#....", "#....", "#####")), { hint: { en: "Any way round", es: "En cualquier posición" } }),
  P("crazyT", "crazy", "Crazy T", "T Loca", crazy(mask("#####", "..#..", "..#..", "..#..", "..#..")), { hint: { en: "Any way round", es: "En cualquier posición" } }),
  P("crazyKite", "crazy", "Crazy Kite", "Cometa Loca", crazy(mask("###..", "###..", "###..", "...#.", "....#")), { hint: { en: "Any corner", es: "En cualquier esquina" } }),
  P("crazyArrow", "crazy", "Crazy Arrow", "Flecha Loca", crazy(mask("..###", "...##", "..#.#", ".#...", "#....")), { hint: { en: "Any corner", es: "En cualquier esquina" } }),
  P("crazyPyramid", "crazy", "Crazy Pyramid", "Pirámide Loca", crazy(mask(".....", ".....", "..#..", ".###.", "#####")), { hint: { en: "Any side", es: "En cualquier lado" } }),
  P("crazyU", "crazy", "Crazy U", "U Loca", crazy(mask("#...#", "#...#", "#...#", "#...#", "#####")), { hint: { en: "Any way round", es: "En cualquier posición" } }),
];

export const LIBRARY_BY_ID = Object.fromEntries(LIBRARY.map((p) => [p.id, p]));

export const TOTAL_BALLS = 75;
export const DEFAULT_STAGES = ["anyLine", "fullCard"];

// Column letter for a number (B 1–15, I 16–30, N 31–45, G 46–60, O 61–75).
export function letterFor(n) {
  return BINGO_LETTERS[Math.floor((n - 1) / 15)];
}
