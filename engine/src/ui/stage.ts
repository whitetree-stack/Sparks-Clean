// The director's side of the screen: it calls these, and they put the result
// into `view` for the components to draw. Also keeps the numbers for the
// debug display.

import type { ClipPool } from "../engine/clipPool";
import type { DirectorUI, GameOutcome, ItemCue, NameRequest, Placeholder, SpriteCue, StageEffect } from "../engine/director";
import { stageFx } from "./effects";
import { stageTunnel } from "./tunnel";
import { splitSpeaker } from "../engine/names";
import { assetUrl } from "../shell/assets";
import { motion, view } from "./view.svelte";
import { CANVAS, SPRITE_EXIT, SPRITE_SHADOW, layered, tintFor } from "../engine/sprites.mjs";
import { config } from "../config";
import { showFace } from "../minigames/rig/figure";
import { figureFor, loadFigures } from "./figures";

/**
 * Big faces on still sprites ease to a calmer one after a beat, as the figures do (rig/figure.ts: EASE); the first
 * face here that the character has is used, else the default face. Ryan 2026-12-14: big expressions were held too long.
 */
const STILL_EASE: Record<string, string[]> = {
  excited: ["happy"], laughing: ["happy"], cheering: ["happy"], surprised: ["neutral"], scared: ["worried", "nervous"],
  angry: ["frustrated"],
};
const STILL_EASE_MS = 2400;
/** The longest a change of face waits for its new picture to be decoded, so it can fade rather than pop. */
const DECODE_WAIT_MS = 350;

export class StageUI implements DirectorUI {
  /** The clip that brings a room's picture to life, by the picture's name ("rooms/library_inside"); null for none. */
  roomLoop: (name: string) => string | null = () => null;
  /** The names the characters go by right now. */
  speakers: () => string[] = () => [];
  /** The characters: id, name and colour (story/cast.json). */
  cast: () => { who: string; name: string; colour: string }[] = () => [];
  /** Called with each line id shown; answers whether it had been read before. */
  readLine: (id: string) => boolean = () => false;
  /** The player's own name as it stands now; "" until the story has asked for it. */
  player: () => string = () => "";
  /** The name last given for each name the script asks for, to start the card from. */
  remembered: Record<string, string> = {};

  private onPick: (index: number) => void = () => {};
  private onAnswer: (name: string) => void = () => {};
  private onRestart: () => void = () => {};
  private onGameDone: (outcome: GameOutcome) => void = () => {};
  private toastTimer = 0;

  private state = "";
  private clip = "";
  private swaps = 0;
  private lastSwapMs = 0;
  private worstSwapMs = 0;

  constructor(
    private pool: ClipPool,
    /** Extra lines for the debug display, each as [name, value]. */
    private extra: () => [string, string][],
  ) {
    setInterval(() => {
      if (view.settings.debug) view.debug = this.debugText();
    }, 250);
    loadFigures();
  }

  waitingForAdvance(active: boolean): void {
    view.advanceable = active;
  }

  subtitle(text: string, id = ""): void {
    view.names = this.speakers();
    view.cast = this.cast();
    if (text === "") {
      view.line = null;
      return;
    }
    const line = splitSpeaker(text, view.names);
    // The line being answered is shown again beside the choices: keep it as it is, already typed.
    if (view.line && view.line.speaker === line.speaker && view.line.text === line.text) return;
    const who = view.cast.find((member) => member.name === line.speaker)?.who ?? "";
    view.line = { ...line, who, id, read: id ? this.readLine(id) : false };
  }

  choices(labels: string[], onPick: (index: number) => void): void {
    this.onPick = onPick;
    if (labels.length) view.player = this.player();
    view.choices = labels;
  }

  /** The player chose: by click, tap or number key. */
  pick(index: number): void {
    if (index >= 0 && index < view.choices.length) this.onPick(index);
  }

  ask(request: NameRequest | null, onAnswer: (name: string) => void): void {
    this.onAnswer = onAnswer;
    view.ask = request && { prompt: request.prompt, value: this.remembered[request.variable] ?? request.value };
  }

  /** The player typed a name and confirmed it. */
  answer(name: string): void {
    if (view.ask) this.onAnswer(name);
  }

  minigame(id: string, onDone: (outcome: GameOutcome) => void): void {
    this.onGameDone = onDone;
    view.minigame = { id };
  }

