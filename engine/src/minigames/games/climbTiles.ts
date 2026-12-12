// The Climb's trunk interior built from Ryan's pixel tile sheets (drops/minigames/climb/tiles_back.png and
// tiles_main.png, 16 px grid). Everything is cut and laid out in art pixels, then blown up 3x with no smoothing so
// the pixels stay square. If the sheets aren't there, the game keeps its painted interior.

import { canvas, rand, W, type Img } from "../framework/draw";

/** Screen pixels per art pixel. */
export const PX = 3;

export interface TileArt {
  /** The wall behind the holds: W wide, repeats every `wall.height` px going up. */
  wall: HTMLCanvasElement;
  /** Handhold looks; `cracked[i]` is `holds[i]` about to give way. Each is drawn centred, its top `holdTop` above the hold's line. */
  holds: HTMLCanvasElement[];
  cracked: HTMLCanvasElement[];
  /** What is left of a hold that broke off. */
  broken: HTMLCanvasElement;
  holdTop: number;
  /** The scaffold plank across the trunk at the rest ring, and the rock shelf at the top. */
  ring: HTMLCanvasElement;
  ledge: HTMLCanvasElement;
}

// Where things are on the sheets (art pixels).
type Box = [x: number, y: number, w: number, h: number];
const BACK = {
  panels: [464, 0, 96, 336] as Box, // 7 rows of cobble panels framed in iron: plain, plain, plain, red sigil, plain, cross-braced, plain
  fill: [272, 224, 32, 32] as Box, // solid dark rock
  vine: [368, 528, 16, 96] as Box,
  girder: [400, 560, 128, 64] as Box,
  chain: [400, 528, 112, 16] as Box,
};
const MAIN = {
  ledge: [33, 48, 62, 18] as Box, // a small rock shelf
  bracket: [464, 158, 48, 34] as Box, // a plank on a wooden bracket
  rockSide: [587, 0, 42, 96] as Box, // a column of rock, rough on both sides
  shelf: [672, 43, 112, 42] as Box, // a long rock shelf
  plank: [528, 142, 160, 11] as Box,
};

function cut(img: Img, [x, y, w, h]: Box, flip = false): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  g.drawImage(img as CanvasImageSource, x, y, w, h, 0, 0, w, h);
  return c;
}

/** Blows an art-pixel canvas up to screen size, pixels kept square. */
function up(c: HTMLCanvasElement, s = PX): HTMLCanvasElement {
  const out = canvas(c.width * s, c.height * s);
  const g = out.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, out.width, out.height);
  return out;
}

/** Dark crack lines, one art pixel wide, with a pale lip on one side, wandering down through a hold. */
function crack(c: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const out = canvas(c.width, c.height);
  const g = out.getContext("2d")!;
  g.drawImage(c, 0, 0);
  g.globalCompositeOperation = "source-atop";
  let r = seed * 9301 + 49297;
  const next = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (const start of [0.3, 0.68]) {
    let x = Math.round(c.width * (start + (next() - 0.5) * 0.1));
    for (let y = 0; y < c.height; y++) {
      g.fillStyle = "#0b0709";
      g.fillRect(x, y, 1, 1);
      g.fillStyle = "rgba(230,190,170,0.5)";
      g.fillRect(x + 1, y, 1, 1);
      if (next() < 0.45) x += next() < 0.5 ? -1 : 1;
    }
  }
  return out;
}

