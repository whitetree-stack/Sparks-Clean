// The story figures (src/minigames/rig/figure.ts): characters drawn from whole-body stances and a head per feeling
// instead of one still sprite per face. Every figure with measurements is loaded once at start; until its pictures
// are in, or when they are missing, the character keeps the still sprites.

import { CANVAS } from "../engine/sprites.mjs";
import { config } from "../config";
import { assetUrl } from "../shell/assets";
import { FigureRig, type FigureArt, type FigureDef } from "../minigames/rig/figure";
import { figureDefs, loadFigure } from "../minigames/rig/figureDef";
import type { Img } from "../minigames/rig/spider";
import { mouthOpen } from "./talk";
import { motion, view } from "./view.svelte";

const ready = new Map<string, { art: FigureArt; def: FigureDef }>();
let started = false;

const image = (name: string) => new Promise<Img | null>((done) => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = assetUrl(`images/${name}.png`);
});

/** The open-mouth heads are left out while talking mouths are off (config.ts). */
const picture = (name: string) => (!config.talkingMouths && /_talk\//.test(name) ? Promise.resolve(null) : image(name));

/** Starts loading every figure. */
export function loadFigures(): void {
  if (started) return;
  started = true;
  for (const id of Object.keys(figureDefs)) {
    const cut = id.indexOf("_");
    if (!config.figures.includes(id.slice(0, cut))) continue;
    void loadFigure(picture, id.slice(0, cut), id.slice(cut + 1)).then((made) => { if (made) ready.set(id, made); });
  }
}

/** The figure for a character in an outfit, once its pictures are loaded. */
export function figureFor(who: string, outfit: string): { art: FigureArt; def: FigureDef } | undefined {
  return ready.get(`${who}_${outfit}`);
}

type Sprite = (typeof view.sprites)[number];

/** Whose eyes a figure looks at, in its canvas's pixels: the speaker, or if it is speaking, the nearest other character. */
function target(canvas: HTMLCanvasElement, me: Sprite, rig: FigureRig): { x: number; y: number } | null {
  const others = view.sprites.filter((s) => s.who !== me.who);
  if (!others.length) return null;
  const speaker = view.line?.who;
  const other = others.find((s) => s.who === speaker && speaker !== me.who)
    ?? others.reduce((a, b) => (Math.abs(b.at.x - me.at.x) < Math.abs(a.at.x - me.at.x) ? b : a));
  const box = canvas.parentElement!, aspect = box.clientWidth / Math.max(1, box.clientHeight);
  const perPicture = canvas.height / me.at.height;
  const top = other.at.top + (other.at.height * CANVAS.top) / CANVAS.height;
  const feet = other.at.top + (other.at.height * CANVAS.feet) / CANVAS.height;
  const eyes = top + 0.12 * (feet - top);
  return { x: rig.at.x + Math.abs(other.at.x - me.at.x) * aspect * perPicture, y: (eyes - me.at.top) * perPicture };
}

/**
 * `use:figure={sprite}` on a canvas in a still sprite's place (App.svelte): draws the character's figure there, in the
 * same box, and keeps it alive across changes of face so a new feeling flows instead of cutting.
 */
export function figure(canvas: HTMLCanvasElement, first: Sprite) {
  let sprite = first;
  const made = figureFor(sprite.who, sprite.figure!.outfit);
  if (!made) return {};
  const rig = new FigureRig(made.art, made.def);
  const g = canvas.getContext("2d")!;
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    rig.scale = (canvas.height * (CANVAS.feet - CANVAS.top)) / CANVAS.height / rig.tall;
    rig.at = { x: canvas.width / 2, y: (canvas.height * CANVAS.feet) / CANVAS.height };
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(canvas);
  fit();
  rig.set(sprite.figure!.emotion);
  let last = performance.now(), frame = 0;
  const tick = (now: number) => {
    rig.calm = motion(1) === 0;
    rig.feel(sprite.figure!.emotion);
    rig.talking = view.line?.who === sprite.who && !view.choices.length;
    rig.mouth = config.talkingMouths && mouthOpen(sprite.who, now);
    rig.lookAt = target(canvas, sprite, rig);
    rig.update((now - last) / 1000);
    last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    rig.draw(g);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return {
    update(next: Sprite) { sprite = next; },
    destroy() { cancelAnimationFrame(frame); sizes.disconnect(); },
  };
}
