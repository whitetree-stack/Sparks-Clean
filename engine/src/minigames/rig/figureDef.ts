import { BOYS, familyKit, type FigureArt, type FigureDef, type Kit, type Vec } from "./figure";
import type { Img } from "./spider";

/**
 * Everyone else's heads and bodies, as the art prompts ask for them (Character figures: art prompts, 2026-12-15).
 * A character becomes a figure once its sheets are cut and measured into `figureDefs`.
 */
const ADULT = familyKit(["relaxed", "presenting", "proud", "shrug", "waving", "crossed"],
  { proud: "proud", cheering: "waving", skeptical: "crossed", frustrated: "crossed", angry: "crossed" },
  { presenting: "presenting", shrug: "shrug", waving: "waving", "arms-crossed": "crossed" });
export const kits: Record<string, Kit> = {
  pipwick: familyKit(["relaxed", "proud", "excited", "nervous", "presenting", "offended"],
    { proud: "proud", excited: "excited", cheering: "excited", nervous: "nervous", worried: "nervous", frustrated: "offended", angry: "offended" },
    { presenting: "presenting" }),
  mom: ADULT, dad: ADULT, gmom: ADULT, kayla: ADULT, ryan: ADULT,
  bedimurk: familyKit(["relaxed", "pointing", "powerful", "defeated", "crossed", "startled"],
    { sad: "defeated", surprised: "startled", nervous: "startled", skeptical: "crossed", frustrated: "crossed", angry: "crossed" },
    { pointing: "pointing", powerful: "powerful", defeated: "defeated", "arms-crossed": "crossed" }),
  logan: familyKit(["relaxed", "cheering", "waving", "shy", "zooming", "offering"],
    { cheering: "cheering", excited: "zooming", nervous: "shy", worried: "shy" },
    { waving: "waving", offering: "offering", zooming: "zooming", reaching: "offering" }),
};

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
    // the jaw comes well down over the neck (Ryan: the head sat too high), so it also hides the neck's flat top at any
    // tilt. Drawn 27% bigger than the bodies call for (Ryan: a child's proportions). The lowered-eyes sheet (redrawn
    // 2026-12-15 with his eyes fully open) drew the heads about 2.6% bigger, hence the two scales.
    head: { scale: 1.16, neck: { x: 146, y: 195 }, eyes: { x: 190, y: 138 } },
    headDown: { scale: 1.13, neck: { x: 152, y: 197 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: BOYS,
  },
  henry_armor: {
    // Same recipe as Tristan. Henry's sheet drew the first two bodies a little taller than the rest (about 2.5%), and
    // `foot.x` sits on the belt buckle. His lantern hangs from his belt, so it is part of each body.
    bodies: {
      relaxed: { foot: { x: 208, y: 719 }, neck: { x: 163, y: 12 } },
      hips: { foot: { x: 258, y: 719 }, neck: { x: 205, y: 12 } },
      // His raised fist is the far arm, and his big head would hide it, so the arm is drawn over the head.
      cheer: {
        foot: { x: 244, y: 849 }, neck: { x: 203, y: 159 }, scale: 707 / 690,
        // The raised arm and its pauldron, traced along the pauldron's rim where it meets the collar.
        front: [
          { x: 0, y: 0 }, { x: 170, y: 0 }, { x: 170, y: 186 }, { x: 173, y: 189 }, { x: 176, y: 191 }, { x: 173, y: 194 },
          { x: 175, y: 197 }, { x: 176, y: 200 }, { x: 178, y: 203 }, { x: 179, y: 206 }, { x: 180, y: 209 }, { x: 181, y: 212 },
          { x: 182, y: 215 }, { x: 184, y: 218 }, { x: 183, y: 222 }, { x: 183, y: 233 }, { x: 181, y: 236 }, { x: 180, y: 239 },
          { x: 178, y: 242 }, { x: 174, y: 245 }, { x: 166, y: 250 }, { x: 160, y: 264 }, { x: 0, y: 264 },
        ],
      },
      shrug: { foot: { x: 315, y: 704 }, neck: { x: 262, y: 13 }, scale: 707 / 691 },
      startled: { foot: { x: 239, y: 704 }, neck: { x: 155, y: 13 }, scale: 707 / 691 },
      crossed: { foot: { x: 222, y: 699 }, neck: { x: 163, y: 12 }, scale: 707 / 687 },
    },
    // Scaled so his head comes out as big on screen as Tristan's while he stands at 0.82 of his height (Ryan's
    // earlier call for the stills), which gives him a younger boy's proportions. The lowered-eyes sheet drew the heads
    // about 1.4% bigger.
    head: { scale: 1.0, neck: { x: 180, y: 242 }, eyes: { x: 200, y: 174 } },
    headDown: { scale: 0.986, neck: { x: 182, y: 244 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: BOYS,
  },
  pipwick_everyday: {
    // Same recipe. `foot.x` is the gap between his legs (he wears no belt). The proud and excited bodies were drawn
    // about 1% taller. His talking heads came on a background and are cut out with these heads (tools/lib/talk.mjs).
    bodies: {
      relaxed: { foot: { x: 216, y: 679 }, neck: { x: 216, y: 81 } },
      proud: { foot: { x: 224, y: 678 }, neck: { x: 228, y: 76 }, scale: 598 / 602 },
      excited: { foot: { x: 263, y: 678 }, neck: { x: 267, y: 74 }, scale: 598 / 604 },
      // The second sheet drew him about 6% taller.
      nervous: { foot: { x: 195, y: 645 }, neck: { x: 222, y: 10 }, scale: 598 / 635 },
      presenting: { foot: { x: 199, y: 644 }, neck: { x: 206, y: 8 }, scale: 598 / 636 },
      offended: { foot: { x: 237, y: 644 }, neck: { x: 240, y: 14 }, scale: 598 / 630 },
    },
    // His head sits low on his shoulders, as in his stills, so the neck point is high in the head and his jaw comes
    // down to the collar.
    head: { scale: 1.2, neck: { x: 185, y: 132 }, eyes: { x: 250, y: 88 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.pipwick,
  },
  dad_everyday: {
    // Same recipe; `foot.x` is the gap between his legs. The second sheet drew him about 0.5% taller.
    bodies: {
      relaxed: { foot: { x: 175, y: 816 }, neck: { x: 180, y: 11 } },
      presenting: { foot: { x: 182, y: 816 }, neck: { x: 176, y: 12 }, scale: 805 / 804 },
      proud: { foot: { x: 221, y: 816 }, neck: { x: 215, y: 12 }, scale: 805 / 804 },
      shrug: { foot: { x: 241, y: 821 }, neck: { x: 239, y: 12 }, scale: 805 / 809 },
      waving: { foot: { x: 178, y: 820 }, neck: { x: 169, y: 12 }, scale: 805 / 808 },
      crossed: { foot: { x: 140, y: 821 }, neck: { x: 131, y: 12 }, scale: 805 / 809 },
    },
    // A grown-up's head: about a sixth of his height.
    head: { scale: 0.69, neck: { x: 116, y: 186 }, eyes: { x: 175, y: 105 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.dad,
  },
  gmom_everyday: {
    // Her stances were drawn facing left and are flipped when cut (tools/creatures.json). Her gown hides her legs, so
    // `foot.x` sits under the neck. Her heads come in two sheets of eight, drawn big (512 x 680 cells).
    bodies: {
      relaxed: { foot: { x: 241, y: 883 }, neck: { x: 241, y: 9 } },
      presenting: { foot: { x: 259, y: 883 }, neck: { x: 259, y: 9 } },
      proud: { foot: { x: 249, y: 883 }, neck: { x: 249, y: 9 } },
      shrug: { foot: { x: 253, y: 889 }, neck: { x: 253, y: 10 }, scale: 874 / 879 },
      waving: { foot: { x: 248, y: 889 }, neck: { x: 248, y: 11 }, scale: 874 / 878 },
      crossed: { foot: { x: 257, y: 889 }, neck: { x: 257, y: 12 }, scale: 874 / 877 },
    },
    head: { scale: 0.34, neck: { x: 292, y: 368 }, eyes: { x: 370, y: 300 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.gmom,
  },
  mom_everyday: {
    // Her gown hides her legs, so `foot.x` sits under the neck. Her heads come in two sheets of eight, with her long
    // hair: what hangs under her jaw is drawn behind the neck (`hair`), the rest over her shoulders.
    bodies: {
      relaxed: { foot: { x: 197, y: 937 }, neck: { x: 197, y: 10 } },
      presenting: { foot: { x: 188, y: 935 }, neck: { x: 188, y: 9 }, scale: 927 / 926 },
      proud: { foot: { x: 201, y: 936 }, neck: { x: 201, y: 12 }, scale: 927 / 924 },
      shrug: { foot: { x: 213, y: 933 }, neck: { x: 213, y: 10 }, scale: 927 / 923 },
      waving: { foot: { x: 193, y: 933 }, neck: { x: 193, y: 10 }, scale: 927 / 923 },
      crossed: { foot: { x: 195, y: 934 }, neck: { x: 195, y: 11 }, scale: 927 / 923 },
    },
    head: { scale: 0.41, neck: { x: 283, y: 273 }, eyes: { x: 360, y: 230 } },
    hair: {
      behind: [{ x: 218, y: 372 }, { x: 240, y: 394 }, { x: 290, y: 420 }, { x: 340, y: 430 }, { x: 382, y: 430 },
        { x: 412, y: 414 }, { x: 440, y: 392 }, { x: 452, y: 680 }, { x: 180, y: 680 }],
      behindDown: [{ x: 214, y: 380 }, { x: 240, y: 404 }, { x: 290, y: 430 }, { x: 340, y: 448 }, { x: 385, y: 452 },
        { x: 415, y: 437 }, { x: 450, y: 402 }, { x: 462, y: 680 }, { x: 178, y: 680 }],
      tilt: 0.6,
    },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.mom,
  },
  kayla_everyday: {
    // Like Mom: a gown, so `foot.x` sits under the neck, and long hair behind her neck and over her shoulders. The
    // second stance sheet drew her about 0.8% taller.
    bodies: {
      relaxed: { foot: { x: 178, y: 907 }, neck: { x: 178, y: 15 } },
      presenting: { foot: { x: 189, y: 907 }, neck: { x: 189, y: 15 } },
      proud: { foot: { x: 210, y: 908 }, neck: { x: 210, y: 15 }, scale: 892 / 893 },
      shrug: { foot: { x: 232, y: 909 }, neck: { x: 232, y: 10 }, scale: 892 / 899 },
      waving: { foot: { x: 193, y: 909 }, neck: { x: 193, y: 10 }, scale: 892 / 899 },
      crossed: { foot: { x: 176, y: 909 }, neck: { x: 176, y: 10 }, scale: 892 / 899 },
    },
    head: { scale: 0.48, neck: { x: 290, y: 288 }, eyes: { x: 340, y: 215 } },
    hair: {
      behind: [{ x: 210, y: 325 }, { x: 235, y: 362 }, { x: 280, y: 394 }, { x: 330, y: 410 }, { x: 375, y: 412 },
        { x: 405, y: 394 }, { x: 425, y: 372 }, { x: 440, y: 680 }, { x: 175, y: 680 }],
      behindDown: [{ x: 205, y: 320 }, { x: 240, y: 352 }, { x: 285, y: 387 }, { x: 335, y: 412 }, { x: 380, y: 424 },
        { x: 410, y: 407 }, { x: 428, y: 388 }, { x: 442, y: 680 }, { x: 178, y: 680 }],
      tilt: 0.6,
    },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.kayla,
  },
  ryan_everyday: {
    // Uncle Ryan is the biggest grown-up (story/cast.json gives him more height than Dad), but his head stays the
    // size of the other grown-ups' heads on screen: a smaller head scale makes up for the taller figure. His cloak
    // hides the gap between his legs, so `foot.x` sits under the neck.
    bodies: {
      relaxed: { foot: { x: 208, y: 855 }, neck: { x: 208, y: 10 } },
      presenting: { foot: { x: 199, y: 853 }, neck: { x: 199, y: 9 }, scale: 845 / 844 },
      proud: { foot: { x: 231, y: 854 }, neck: { x: 231, y: 9 } },
      shrug: { foot: { x: 221, y: 853 }, neck: { x: 221, y: 9 }, scale: 845 / 844 },
      waving: { foot: { x: 200, y: 852 }, neck: { x: 200, y: 9 }, scale: 845 / 843 },
      crossed: { foot: { x: 187, y: 853 }, neck: { x: 187, y: 9 }, scale: 845 / 844 },
    },
    head: { scale: 0.7, neck: { x: 118, y: 189 }, eyes: { x: 150, y: 125 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.ryan,
  },
  logan_everyday: {
    // `foot.x` is the gap between his boots. The second sheet drew him about 10% bigger; one scale for the whole sheet
    // keeps the leaning "zooming" pose from growing.
    bodies: {
      relaxed: { foot: { x: 170, y: 826 }, neck: { x: 180, y: 180 } },
      cheering: { foot: { x: 173, y: 827 }, neck: { x: 163, y: 180 } },
      waving: { foot: { x: 188, y: 827 }, neck: { x: 185, y: 180 } },
      shy: { foot: { x: 203, y: 721 }, neck: { x: 201, y: 7 }, scale: 646 / 713 },
      zooming: { foot: { x: 174, y: 719 }, neck: { x: 241, y: 21 }, scale: 646 / 713 },
      offering: { foot: { x: 211, y: 721 }, neck: { x: 213, y: 10 }, scale: 646 / 713 },
    },
    // A toddler's big head, set low so hardly any neck shows.
    head: { scale: 1.05, neck: { x: 125, y: 152 }, eyes: { x: 170, y: 140 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.logan,
  },
  bedimurk_robe: {
    // His robe hides his legs; `foot.x` is the gap between his feet. His tail is part of every body. The second sheet
    // drew him about 3% taller.
    bodies: {
      relaxed: { foot: { x: 226, y: 596 }, neck: { x: 228, y: 7 } },
      pointing: { foot: { x: 154, y: 596 }, neck: { x: 153, y: 7 } },
      powerful: { foot: { x: 212, y: 597 }, neck: { x: 209, y: 10 }, scale: 589 / 587 },
      defeated: { foot: { x: 273, y: 614 }, neck: { x: 311, y: 7 }, scale: 589 / 607 },
      crossed: { foot: { x: 281, y: 614 }, neck: { x: 278, y: 7 }, scale: 589 / 607 },
      startled: { foot: { x: 301, y: 614 }, neck: { x: 282, y: 7 }, scale: 589 / 607 },
    },
    head: { scale: 0.72, neck: { x: 130, y: 172 }, eyes: { x: 215, y: 130 } },
    blinks: ["neutral"],
    fallback: "relaxed",
    kit: kits.bedimurk,
  },
};

/**
 * Henry before Aunt Kayla gives him his lantern ("# wear: henry squire"): the same bodies with the lantern painted out,
 * so the same measurements.
 */
figureDefs.henry_squire = figureDefs.henry_armor;


/** Redraws a head from another sheet so its size and neck point match `to`, and the rig can treat both sets alike. */
function refit(img: Img, from: { scale: number; neck: Vec }, to: { scale: number; neck: Vec }): Img {
  const k = from.scale / to.scale;
  const x = to.neck.x - from.neck.x * k, y = to.neck.y - from.neck.y * k;
  const c = document.createElement("canvas");
  c.width = Math.ceil(Math.max(img.width * k + x, to.neck.x * 2)); c.height = Math.ceil(img.height * k + Math.max(0, y));
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, x, y, img.width * k, img.height * k);
  return c;
}

/** Only the part of a body picture inside the `front` outline, cut cleanly. */
function frontOf(img: Img, outline: Vec[]): Img {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d")!;
  g.beginPath();
  outline.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.clip();
  g.drawImage(img, 0, 0);
  return c;
}

/** A character in one outfit: every head, and the stances that are drawn and measured. Null without the fallback stance. */
export async function loadFigure(image: (name: string) => Promise<Img | null>, who: string, outfit: string): Promise<{ art: FigureArt; def: FigureDef } | null> {
  const def = figureDefs[`${who}_${outfit}`];
  if (!def) return null;
  const faces = [...def.kit.faces, "blink"];
  const stances = def.kit.stances;
  const sheetOf = (i: number) => (i < 3 ? 1 : 2);
  const [heads, down, bodies, headsTalk, downTalk] = await Promise.all([
    Promise.all(faces.map((f) => image(`creatures/${who}_heads/${f}`))),
    Promise.all(faces.map((f) => image(`creatures/${who}_heads_down/${f}`))),
    Promise.all(stances.map((s, i) => (def.bodies[s] ? image(`creatures/${who}_${outfit}_stances_${sheetOf(i)}/${s}`) : Promise.resolve(null)))),
    Promise.all(faces.map((f) => image(`creatures/${who}_heads_talk/${f}`))),
    Promise.all(faces.map((f) => image(`creatures/${who}_heads_down_talk/${f}`))),
  ]);
  if (heads.some((h) => !h)) return null;
  const set = (pics: (Img | null)[], fit = (img: Img) => img) => Object.fromEntries(faces.map((f, i) => [f, fit(pics[i]!)])) as FigureArt["heads"];
  const lowered = (img: Img) => (def.headDown ? refit(img, def.headDown, def.head) : img);
  const headsDown = down.every(Boolean) ? set(down, lowered) : null;
  // A talking twin is drawn on its head's own canvas, so it is fitted the same way.
  const talk = new Map<Img, Img>();
  faces.forEach((f, i) => {
    if (headsTalk[i]) talk.set(heads[i]!, headsTalk[i]!);
    if (headsDown && downTalk[i]) talk.set(headsDown[f], lowered(downTalk[i]!));
  });
  const art: FigureArt = {
    heads: set(heads),
    headsDown,
    talk,
    bodies: Object.fromEntries(stances.flatMap((s, i) => (bodies[i] ? [[s, bodies[i]!]] : []))),
    fronts: Object.fromEntries(stances.flatMap((s, i) => (bodies[i] && def.bodies[s]?.front ? [[s, frontOf(bodies[i]!, def.bodies[s]!.front!)]] : []))),
  };
  if (!art.bodies[def.fallback]) return null;
  return { art, def };
}
