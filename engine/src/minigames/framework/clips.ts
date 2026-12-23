// Effect clips for the painted games: short bursts of light, notes, ice and ink played once from a sheet of frames.
// They come from Will Tice's effect packs, softened so they sit with painted pictures.
// The pictures live in assets/images/minigames/clips; where one is missing, nothing plays and the game's own sparks
// carry the moment.
import { easeOut, lerp, type Img } from "./draw.ts";

/** Frames in each clip, how many sit side by side on its sheet, frames a second, and for the rings the size they open out from. */
const music = [18, 7, 20], puff = [8, 8, 18], ring = [4, 4, 13, 0.55], sparkle = [9, 9, 14], firework = [12, 6, 15];
const SHEETS = {
  music_green: music, music_red: music, music_blue: music, music_gold: music,
  puff_gold: puff, puff_blue: puff, puff_green: puff, puff_violet: puff, puff_orange: puff,
  ring_gold: ring, ring_blue: ring, ring_violet: ring,
  sparkle_gold: sparkle, sparkle_blue: sparkle, sparkle_green: sparkle, sparkle_violet: sparkle,
  firework_gold: firework, firework_blue: firework,
  shatter_small: [22, 6, 26], stars: [8, 7, 20, 0.7], dizzy: [36, 15, 24], clock: [29, 5, 20], zap_violet: [7, 6, 18, 0.7], splat_ink: [6, 6, 14],
} satisfies Record<string, number[]>;

export type ClipName = keyof typeof SHEETS;

export interface Clip { img: Img; frames: number; cols: number; fps: number; from: number; w: number; h: number }
export type Clips = Partial<Record<ClipName, Clip>>;

/** Load the clips a game uses, by name. */
export async function loadClips(image: (name: string) => Promise<Img | null>, names: readonly ClipName[]): Promise<Clips> {
  const clips: Clips = {};
  await Promise.all(names.map(async (name) => {
    const img = await image(`minigames/clips/${name}`), [frames, cols, fps, from = 1] = SHEETS[name];
    // the frame size is read off the picture, so a sheet can be made bigger or smaller
    if (img) clips[name] = { img, frames, cols, fps, from, w: img.width / cols, h: img.height / Math.ceil(frames / cols) };
  }));
  return clips;
}

/** A clip being played. */
export interface Playing {
  clip: Clip; x: number; y: number;
  /** Seconds since it began; below zero while it waits its turn. */
  t: number;
  /** How tall it is drawn. */
  size: number;
  rot: number; fps: number; alpha: number; additive: boolean; flip: boolean;
}

export function drawClip(ctx: CanvasRenderingContext2D, p: Playing): void {
  const f = Math.floor(p.t * p.fps), { img, cols, w, h, frames, from } = p.clip;
  if (p.t < 0 || f >= frames) return;
  const k = (p.size / h) * lerp(from, 1, easeOut((p.t * p.fps) / frames));
  ctx.globalAlpha = p.alpha;
  ctx.setTransform(p.flip ? -k : k, 0, 0, k, p.x, p.y);
  if (p.rot) ctx.rotate(p.rot);
  ctx.drawImage(img, (f % cols) * w, Math.floor(f / cols) * h, w, h, -w / 2, -h / 2, w, h);
}
