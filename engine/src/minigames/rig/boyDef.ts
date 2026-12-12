import { standInBoy, type BoyArt, type BoyDef, type Vec, type Who } from "./boy";
import type { Img } from "./spider";

/**
 * Measurements for the boys' back-view parts sheets (drops/creatures/<who>_back.png, cut by `npm run creatures`).
 * Points are in each cut part's own pixels. The sheet draws its loose parts at different sizes (the head bigger than
 * the torso, the limbs smaller), so `resize` evens them out against the torso before the rig sees them; the sizes
 * were matched to the whole-figure reference in the sheet's first cell. A regenerated sheet needs measuring again.
 */
type Part = keyof BoyArt;
interface SheetDef extends BoyDef { resize: Partial<Record<Part, number>> }

const tristan: SheetDef = {
  scale: 1,
  resize: { head: 0.9, headTurn: 0.9, hips: 0.9, upperArm: 0.74, forearmOpen: 0.69, forearmGrip: 0.69, thigh: 0.72, shin: 0.74, tool: 0.66 },
  head: { neck: { x: 140, y: 296 } },
  headTurn: { neck: { x: 146, y: 298 } },
  torso: { neck: { x: 100, y: 22 }, waist: { x: 100, y: 246 }, shoulder: { x: 172, y: 66 } },
  hips: { waist: { x: 126, y: 14 }, hip: { x: 168, y: 118 } },
  upperArm: { a: { x: 74, y: 62 }, b: { x: 78, y: 276 } },
  forearmOpen: { a: { x: 55, y: 18 }, b: { x: 58, y: 252 } },
  forearmGrip: { a: { x: 55, y: 18 }, b: { x: 58, y: 248 } },
  thigh: { a: { x: 74, y: 18 }, b: { x: 74, y: 282 } },
  shin: { a: { x: 66, y: 16 }, b: { x: 62, y: 292 } },
  tool: { grip: { x: 62, y: 222 }, tip: { x: 62, y: 52 }, hangs: false },
};

const henry: SheetDef = {
  scale: 1,
  resize: { head: 1.1, headTurn: 1.1, hips: 0.98, upperArm: 0.72, forearmOpen: 0.75, forearmGrip: 0.75, thigh: 0.78, shin: 0.86, tool: 0.85 },
  head: { neck: { x: 130, y: 254 } },
  headTurn: { neck: { x: 134, y: 256 } },
  torso: { neck: { x: 94, y: 14 }, waist: { x: 94, y: 214 }, shoulder: { x: 160, y: 54 } },
  hips: { waist: { x: 113, y: 12 }, hip: { x: 152, y: 108 } },
  upperArm: { a: { x: 75, y: 56 }, b: { x: 75, y: 266 } },
  forearmOpen: { a: { x: 50, y: 16 }, b: { x: 52, y: 214 } },
  forearmGrip: { a: { x: 52, y: 16 }, b: { x: 55, y: 204 } },
  thigh: { a: { x: 73, y: 16 }, b: { x: 73, y: 248 } },
  shin: { a: { x: 65, y: 16 }, b: { x: 62, y: 270 } },
  tool: { grip: { x: 82, y: 12 }, tip: { x: 82, y: 196 }, hangs: true },
};

export const boyDefs: Partial<Record<Who, SheetDef>> = { tristan, henry };

const PART_FILES: Record<Part, string> = {
  head: "head", headTurn: "head_turn", torso: "torso", hips: "hips", upperArm: "upper_arm", forearmOpen: "forearm_open",
  forearmGrip: "forearm_grip", thigh: "thigh", shin: "shin", tool: "tool",
};

/** Which def entry measures which picture. */
const DEF_OF: Record<Part, Exclude<keyof BoyDef, "scale">> = {
  head: "head", headTurn: "headTurn", torso: "torso", hips: "hips", upperArm: "upperArm", forearmOpen: "forearmOpen",
  forearmGrip: "forearmGrip", thigh: "thigh", shin: "shin", tool: "tool",
};

function resized(img: Img, k: number): Img {
  if (k === 1) return img;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const scalePoints = <T extends object>(o: T, k: number): T =>
  Object.fromEntries(Object.entries(o).map(([key, v]) => [key, typeof v === "object" && v && "x" in v ? { x: (v as Vec).x * k, y: (v as Vec).y * k } : v])) as T;

/** A boy's parts: the cut parts sheet with its measurements when both exist, else painted stand-ins. */
export async function loadBoy(image: (name: string) => Promise<Img | null>, who: Who): Promise<{ art: BoyArt; def: BoyDef }> {
  const sheet = boyDefs[who];
  if (sheet) {
    const parts = Object.keys(PART_FILES) as Part[];
    const pics = await Promise.all(parts.map((p) => image(`creatures/${who}_back/${PART_FILES[p]}`)));
    if (pics.every(Boolean)) {
      const art = {} as BoyArt;
      const def: BoyDef = { ...sheet };
      parts.forEach((p, i) => {
        const k = sheet.resize[p] ?? 1;
        art[p] = resized(pics[i]!, k);
        // head and headTurn, the two forearms: each picture has its own entry, so each is scaled once
        (def as unknown as Record<string, object>)[DEF_OF[p]] = scalePoints(sheet[DEF_OF[p]] as object, k);
      });
      return { art, def };
    }
  }
  return standInBoy(who);
}