export function buildTiles(back: Img, main: Img): TileArt {
  // --- the wall ---
  const aw = Math.ceil(W / PX), ah = 7 * 48 + 48; // 8 panel rows, so it repeats seamlessly
  const art = canvas(aw, ah);
  const g = art.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const fill = cut(back, BACK.fill);
  for (let y = 0; y < ah; y += fill.height) for (let x = 0; x < aw; x += fill.width) g.drawImage(fill, x, y);
  // cobble panels down the middle of the trunk, behind the three columns of holds
  const mid = Math.round(aw / 2), pairs = 4, left = mid - (pairs * 96) / 2;
  const weights = [3, 3, 3, 0.5, 3, 1, 3];
  const pickRow = () => {
    let t = rand(0, weights.reduce((a, b) => a + b));
    for (const [i, w] of weights.entries()) if ((t -= w) <= 0) return i;
    return 0;
  };
  for (let row = 0; row < ah / 48; row++) {
    for (let p = 0; p < pairs; p++) {
      const v = pickRow();
      g.drawImage(back as CanvasImageSource, BACK.panels[0], BACK.panels[1] + v * 48, 96, 48, left + p * 96, row * 48, 96, 48);
    }
  }
  // rough rock where the panels meet the trunk's sides
  const side = cut(main, MAIN.rockSide), sideR = cut(main, MAIN.rockSide, true);
  for (let y = 0; y < ah; y += side.height) {
    g.drawImage(side, left - side.width + 10, y);
    g.drawImage(sideR, left + pairs * 96 - 10, y);
  }
  // old scaffolding, vines and chains left on the wall, drawn twice where they cross the seam so it still tiles
  const vine = cut(back, BACK.vine), girder = cut(back, BACK.girder), chain = cut(back, BACK.chain);
  const put = (c: HTMLCanvasElement, x: number, y: number) => {
    for (const oy of [-ah, 0, ah]) g.drawImage(c, Math.round(x), Math.round(y + oy));
  };
  for (let p = 0; p <= pairs; p++) if (Math.random() < 0.7) put(vine, left + p * 96 - 8, rand(0, ah));
  for (let i = 0; i < 2; i++) put(girder, left + Math.floor(rand(0, pairs)) * 96 - 16, rand(0, ah));
  put(chain, left + rand(0, pairs * 96 - 112), rand(0, ah));
  // a little darker than the sheet, so the holds stand out in front
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(6,4,8,0.28)";
  g.fillRect(0, 0, aw, ah);

  // --- holds ---
  const ledge = cut(main, MAIN.ledge), ledgeF = cut(main, MAIN.ledge, true), bracket = cut(main, MAIN.bracket);
  const holds = [ledge, ledgeF, bracket];
  const cracked = holds.map((h, i) => crack(h, i + 1));
  // broken: the plank has snapped off its bracket; only the bracket is left, in shadow
  const broken = canvas(bracket.width, bracket.height);
  {
    const b = broken.getContext("2d")!;
    b.drawImage(bracket, 0, 6, bracket.width, bracket.height - 6, 0, 6, bracket.width, bracket.height - 6);
    b.fillStyle = "#0b0709"; // the splintered stub of the plank
    for (const [x, w] of [[6, 5], [14, 3], [30, 4], [37, 5]]) b.fillRect(x, 4 + (x % 3), w, 2);
    b.globalCompositeOperation = "source-atop";
    b.fillStyle = "rgba(0,0,0,0.4)";
    b.fillRect(0, 0, broken.width, broken.height);
  }

  // --- the rest ring: a scaffold plank across the trunk on three brackets ---
  const plank = cut(main, MAIN.plank);
  const ringArt = canvas(334, plank.height + bracket.height);
  {
    const r = ringArt.getContext("2d")!;
    r.imageSmoothingEnabled = false;
    for (const x of [20, 143, 266]) r.drawImage(bracket, 0, 6, bracket.width, bracket.height - 6, x, plank.height, bracket.width, bracket.height - 6);
    r.drawImage(plank, 7, 0);
    r.drawImage(plank, 167, 0);
  }

  // --- the shelf at the top of the stretch ---
  const shelf = cut(main, MAIN.shelf);
  const ledgeArt = canvas(shelf.width * 4 - 12, shelf.height);
  {
    const l = ledgeArt.getContext("2d")!;
    for (let i = 0; i < 4; i++) l.drawImage(shelf, i * (shelf.width - 4), 0);
  }

  return {
    wall: up(art),
    holds: holds.map((h) => up(h)),
    cracked: cracked.map((h) => up(h)),
    broken: up(broken),
    holdTop: 14,
    ring: up(ringArt),
    ledge: up(ledgeArt),
  };
}
