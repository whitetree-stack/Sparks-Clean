// A small picture of the scene for a save card: the room's picture with the characters standing in it, tinted to
// its light as on screen. Drawn from `view` rather than read off the screen, so a save taken mid-fade still shows the
// scene it holds. Laid out on a 16:9 box (the Flip 2's screen), the same way stage.ts places sprites on the layer.

import { CANVAS } from "../engine/sprites.mjs";
import { view } from "./view.svelte";

const WIDTH = 320, HEIGHT = 180;

/** Resolves with the loaded picture, or null if it fails or takes too long. Pictures on screen come from the cache. */
function load(src: string, ms = 1500): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = src;
  const ready = image.decode().then(() => image, () => null);
  return Promise.race([ready, new Promise<null>((done) => setTimeout(() => done(null), ms))]);
}

/** Multiply a sprite's colours by its picture's light, as the SVG filter does on screen. */
function tinted(source: CanvasImageSource, w: number, h: number, flip: boolean, rgb: number[] | undefined): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const pen = canvas.getContext("2d")!;
  if (flip) pen.setTransform(-1, 0, 0, 1, canvas.width, 0);
  pen.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (rgb && rgb.some((c) => Math.abs(c - 1) > 0.01)) {
    const pixels = pen.getImageData(0, 0, canvas.width, canvas.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = d[i] * rgb[0];
      d[i + 1] = d[i + 1] * rgb[1];
      d[i + 2] = d[i + 2] * rgb[2];
    }
    pen.putImageData(pixels, 0, 0);
  }
  return canvas;
}

/** The scene as a small JPEG data URL, or null if there is no picture or its pixels cannot be read. */
export async function sceneThumbnail(): Promise<string | null> {
  const picture = view.image;
  if (!picture) return null;
  const sprites = view.sprites.filter((s) => !view.spriteLeaving.includes(s.who));
  const [room, ...stills] = await Promise.all([load(picture), ...sprites.map((s) => (s.figure ? null : load(s.src)))]);
  if (!room) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    // The picture covers the box, centred (theme.css: --fit).
    const cover = Math.max(WIDTH / room.naturalWidth, HEIGHT / room.naturalHeight);
    const rw = room.naturalWidth * cover, rh = room.naturalHeight * cover;
    pen.drawImage(room, (WIDTH - rw) / 2, (HEIGHT - rh) / 2, rw, rh);
    // Back to front, as stage.ts lays them out: x across the middle of the feet, top and height down the box.
    const ratio = CANVAS.width / CANVAS.height;
    const figures = new Map<string, HTMLCanvasElement>();
    for (const el of document.querySelectorAll<HTMLCanvasElement>(".sprites canvas.sprite[data-who]")) figures.set(el.dataset.who!, el);
    [...sprites.keys()].sort((a, b) => sprites[a].z - sprites[b].z).forEach((i) => {
      const s = sprites[i];
      const source = s.figure ? figures.get(s.who) : stills[i];
      if (!source || !source.width) return;
      const h = s.at.height * HEIGHT, w = h * ratio;
      const rgb = view.tints.find((t) => t.id === s.tint)?.rgb;
      pen.drawImage(tinted(source, w, h, s.flip, rgb), s.at.x * WIDTH - w / 2, s.at.top * HEIGHT);
    });
    return canvas.toDataURL("image/jpeg", 0.75);
  } catch {
    return null; // the browser refused to read the pixels
  }
}
