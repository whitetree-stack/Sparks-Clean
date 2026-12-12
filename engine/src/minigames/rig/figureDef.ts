import { EMOTIONS, STANCES, type FigureArt, type FigureDef, type Stance } from "./figure";
import type { Img } from "./spider";

/**
 * Measurements for the story figures' sheets (drops/creatures/<who>_heads.png, <who>_heads_down.png (the same heads
 * with lowered eyes, optional) and <who>_<outfit>_stances_1/_2.png,
 * cut by `npm run creatures`). Points are in each cut picture's own pixels. A regenerated sheet needs measuring again.
 */
export const figureDefs: Record<string, FigureDef> = {
  tristan_armor: {
    // The bodies end in a long bare neck; `neck` is the middle of its flat top. Each body is scaled so that point stands
    // the same height above the feet in every stance (the second sheet drew him about 1.6% taller), so his head
    // doesn't rise and fall between poses. `foot.x` sits on the belt buckle.
    bodies: {
      relaxed: { foot: { x: 195, y: 862 }, neck: { x: 145, y: 13 } },
      hips: { foot: { x: 275, y: 862 }, neck: { x: 222, y: 13 } },
      cheer: { foot: { x: 253, y: 1003 }, neck: { x: 180, y: 153 }, scale: 849 / 850 },
      shrug: { foot: { x: 312, y: 875 }, neck: { x: 249, y: 13 }, scale: 849 / 862 },
      startled: { foot: { x: 235, y: 876 }, neck: { x: 148, y: 13 }, scale: 849 / 863 },
      crossed: { foot: { x: 218, y: 878 }, neck: { x: 133, y: 13 }, scale: 849 / 865 },
    },
    // The heads have no neck. `neck` is the point inside the head, behind the jaw, that sits on the body's neck top:
    // deep enough that the jaw hides the neck's flat top at any tilt. Drawn 27% bigger than the bodies call for
    // (Ryan: a child's proportions).
    head: { scale: 1.08, neck: { x: 155, y: 226 }, eyes: { x: 205, y: 139 } },
    blinks: ["neutral"],
    fallback: "relaxed",
  },
};

/** Which sheet holds which stance. */
const SHEET: Record<Stance, 1 | 2> = { relaxed: 1, hips: 1, cheer: 1, shrug: 2, startled: 2, crossed: 2 };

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
  const set = (pics: (Img | null)[]) => Object.fromEntries(faces.map((f, i) => [f, pics[i]!])) as FigureArt["heads"];
  const art: FigureArt = {
    heads: set(heads),
    headsDown: down.every(Boolean) ? set(down) : null,
    bodies: Object.fromEntries(STANCES.flatMap((s, i) => (bodies[i] ? [[s, bodies[i]!]] : []))),
  };
  if (!art.bodies[def.fallback]) return null;
  return { art, def };
}