  /** The minigame on the stage is finished. */
  gameDone(outcome: GameOutcome): void {
    if (!view.minigame) return;
    view.minigame = null;
    this.onGameDone(outcome);
  }

  placeholder(card: Placeholder | null): void {
    view.placeholder = card;
    if (!card) return;
    this.state = "placeholder";
    this.clip = card.detail;
  }

  image(path: string | null, fadeMs?: number, dipMs?: number): void {
    const ms = fadeMs ?? 260;
    // A dip: the old picture fades out, the screen stays black a moment (a fifth of the dip), the new one fades up.
    // A crossfade: the new one comes up over the old, which goes only once it is covered (no dimming half way).
    const hold = dipMs ? Math.round(dipMs / 5) : 0;
    const half = dipMs ? (dipMs - hold) / 2 : 0;
    // A crossfade waits for the people on the old picture to go, so they never stand in front of themselves on the new one.
    const url = path === null ? null : assetUrl(path);
    const lead = !dipMs && url !== view.image && view.sprites.length ? SPRITE_EXIT.clear : 0;
    view.imageFade = dipMs ? { out: half, outDelay: 0, in: half, delay: half + hold } : { out: 1, outDelay: lead + ms, in: ms, delay: lead };
    // With a dip the people change exactly as the picture does; with a crossfade they go before it and come after it.
    this.sceneFade = dipMs ? { ...view.imageFade } : { out: SPRITE_EXIT.clear, outDelay: 0, in: SPRITE_EXIT.in, delay: lead + ms * 0.8 };
    clearTimeout(this.dipTimer);
    view.imageDip = Boolean(dipMs && path);
    if (view.imageDip) this.dipTimer = setTimeout(() => (view.imageDip = false), dipMs);
    view.imagePush = 0;
    if (url !== view.image) this.scene++;
    view.image = url;
    const room = path?.match(/^images\/(rooms\/.+)\.[^.]+$/)?.[1];
    view.imageLoop = room && motion(1) ? this.roomLoop(room) : null;
    this.sceneChanged = true;
    if (view.image) this.lightFrom(view.image);
  }

  /** Counts the pictures shown: sprites put on a new picture are new sprites, and come and go with it. */
  private scene = 0;
  /** Counts sprite changes, so the newest sprite lies on top. */
  private generation = 0;
  private tintSeq = 0;

  /** The tint filter for a picture's light, made the first time it is asked for. */
  private tintFor(url: string): string {
    let entry = view.tints.find((t) => t.url === url);
    if (!entry) {
      entry = { id: `sprite-tint-${++this.tintSeq}`, url, rgb: this.tints.get(url) ?? [1, 1, 1] };
      view.tints = [...view.tints.slice(-2), entry];
    }
    return entry.id;
  }

  /** Set by image(): sprites that arrive with a new picture come and go with it. */
  private sceneChanged = false;
  /** How the sprites change with that picture. */
  private sceneFade = { ...view.imageFade };
  private tints = new Map<string, number[]>();

  /** Sprite pictures loaded ahead, held so the browser keeps them decoded (director.ts: render). */
  private warmed = new Map<string, HTMLImageElement>();
  /** Talking twins (<sprite>_talk) known to exist. Not loaded ahead: a still's twin loads with it (App.svelte). */
  private twins = new Set<string>();
  warmSprites(paths: string[]): void {
    for (const path of paths) {
      if (/_talk\.[a-z0-9]+$/i.test(path)) { this.twins.add(path); continue; }
      if (this.warmed.has(path)) continue;
      const image = new Image();
      image.decoding = "async";
      image.src = assetUrl(path);
      this.warmed.set(path, image);
      image.decode().then(() => this.decoded.add(path), () => {});
    }
    // A few scenes' worth; older ones are let go.
    for (const key of [...this.warmed.keys()].slice(0, Math.max(0, this.warmed.size - 72))) this.warmed.delete(key);
  }

  /** Sprite pictures known to be decoded, which can fade in at once. */
  private decoded = new Set<string>();
  /** The cues last given, so a calmed face can be put up without the director. */
  private cues: SpriteCue[] = [];
  /** Characters whose big still face has eased: from that picture to the calmer one, while the cue stays the same. */
  private calmed = new Map<string, { from: string; to: string }>();
  private calmTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Bumped by every change of sprites, so a change still waiting on a picture is dropped when a newer one comes. */
  private ticket = 0;

