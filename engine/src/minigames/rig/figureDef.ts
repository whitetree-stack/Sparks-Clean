import { EMOTIONS, STANCES, type FigureArt, type FigureDef, type Stance } from "./figure";
import type { Img } from "./spider";

/**
 * Measurements for the story figures' sheets (drops/creatures/<who>_heads.png, <who>_heads_down.png (the same heads
 * with lowered eyes, optional) and <who>_<outfit>_stances_1/_2.png,
 * cut by `npm run creatures`). Points are in each cut picture's own pixels. A regenerated sheet needs measuring again.
 */
export const figureDefs: Record<string, FigureDef> = {
  tristan_armor: {
    // Each body is scaled so the neck stands the same height above the feet in every stance (the second sheet drew
    // him about 4% taller, the wide cheering stance a little shorter), so his head doesn't rise and fall between poses.
    bodies: {
      relaxed: { foot: { x: 181, y: 811 }, neck: { x: 135, y: 42 } },
      hips: { foot: { x: 256, y: 810 }, neck: { x: 206, y: 42 } },
      cheer: { foot: { x: 245, y: 979 }, neck: { x: 179, y: 222 }, scale: 769 / 757 },
      shrug: { foot: { x: 312, y: 845 }, neck: { x: 244, y: 43 }, scale: 769 / 802 },
      startled: { foot: { x: 235, y: 842 }, neck: { x: 131, y: 43 }, lean: -4, scale: 769 / 799 },
      crossed: { foot: { x: 204, y: 844 }, neck: { x: 131, y: 43 }, scale: 769 / 801 },
    },
    // The head is drawn 27% bigger than the neck stubs call for (Ryan: a child's proportions), so its neck is
    // narrowed back to the stubs' width (about 55 px against 69 x 1.08).
    head: { scale: 1.08, neck: { x: 158, y: 288 }, eyes: { x: 205, y: 140 }, taper: { top: 250, to: 0.76 } },
    blinks: ["neutral"],
    fallback: "relaxed",
  },
};

/** Which sheet holds which stance. */
const SHEET: Record<Stance, 1 | 2> = { relaxed: 1, hips: 1, cheer: 1, shrug: 2, startled: 2, crossed: 2 };

/**
 * The head picture ready to draw: its neck narrowed below the jaw (easing in over a few rows) when the def asks, and
 * the bottom of the neck faded out, so it sinks into the collar instead of ending in a line.
 */
function feathered(img: Img, head: FigureDef["head"], px = 18): Img {
  const neckY = head.neck.y;
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const t = head.taper;
  if (!t) g.drawImage(img, 0, 0);
  else {
    const cx = head.neck.x, ease = 14;
    g.drawImage(img, 0, 0, img.width, t.top, 0, 0, img.width, t.top);
    for (let y = t.top; y < img.height; y++) {
      const k = 1 + (t.to - 1) * Math.min(1, (y - t.top) / ease);
      g.drawImage(img, 0, y, img.width, 1, cx * (1 - k), y, img.width * k, 1);
    }
  }
  g.globalCompositeOperation = "destination-out";
  const grad = g.createLinearGradient(0, neckY - px, 0, neckY);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = grad;
  g.fillRect(0, neckY - px, img.width, img.height - neckY + px);
  return c;
}

/** A character in one outfit: every head, and the stances that are drawn and measured. Null without the fallback stance. */
export async function loadFigure(image: (name: string) => Promise<Img | null>, who: string, outfit: string): Promise<{ art: FigureArt; def: FigureDef } | null> {
  const def = figureDefs[`${who}_${outfit}`];
  if (!def) return null;
  const faces = [...EMOTIONS, "blink"] as const;
  const [heads, down, bodies] = await Promise.all([
    Promise.all(faces.map((f) => image(`creatures/${who}_heads/${f}`))),
    Promise.all(faces.map((f) => image(`creatures/${who}_heads_down/${f}`))),
    Promise.all(STANCES.map((s) => (def.bodies[s] ? image(`creatures/${who}_${outfit}_stances_${SHEET[s]}/${s}`) : Promise.resolve(null)))),
  ]);
  if (heads.some((h) => !h)) return null;
  const set = (pics: (Img | null)[]) => Object.fromEntries(faces.map((f, i) => [f, feathered(pics[i]!, def.head)])) as FigureArt["heads"];
  const art: FigureArt = {
    heads: set(heads),
    headsDown: down.every(Boolean) ? set(down) : null,
    bodies: Object.fromEntries(STANCES.flatMap((s, i) => (bodies[i] ? [[s, bodies[i]!]] : []))),
  };
  if (!art.bodies[def.fallback]) return null;
  return { art, def };
}
