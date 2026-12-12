import { EMOTIONS, type FarHand, type FigureArt, type FigureDef, type Hand } from "./figure";
import type { Img } from "./spider";

/**
 * Measurements for the story rigs' parts sheets (drops/creatures/<who>_heads.png and <who>_<outfit>_body.png, cut by
 * `npm run creatures`). Points are in each cut part's own pixels; each part's `scale` sizes it against the torso,
 * because the sheet draws its pieces at different sizes. A regenerated sheet needs measuring again.
 */
export const figureDefs: Record<string, FigureDef> = {
  tristan_armor: {
    torso: { belt: { x: 150, y: 262 }, neck: { x: 150, y: 36 }, shoulder: { x: 70, y: 122 }, farShoulder: { x: 250, y: 112 } },
    pauldron: { at: { x: 2, y: 30 } },
    legs: { scale: 1.06, top: { x: 110, y: 6 }, foot: { x: 112, y: 352 } },
    head: { scale: 0.85, neck: { x: 158, y: 288 } },
    upperArm: { scale: 0.9, shoulder: { x: 85, y: 165 }, elbow: { x: 85, y: 294 } },
    farUpperArm: { scale: 0.86, shoulder: { x: 86, y: 165 }, elbow: { x: 86, y: 294 } },
    forearm: {
      scale: 0.74,
      elbow: { open: { x: 61, y: 34 }, fist: { x: 63, y: 34 }, point: { x: 68, y: 34 }, palm: { x: 68, y: 34 }, up: { x: 62, y: 34 } },
    },
    farForearm: { scale: 0.72, elbow: { open: { x: 55, y: 34 }, fist: { x: 57, y: 34 }, palm: { x: 54, y: 34 } } },
    blinks: ["neutral"],
  },
};

const HANDS: Record<Hand, string> = { open: "forearm", fist: "forearm_fist", point: "forearm_point", palm: "forearm_palm", up: "forearm_up" };
const FAR_HANDS: Record<FarHand, string> = { open: "far_forearm", fist: "far_forearm_fist", palm: "far_forearm_palm" };

/** The head picture with the bottom of its neck faded out, so it sinks into the collar instead of ending in a line. */
function feathered(img: Img, neckY: number, px = 18): Img {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "destination-out";
  const grad = g.createLinearGradient(0, neckY - px, 0, neckY);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = grad;
  g.fillRect(0, neckY - px, img.width, img.height - neckY + px);
  return c;
}

/** A character's parts in one outfit, or null while any picture is missing. */
export async function loadFigure(image: (name: string) => Promise<Img | null>, who: string, outfit: string): Promise<{ art: FigureArt; def: FigureDef } | null> {
  const def = figureDefs[`${who}_${outfit}`];
  if (!def) return null;
  const body = (n: string) => image(`creatures/${who}_${outfit}_body/${n}`);
  const head = (n: string) => image(`creatures/${who}_heads/${n}`);
  const faces = [...EMOTIONS, "blink"] as const;
  const [heads, parts, near, far] = await Promise.all([
    Promise.all(faces.map(head)),
    Promise.all(["torso", "legs", "near_pauldron", "upper_arm", "far_upper_arm"].map(body)),
    Promise.all(Object.values(HANDS).map(body)),
    Promise.all(Object.values(FAR_HANDS).map(body)),
  ]);
  const [torso, legs, pauldron, upperArm, farUpperArm] = parts;
  if (heads.some((h) => !h) || !torso || !legs || !upperArm || !farUpperArm || near.some((x) => !x) || far.some((x) => !x)) return null;
  const art: FigureArt = {
    heads: Object.fromEntries(faces.map((f, i) => [f, feathered(heads[i]!, def.head.neck.y)])) as FigureArt["heads"],
    torso, legs, pauldron, upperArm, farUpperArm,
    forearm: Object.fromEntries(Object.keys(HANDS).map((h, i) => [h, near[i]!])) as FigureArt["forearm"],
    farForearm: Object.fromEntries(Object.keys(FAR_HANDS).map((h, i) => [h, far[i]!])) as FigureArt["farForearm"],
  };
  return { art, def };
}
