// A small picture of the scene for a save card: the room's picture with the characters standing in it, tinted to
// its light as on screen. Drawn from `view` rather than read off the screen, so a save taken mid-fade still shows the
// scene it holds. Laid out on a 16:9 box (the Flip 2's screen), the same way stage.ts places sprites on the layer.

import { CANVAS } from "../engine/sprites.mjs";
import { view } from "./view.svelte";

const WIDTH = 320, HEIGHT = 180;

/**
 * The picture, loaded, or null if it fails or takes too long. A picture already on the stage is used as it is; any
 * other is loaded by `onload`, not `decode()`, which did not resolve for sprites in the Flip 2's WebView.
 */
function load(src: string, ms = 4000): Promise<HTMLImageElement | null> {
  const shown = [...document.querySelectorAll<HTMLImageElement>("#stage img")].find((i) => i.src === src && i.complete && i.naturalWidth);
  if (shown) return Promise.resolve(shown);
  const image = new Image();
  const ready = new Promise<HTMLImageElement | null>((done) => {
    image.onload = () => done(image);
    image.onerror = () => done(null);
  });
  image.src = src;
  if (image.complete && image.naturalWidth) return Promise.resolve(image);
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
  // The newest sprite of each character (an older face may still be fading out under it), less anyone walking off.
  const newest = new Map<string, (typeof view.sprites)[number]>();
  for (const s of view.sprites) if (!view.spriteLeaving.includes(s.who) && (newest.get(s.who)?.z ?? -1) < s.z) newest.set(s.who, s);
  const sprites = [...newest.values()];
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
    const missing: string[] = [];
    [...sprites.keys()].sort((a, b) => sprites[a].z - sprites[b].z).forEach((i) => {
      const s = sprites[i];
      const source = s.figure ? figures.get(s.who) : stills[i];
      if (!source || !source.width) return void missing.push(s.who);
      const h = s.at.height * HEIGHT, w = h * ratio;
      const rgb = view.tints.find((t) => t.id === s.tint)?.rgb;
      pen.drawImage(tinted(source, w, h, s.flip, rgb), s.at.x * WIDTH - w / 2, s.at.top * HEIGHT);
    });
    // For checking on the device (chrome://inspect): who is in the thumbnail and who could not be drawn.
    console.info(`[thumbnail] ${sprites.map((s) => s.who).join(", ") || "nobody"}${missing.length ? `; missing ${missing.join(", ")}` : ""}`);
    return canvas.toDataURL("image/jpeg", 0.75);
  } catch {
    return null; // the browser refused to read the pixels
  }
}