  private decode(path: string): Promise<void> {
    let image = this.warmed.get(path);
    if (!image) {
      this.warmSprites([path]);
      image = this.warmed.get(path)!;
    }
    return image.decode().then(() => void this.decoded.add(path), () => {});
  }

  /** The calmer picture for a big face, among the character's warmed sprites, or null. */
  private calmerOf(s: SpriteCue): string | null {
    const ways = STILL_EASE[s.face];
    // <who>_<outfit>_<face>, maybe looking down (_down), then the file's extension.
    const m = /^(.*)_[a-z0-9-]+(_down)?\.[a-z0-9]+$/i.exec(s.path);
    if (!ways || !m) return null;
    const files = [...this.warmed.keys()];
    for (const face of [...ways, config.defaultFace]) {
      const found = files.find((f) => f.startsWith(`${m[1]}_${face}${m[2] ?? ""}.`));
      if (found && found !== s.path) return found;
    }
    return null;
  }

  /** A warmed still's talking twin (<sprite>_talk), if it has one. */
  private twinOf(path: string): string | undefined {
    const stem = path.replace(/\.[a-z0-9]+$/i, "");
    return [...this.twins].find((f) => f.startsWith(`${stem}_talk.`));
  }

  /** Starts the beat after which each still big face eases (STILL_EASE), and drops eases whose cue has changed. */
  private settle(list: SpriteCue[]): void {
    const live = new Set<string>();
    for (const s of list) {
      const calm = this.calmed.get(s.who);
      if (calm && calm.from !== s.path) this.calmed.delete(s.who);
      const figure = figureShows(s);
      if (figure || !STILL_EASE[s.face] || this.calmed.has(s.who)) continue;
      const key = `${s.who}|${s.path}`;
      live.add(key);
      if (this.calmTimers.has(key)) continue;
      this.calmTimers.set(key, setTimeout(() => {
        this.calmTimers.delete(key);
        const to = this.calmerOf(s);
        if (!to || !this.cues.some((c) => c.who === s.who && c.path === s.path)) return;
        this.calmed.set(s.who, { from: s.path, to });
        this.sprites(this.cues);
      }, STILL_EASE_MS));
    }
    for (const [key, timer] of this.calmTimers) if (!live.has(key)) { clearTimeout(timer); this.calmTimers.delete(key); }
  }

  sprites(cues: SpriteCue[]): void {
    this.cues = cues;
    this.settle(cues);
    const list = cues.map((s) => {
      const calm = this.calmed.get(s.who);
      return calm ? { ...s, path: calm.to, talk: this.twinOf(calm.to) } : s;
    });
    // A new face replaces the old one in a single frame, so the change waits, briefly, for its picture to be decoded.
    // A new picture of the room takes them with it.
    const ticket = ++this.ticket;
    const onScreen = new Set(view.sprites.map((s) => s.src));
    const waits = this.sceneChanged ? [] : list.filter((s) => !onScreen.has(assetUrl(s.path)) && !this.decoded.has(s.path)).map((s) => this.decode(s.path));
    if (!waits.length) return this.show(list);
    this.pending = Promise.race([Promise.all(waits), new Promise((done) => setTimeout(done, DECODE_WAIT_MS))]).then(() => {
      if (ticket === this.ticket) this.show(list);
    });
  }

  /** Where the objects on show are, until they change ("# item:"). */
  private itemCue = "";
  items(cue: ItemCue | null): void {
    const { key = "", from = null, paths = [], held = null, given = false, x = 0, y = 0, width = 0, height = 0 } = cue ?? {};
    const now = JSON.stringify(cue);
    if (now === this.itemCue) return;
    this.itemCue = now;
    // Kept when they go, so they sink back to whoever had them last.
    if (cue) view.itemFrom = from;
    view.item = cue && { key, srcs: paths.map(assetUrl), held, given, x, y, width, height };
  }

  private pending: Promise<void> = Promise.resolve();
  /** Resolves once a change of sprites waiting on its pictures is on the stage (for save thumbnails). */
  settled(): Promise<void> {
    return this.pending;
  }

  private show(list: SpriteCue[]): void {
    // With a new picture they change as image() worked out. On the same picture nobody is ever drawn
    // twice: a change of face or pose swaps the picture inside the same sprite, someone who leaves fades before the
    // others close up, and someone who arrives fades in once they have (SPRITE_EXIT).
    const here = [...new Map(view.sprites.map((s) => [s.who, s.at.x])).entries()].sort((a, b) => a[1] - b[1]).map(([who]) => who);
    const coming = [...list].sort((a, b) => a.x - b.x).map((s) => s.who);
    const staying = here.filter((who) => coming.includes(who));
    // People changing places would walk through each other: everyone fades out and comes back in the new order.
    const shuffled = !this.sceneChanged && staying.join() !== coming.filter((who) => here.includes(who)).join();
    if (shuffled) this.scene++;
    const gone = this.sceneChanged || shuffled ? [] : here.filter((who) => !coming.includes(who));
    // Whoever is outermost leaves by that side; someone with others on both sides fades where they stand.
    view.spriteLeaving = Object.fromEntries(gone.map((who) => {
      const i = here.indexOf(who), left = !here.slice(0, i).some((w) => staying.includes(w)), right = !here.slice(i + 1).some((w) => staying.includes(w));
      return [who, left === right ? 0 : left ? -1 : 1];
    }));
    const wait = gone.length ? SPRITE_EXIT.wait : 0;
    view.spriteGlide = this.sceneChanged || shuffled ? null : wait;
    const moved = staying.some((who) => Math.abs(view.sprites.find((s) => s.who === who)!.at.x - list.find((s) => s.who === who)!.x) > 0.005);
    // A figure that has to turn into a still (or another outfit) is a new sprite in the same place: also one, then the other.
    const recast = list.some((s) => view.sprites.some((old) => old.who === s.who && (old.figure?.outfit ?? "") !== (figureShows(s) ? s.outfit : "")));
    const clear = Math.max(shuffled || recast ? SPRITE_EXIT.out : 0, shuffled ? 0 : wait + (moved ? SPRITE_EXIT.ms * 0.7 : 0));
    view.spriteFade = this.sceneChanged ? this.sceneFade : { out: SPRITE_EXIT.out, outDelay: 0, in: SPRITE_EXIT.in, delay: clear };
    this.sceneChanged = false;
    const tint = this.tintFor(view.image ?? "");
    const generation = ++this.generation % 999_000;
    // Back to front; each character carries the shadows of the ones in front (sprites.mjs: layered).
    // Positions are in hundredths of the sprite layer: --cqw across, --cqh down (a sprite is `wide` as wide as tall).
    // The layer sets both in px (App.svelte), standing in for the cqw/cqh units the Flip 2's WebView (Chrome 101) lacks.
    const at = (w: number, h: number) => `calc(${w} * var(--cqw) + ${h} * var(--cqh))`;
    const { shift, drop } = SPRITE_SHADOW;
    const wide = (CANVAS.width / CANVAS.height) * 100, half = wide / 2;
    view.sprites = layered(list).map((s) => {
      // One element per character for as long as the picture stays, whatever face or pose they change to.
      const figure = figureShows(s) ? { outfit: s.outfit, emotion: s.face || config.defaultFace } : null;
      return {
      // A new picture makes new sprites, so they fade with it even when the character has not changed.
      key: `${s.who}|${figure ? `figure:${s.outfit}` : "still"}|${this.scene}`,
      at: { x: s.x, top: s.top, height: s.height },
      figure,
      who: s.who,
      looksAt: s.at,
      // A close-up is already lit for its room.
      tint: s.close ? "" : tint,
      close: !!s.close,
      src: assetUrl(s.path),
      // Its talking twin, shown over it while the mouth is open (App.svelte, src/ui/talk.ts).
      talk: !figure && s.talk ? assetUrl(s.talk) : "",
      left: at(s.x * 100, -s.height * half),
      flip: s.flip,
      top: at(0, s.top * 100),
      width: at(0, s.height * wide),
      height: at(0, s.height * 100),
      // Who stands in front first; shadows over the sprite they fall on.
      z: s.depth * 1_000_000 + generation,
      // A mirrored sprite mirrors its shadow layer too (to match its outline), so the shadows inside are placed and
      // turned the other way round to land where they would have.
      shadows: s.casters.map((f) => ({
        key: f.who,
        src: assetUrl(f.path),
        flip: f.flip !== s.flip,
        left: s.flip
          ? at((s.x - f.x) * 100, (s.height - f.height) * half - Math.sign(s.x - f.x || 1) * shift)
          : at((f.x - s.x) * 100, (s.height - f.height) * half + Math.sign(s.x - f.x || 1) * shift),
        top: at(0, (f.top - s.top) * 100 + drop),
        width: at(0, f.height * wide),
        height: at(0, f.height * 100),
      })),
      };
    });
  }

  /** The room picture's average colour sets the sprites' tint (worked out once per picture). */
  private lightFrom(url: string): void {
    if (this.tints.has(url)) return;
    const picture = new Image();
    picture.onload = () => {
      let tint = [1, 1, 1];
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 16;
        const pen = canvas.getContext("2d");
        if (pen) {
          pen.drawImage(picture, 0, 0, 16, 16);
          const data = pen.getImageData(0, 0, 16, 16).data;
          const sum = [0, 0, 0];
          for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
          tint = tintFor(sum.map((v) => v / 256) as [number, number, number], config.spriteTint);
        }
      } catch {
        /* a picture the canvas may not read: leave the sprites as drawn */
      }
      this.tints.set(url, tint);
      view.tints = view.tints.map((t) => (t.url === url ? { ...t, rgb: tint } : t));
    };
    picture.src = url;
  }

  private dipTimer: ReturnType<typeof setTimeout> | undefined;

  push(seconds: number): void {
    // Less motion asked for: the picture holds still.
    view.imagePush = motion(1) ? seconds : 0;
  }

  effect(effect: StageEffect): void {
    stageFx.play(effect);
  }

  tunnel(seconds: number): void {
    if (seconds > 0) stageTunnel.start(seconds);
    else stageTunnel.stop();
  }

  life(spec: string): void {
    stageFx.setLife(spec);
  }

  ended(onRestart: () => void): void {
    this.onRestart = onRestart;
    view.ended = true;
  }

  playAgain(): void {
    view.ended = false;
    this.onRestart();
  }

  clear(): void {
    stageFx.clear();
    stageTunnel.stop(true);
    view.line = null;
    view.choices = [];
    view.ask = null;
    view.minigame = null;
    view.placeholder = null;
    view.image = null;
    view.imageLoop = null;
    this.items(null);
    view.ended = false;
    view.film = false;
    view.advanceable = false;
    this.onPick = () => {};
    this.onAnswer = () => {};
    this.onGameDone = () => {};
  }

  /** A short notice that goes away by itself. */
  toast(text: string): void {
    clearTimeout(this.toastTimer);
    view.toast = text;
    this.toastTimer = window.setTimeout(() => (view.toast = ""), 3500);
  }

  swapped(info: { state: string; clip: string; swapMs: number }): void {
    this.state = info.state;
    this.clip = info.clip;
    this.swaps++;
    this.lastSwapMs = info.swapMs;
    this.worstSwapMs = Math.max(this.worstSwapMs, info.swapMs);
  }

  film(on: boolean): void {
    view.film = on;
  }

  private debugText(): string {
    return [
      `state    ${this.state}`,
      `clip     ${this.clip}`,
      `swaps    ${this.swaps}`,
      `swap ms  last ${this.lastSwapMs.toFixed(0)}  worst ${this.worstSwapMs.toFixed(0)}`,
      `dropped  ${this.pool.droppedFrames()} frames in this clip`,
      `audio    ${this.pool.audioState()}`,
      ...this.extra().map(([name, value]) => `${name.padEnd(9)}${value}`),
      `pool     ${this.pool.describe().map(shortName).join("  ")}`,
      ``,
      `D hide this  F fullscreen  1-9 choose  Esc menu`,
      `Space/Enter next line, Space skip a video seen before`,
      `F5 quick save  F9 quick load`,
    ].join("\n");
  }
}

/** "*story/fireworks" -> "*fireworks": the folder is on the clip line already. */
function shortName(slot: string): string {
  return slot[0] + slot.slice(slot.lastIndexOf("/") + 1).replace(/^[*~ ]/, "");
}

/** Whether a character is drawn as a figure: it has one in this outfit, and that figure can show this face. */
function figureShows(s: SpriteCue): boolean {
  const made = figureFor(s.who, s.outfit);
  return !!made && !!showFace(made.def.kit, s.face || config.defaultFace);
}
