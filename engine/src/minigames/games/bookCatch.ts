// Book Catch (Region 1, the Luminous Library). Glowing runes drift down between the shelves. Slide an open book
// along the ledge and press A to clap it shut on the runes that match the disc below it; wrong ones bounce off
// harmlessly. Both halves swing up and meet, so the shut book stands on its spine. Each shelf filled lights more of
// the Lantern of Knowledge. Later shelves change the rune as you go (the next ones wait beside the disc), drip ink
// that glues the pages shut for a moment, speed up, and finally blow gusts through the library. The shelves themselves
// are in bookShelves.ts.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCover, easeOut, glowOf, H, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Sfx } from "../framework/sfx";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { restored } from "../framework/progress";
import { SHELVES, STORY_SHELVES, type ShelfSpec } from "./bookShelves";

const RUNES = 8;

interface Art {
  backdrop: Img;
  strip: Img;
  /** First row of the strip that is solid ledge, as a fraction of its height. */
  ledgeAt: number;
  open: Img;
  closed: Img;
  runes: Img[];
  runeGlow: Img[];
  runeUrls: string[];
  /** The shut book seen end-on, standing on its spine (drawn once from the open and closed pictures). */
  shut: HTMLCanvasElement;
  ink: Img;
  splat: Img;
  lanternDark: Img;
  lanternLit: Img;
  shard: Img;
  shardGlow: Img;
  spark: Img;
  mote: Img;
  warm: Img;
  vignette: Img;
  clips: Clips;
}

/** Rune kinds that are not runes. */
const SHARD = -1, INK = -2;

// --- stand-ins for missing pictures, so the game plays before the art is in ----------------------------------------

function standIn(w: number, h: number, colour: string, label = ""): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(4, 4, w - 8, h - 8, 18);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = `bold ${Math.round(h / 3)}px Georgia`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, w / 2, h / 2);
  return c;
}

/** One colour to the very edges, for when the backdrop picture is missing. */
function plain(colour: string): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, W, H);
  return c;
}

/** The first row of a picture that is mostly solid, as a fraction of its height: where a ledge strip's ledge starts. */
function solidFrom(img: Img): number {
  const w = 200, h = Math.round((200 * img.height) / img.width);
  const c = canvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) {
    let solid = 0;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 128) solid++;
    if (solid > w * 0.5) return y / h;
  }
  return 0.8;
}

// --- one shelf -------------------------------------------------------------------------------------------------------

type RuneState = "fall" | "bounce" | "caught" | "fizzle";

interface Rune {
  kind: number; // SHARD or INK, or a rune
  x: number;
  y: number;
  /** The line it sways about. */
  base: number;
  vx: number;
  vy: number;
  fall: number;
  phase: number;
  sway: number;
  rot: number;
  spin: number;
  t: number;
  state: RuneState;
  /** Where a caught rune flies to: the book that caught it. */
  into: number;
  from: { x: number; y: number };
  /** A twin comes along for free: missing it costs nothing. */
  twin?: boolean;
  /** It has bounced off the ledge once already. */
  sprung?: boolean;
}

type BookState = "open" | "closing" | "shut" | "opening";

interface Book {
  x: number;
  vx: number;
  target: number;
  state: BookState;
  t: number;
  /** A flash of light on a catch, fading. */
  glow: number;
  /** Shakes when a wrong rune bounces off. */
  shake: number;
  /** The cover rune turning over to a new one: 1 to 0. */
  flip: number;
  catches: number;
  /** The runes it will want next, shown beside its disc. */
  upcoming: number[];
  /** Seconds the pages stay glued shut by ink. */
  inked: number;
}

const CLOSE_S = 0.11, SHUT_S = 0.22, OPEN_S = 0.18;
/** The shut book's height (spine to fore-edge) and thickness, as fractions of the open book's width. */
const SHUT_H = 0.5, SHUT_T = 0.24;

class Shelf implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: ShelfSpec;
  private bookW: number;
  private runeH: number;
  private zoneW: number;
  private zoneUp: number;
  private ledgeTop: number;
  private seat: number;
  private book: Book;
  private runes: Rune[] = [];
  private kinds: number[];
  private spawnIn = 0.6;
  private lastX = W / 2;
  private sinceMatch = 0;
  private hearts: number;
  private lost = 0;
  private caught = 0;
  private time = 0;
  private shardAt: number;
  private shardSent = false;
  private fx = new Particles();
  private motes: { x: number; y: number; t: number; cx: number; cy: number }[] = [];
  private dust: { x: number; y: number; vx: number; vy: number; s: number; a: number }[] = [];
  private wind = { force: 0, dir: 1, next: 4, t: -1 };
  private lantern = 0;
  private heartShake = 0;
  private sfx: Sfx;

  constructor(private c: LevelContext<Art>) {
    const { easy, level } = c;
    this.sfx = c.sfx;
    this.cfg = SHELVES[Math.min(level, SHELVES.length - 1)];
    const a = c.art;
    this.bookW = easy ? 380 : 330;
    this.runeH = easy ? 124 : 110;
    this.zoneW = this.bookW * (easy ? 0.62 : 0.48);
    this.zoneUp = easy ? 210 : 160;
    // The strip is drawn to cover the stage; its ledge's top surface is where things stand.
    const s = Math.max(W / a.strip.width, H / a.strip.height);
    const top = (H - a.strip.height * s) / 2;
    this.ledgeTop = top + a.ledgeAt * a.strip.height * s;
    this.seat = this.ledgeTop + 34;
    this.hearts = easy ? 5 : 3;
    // Which runes fall on this shelf: a different handful each time.
    this.kinds = shuffle([...Array(RUNES).keys()]).slice(0, this.cfg.kinds);
    const order = this.runeOrder();
    this.book = { x: W * 0.45, vx: 0, target: order[0], state: "open", t: 0, glow: 0, shake: 0, flip: 0, catches: 0, upcoming: order.slice(1), inked: 0 };
    const expected = (this.cfg.need / 0.45) * this.cfg.every;
    this.shardAt = expected * rand(0.3, 0.6);
    for (let i = 0; i < 46; i++) this.dust.push({ x: rand(0, W), y: rand(0, H * 0.85), vx: rand(-8, 8), vy: rand(-6, 10), s: rand(6, 16), a: rand(0.15, 0.5) });
    this.lantern = restored(level, STORY_SHELVES, 0);
    this.hud = {
      hearts: this.hearts,
      heartsMax: this.hearts,
      progress: 0,
      goal: this.cfg.need,
      icons: [a.runeUrls[this.book.target]],
      active: -1,
      note: this.cfg.ink ? "Don't catch the ink!" : this.cfg.retarget ? "Next runes wait by the disc" : "",
    };
  }

  /** The runes the book will want, in turn: never the same twice in a row. */
  private runeOrder(): number[] {
    if (!this.cfg.retarget) return [pick(this.kinds)];
    const turns = Math.ceil(this.cfg.need / this.cfg.retarget);
    const out: number[] = [];
    for (let i = 0; i < turns; i++) out.push(pick(this.kinds.filter((k) => k !== out[i - 1])));
    return out;
  }

  private get speedScale(): number {
    return this.c.easy ? 0.72 : 1;
  }

  // --- input and rules ---------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const playing = this.state === "playing";

    const book = this.book;
    book.vx = damp(book.vx, (playing ? input.x : 0) * (this.c.easy ? 820 : 900), 12, dt);
    book.x += book.vx * dt;
    const clamped = clamp(book.x, 230, 1580);
    if (clamped !== book.x) book.vx = 0;
    book.x = clamped;
    this.stepBook(book, dt);

    if (playing && input.pressed("a")) this.snap(book);

    // Runes
    if (playing) {
      this.spawnIn -= dt;
      if (this.spawnIn <= 0) {
        this.spawn();
        this.spawnIn = (this.cfg.every / this.speedScale) * rand(0.75, 1.2);
      }
      if (!this.shardSent && this.time > this.shardAt) {
        this.shardSent = true;
        this.spawn(true);
      }
    }
    this.weather(dt);
    for (const r of this.runes) this.stepRune(r, dt);
    this.runes = this.runes.filter((r) => r.state !== "fizzle" || r.t < 0.6);

    // The lantern brightens with the shelf.
    const goal = restored(this.c.level, STORY_SHELVES, this.caught / this.cfg.need);
    this.lantern = damp(this.lantern, goal, 3, dt);
    this.heartShake = Math.max(0, this.heartShake - dt * 3);

    this.fx.update(dt);
    this.stepMotes(dt);

    this.hud.hearts = this.hearts;
    this.hud.progress = Math.min(this.caught, this.cfg.need);
    this.hud.icons = [this.c.art.runeUrls[book.target]];
  }

  private stepBook(book: Book, dt: number): void {
    book.t += dt;
    book.glow = Math.max(0, book.glow - dt * 2.2);
    book.shake = Math.max(0, book.shake - dt * 3);
    book.flip = Math.max(0, book.flip - dt * 2.5);
    book.inked = Math.max(0, book.inked - dt);
    if (book.state === "closing" && book.t >= CLOSE_S) [book.state, book.t] = ["shut", 0];
    else if (book.state === "shut" && book.t >= SHUT_S && book.inked <= 0) [book.state, book.t] = ["opening", 0];
    else if (book.state === "opening" && book.t >= OPEN_S) [book.state, book.t] = ["open", 0];
  }

  /** Where runes go in: the seam at the top of the shut book. */
  private mouth(book: Book): { x: number; y: number } {
    return { x: book.x, y: this.seat - this.bookW * SHUT_H * 0.92 };
  }

  private openH(): number {
    const img = this.c.art.open;
    return (this.bookW * img.height) / img.width;
  }

  private snap(book: Book): void {
    if (book.inked > 0) {
      // Glued shut: it only rattles.
      book.shake = 0.6;
      this.sfx.pop(0.08);
      return;
    }
    if (book.state !== "open") return;
    book.state = "closing";
    book.t = 0;
    this.sfx.thud(0.45);
    const top = this.seat - this.openH();
    let good = 0, wrong = 0;
    for (const r of this.runes) {
      if (r.state !== "fall" && r.state !== "bounce") continue;
      const inside = Math.abs(r.x - book.x) < this.zoneW && r.y > top - this.zoneUp && r.y < this.seat - 10;
      if (!inside) continue;
      if (r.kind === INK) {
        // Ink glues the pages shut for a moment. No harm done, just lost time.
        r.state = "fizzle";
        r.t = 10;
        book.inked = this.c.easy ? 0.9 : 1.4;
        book.shake = 1;
        this.splat(r.x, this.mouth(book).y, 1);
        this.sfx.oops();
        continue;
      }
      if (r.kind === SHARD || r.kind === book.target) {
        r.state = "caught";
        r.t = 0;
        r.into = 0;
        r.from = { x: r.x, y: r.y };
        good++;
      } else {
        // Not this book's rune: it bounces off, and may still be caught by the right book.
        r.state = "bounce";
        r.vy = -rand(420, 520);
        r.vx = (r.x < book.x ? -1 : 1) * rand(160, 260);
        r.spin = rand(-8, 8);
        wrong++;
      }
    }
    if (good) book.glow = 1;
    if (wrong && !good) {
      book.shake = 1;
      this.sfx.pop(0.12);
    }
  }

  private spawn(isShard = false): void {
    const want = this.book.target;
    const onScreen = this.runes.some((r) => r.state === "fall" && r.kind === want);
    // About half the runes match; never too long without one.
    const match = !onScreen && this.sinceMatch >= 1 ? true : Math.random() < (this.cfg.match ?? (this.cfg.kinds <= 3 ? 0.5 : 0.45));
    const others = this.kinds.filter((k) => k !== want);
    const ink = !isShard && !match && Math.random() < this.cfg.ink / 0.55;
    const kind = isShard ? SHARD : ink ? INK : match || others.length === 0 ? want : pick(others);
    this.sinceMatch = kind === want ? 0 : this.sinceMatch + 1;
    let x = rand(280, 1500);
    for (let i = 0; i < 6 && Math.abs(x - this.lastX) < 220; i++) x = rand(280, 1500);
    this.lastX = x;
    const { mix, sway = 1, twins = 0, crowd = 0 } = this.cfg;
    const pace = isShard ? 0.8 : mix ? rand(1 - mix, 1 + mix) : rand(0.9, 1.12);
    const fall = this.cfg.fall * this.speedScale * pace;
    const rune: Rune = {
      kind, x, y: -this.runeH, base: x, vx: 0, vy: fall, fall, phase: rand(0, 6.28), sway: rand(18, 46) * (isShard ? 1.6 : sway),
      rot: 0, spin: 0, t: 0, state: "fall", into: 0, from: { x, y: 0 },
    };
    this.runes.push(rune);
    if (kind === want && Math.random() < twins) {
      const base = x + (x < 890 ? 1 : -1) * 118;
      this.runes.push({ ...rune, base, x: base, from: { x: base, y: 0 }, twin: true });
    } else if (!isShard && others.length && Math.random() < crowd) {
      // company, well to one side of it
      const base = x < 890 ? rand(x + 230, 1500) : rand(280, x - 230);
      this.runes.push({ ...rune, kind: pick(others), base, x: base, y: rune.y - rand(0, 90), phase: rand(0, 6.28), from: { x: base, y: 0 } });
    }
    if (isShard) this.sfx.chime(9, { gain: 0.12, length: 1.2 });
  }

  private stepRune(r: Rune, dt: number): void {
    r.t += dt;
    switch (r.state) {
      case "fall": {
        r.base += this.wind.force * dt;
        if (r.base < 250 || r.base > 1530) r.base = clamp(r.base, 250, 1530);
        r.x = r.base + Math.sin(r.t * 1.6 + r.phase) * r.sway;
        r.y += r.vy * dt;
        r.rot = Math.sin(r.t * 1.3 + r.phase) * 0.16;
        if (r.y > this.ledgeTop - this.runeH * 0.25) this.land(r);
        break;
      }
      case "bounce": {
        r.vy += 1100 * dt;
        r.x += (r.vx + this.wind.force) * dt;
        r.y += r.vy * dt;
        r.rot += r.spin * dt;
        r.spin = damp(r.spin, 0, 2, dt);
        if (r.x < 240 || r.x > 1540) r.vx = -r.vx;
        if (r.vy >= r.fall) {
          // Back to drifting down from here.
          r.state = "fall";
          r.vy = r.fall;
          r.sway = 0;
          r.base = r.x;
        }
        if (r.y > this.ledgeTop - this.runeH * 0.25) this.land(r);
        break;
      }
      case "caught": {
        const book = this.book;
        const m = this.mouth(book);
        const k = easeOut(Math.min(1, r.t / 0.22));
        r.x = lerp(r.from.x, m.x, k);
        r.y = lerp(r.from.y, m.y, k);
        r.rot += dt * 9;
        if (r.t >= 0.22) this.absorb(r, book);
        break;
      }
      case "fizzle":
        r.y -= 20 * dt;
        break;
    }
  }

  private absorb(r: Rune, book: Book): void {
    r.state = "fizzle";
    r.t = 10; // gone at once
    const a = this.c.art;
    this.fx.burst(r.x, r.y, a.spark, { count: 16, speed: 420, size: 34, life: 0.6, gravity: 380 });
    this.fx.clip(a.clips.ring_gold, r.x, r.y, 260, { alpha: 0.7 });
    this.fx.clip(a.clips.sparkle_gold, r.x, r.y, 300);
    if (r.kind === SHARD) {
      this.shards = 1;
      this.fx.burst(r.x, r.y, a.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 100 });
      this.sfx.fanfare();
      return;
    }
    this.caught++;
    book.catches++;
    this.sfx.chime(2 + Math.min(this.caught, 10), { gain: 0.3 });
    // A mote of light carries the rune to the Lantern.
    this.motes.push({ x: r.x, y: r.y, t: 0, cx: (r.x + 1790) / 2, cy: Math.min(r.y, 300) - 120 });
    if (this.cfg.retarget && book.catches % this.cfg.retarget === 0 && this.caught < this.cfg.need && book.upcoming.length) {
      book.target = book.upcoming.shift()!;
      book.flip = 1;
      this.sfx.whoosh({ gain: 0.12, length: 0.4, from: 900, to: 2400 });
    }
    if (this.caught >= this.cfg.need && this.state === "playing") this.win();
  }

  /** A rune that reached the ledge without being caught fades away. A matching one costs a heart. */
  private land(r: Rune): void {
    if (this.cfg.springs && r.kind >= 0 && !r.sprung && this.state === "playing") {
      r.sprung = true;
      r.state = "bounce";
      r.y = this.ledgeTop - this.runeH * 0.25;
      r.vy = -rand(620, 720);
      r.vx = rand(-90, 90);
      this.sfx.pop(0.08);
      return;
    }
    r.state = "fizzle";
    r.t = 0;
    const a = this.c.art;
    for (let i = 0; i < 7; i++) this.fx.add({ x: r.x + rand(-30, 30), y: r.y + rand(-10, 20), vx: rand(-40, 40), vy: rand(-90, -40), img: a.mote, size: rand(20, 40), life: rand(0.5, 0.9), drag: 0.4, grow: 1.6 });
    if (r.kind === INK) this.splat(r.x, this.seat - 6, 0.7);
    if (this.state !== "playing" || r.kind < 0) return;
    if (r.kind === this.book.target && !r.twin) {
      this.hearts--;
      this.lost++;
      this.heartShake = 1;
      this.sfx.oops();
      if (this.hearts <= 0) this.lose();
    }
  }

  /** A spatter of ink drops. */
  private splat(x: number, y: number, size: number): void {
    const a = this.c.art;
    for (let i = 0; i < 9; i++) this.fx.add({ x, y, vx: rand(-260, 260) * size, vy: rand(-380, -80) * size, img: a.ink, size: rand(14, 30) * size, life: rand(0.4, 0.7), gravity: 1400, drag: 0.2, grow: 0.6, additive: false });
    this.fx.add({ x, y, img: a.splat, size: 110 * size, life: 0.5, grow: 1.3, additive: false });
    this.fx.clip(a.clips.splat_ink, x, y, 300 * size, { additive: false });
  }

  private win(): void {
    this.state = "won";
    for (const r of this.runes) if (r.state === "fall" || r.state === "bounce") [r.state, r.t] = ["fizzle", 0];
    this.fx.burst(1790, this.ledgeTop - 220, this.c.art.spark, { count: 30, speed: 520, size: 40, life: 1.1, gravity: 120 });
    [[1700, 0, 0.15], [1330, -190, 0.45], [960, -60, 0.75]].forEach(([x, dy, delay]) => this.fx.clip(this.c.art.clips.firework_gold, x, this.ledgeTop - 420 + dy, 460, { delay }));
  }

  private lose(): void {
    this.state = "lost";
    for (const r of this.runes) if (r.state === "fall" || r.state === "bounce") [r.state, r.t] = ["fizzle", 0];
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    const slack = this.c.easy ? 2 : 1;
    return this.lost === 0 ? 3 : this.lost <= slack ? 2 : 1;
  }

  /** Gusts on the windy shelves: a whisper of warning, then the air pushes every rune one way. */
  private weather(dt: number): void {
    const w = this.wind;
    if (this.cfg.gusts && this.state === "playing") {
      w.next -= dt;
      if (w.next <= 0 && w.t < 0) {
        w.t = 0;
        w.dir = Math.random() < 0.5 ? -1 : 1;
        this.sfx.whoosh({ gain: 0.3, length: 2.2, from: 300, to: 1100 });
      }
    }
    if (w.t >= 0) {
      w.t += dt;
      const strength = this.c.easy ? 150 : 240;
      // 0.6 s of warning (streaks only), then the push rises and falls over 1.6 s.
      const k = w.t < 0.6 ? 0 : Math.sin(Math.min(1, (w.t - 0.6) / 1.6) * Math.PI);
      w.force = w.dir * strength * k;
      if (Math.random() < dt * 40) {
        const y = rand(80, this.ledgeTop - 60);
        this.fx.add({ x: w.dir > 0 ? rand(-100, W * 0.4) : rand(W * 0.6, W + 100), y, vx: w.dir * rand(900, 1400), vy: rand(-20, 20), img: this.c.art.mote, size: rand(10, 22), life: rand(0.5, 0.9), drag: 0.9, grow: 1, additive: true });
      }
      if (w.t > 2.2) {
        w.t = -1;
        w.force = 0;
        w.next = rand(...(this.cfg.gustEvery ?? [3.5, 6]));
      }
    }
    for (const d of this.dust) {
      d.x += (d.vx + w.force * 0.6) * dt;
      d.y += d.vy * dt;
      if (d.x < -20) d.x = W + 20;
      if (d.x > W + 20) d.x = -20;
      if (d.y < -20) d.y = H * 0.8;
      if (d.y > H * 0.82) d.y = 0;
    }
  }

  private stepMotes(dt: number): void {
    const end = { x: 1790, y: this.ledgeTop - 210 };
    for (const m of this.motes) {
      m.t += dt / 0.8;
      if (m.t >= 1 && m.t - dt / 0.8 < 1) {
        this.fx.add({ x: end.x, y: end.y, img: this.c.art.warm, size: 220, life: 0.5, grow: 1.4 });
        this.sfx.chime(12, { gain: 0.08, length: 0.6 });
      }
    }
    this.motes = this.motes.filter((m) => m.t < 1);
  }

  // --- drawing ---------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D, dt: number): void {
    const a = this.c.art;
    const t = this.time;
    if (dt > 0 && this.state !== "playing") this.time += 0; // the level holds still behind its card
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    drawCover(g, a.backdrop);

    // Dust in the library's sunbeams
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const d of this.dust) {
      g.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(t * 0.8 + d.x));
      g.drawImage(a.mote, d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
    }
    g.restore();

    drawCover(g, a.strip);
    this.drawLantern(g, t);

    this.drawBook(g, this.book, t);

    // Runes, glow first then the glyph
    for (const r of this.runes) this.drawRune(g, r, t);

    // Motes flying to the Lantern
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const m of this.motes) {
      const k = easeOut(m.t);
      const end = { x: 1790, y: this.ledgeTop - 210 };
      const x = (1 - k) ** 2 * m.x + 2 * (1 - k) * k * m.cx + k * k * end.x;
      const y = (1 - k) ** 2 * m.y + 2 * (1 - k) * k * m.cy + k * k * end.y;
      g.drawImage(a.warm, x - 60, y - 60, 120, 120);
      g.drawImage(a.spark, x - 22, y - 22, 44, 44);
    }
    g.restore();

    this.fx.draw(g, false);
    this.fx.draw(g, true);
    g.drawImage(a.vignette, 0, 0);
  }

  private drawLantern(g: CanvasRenderingContext2D, t: number): void {
    const a = this.c.art;
    const h = 340;
    const w = (h * a.lanternDark.width) / a.lanternDark.height;
    const x = 1790 - w / 2, y = this.seat - h + 6;
    // A soft shadow under it on the ledge
    g.save();
    g.globalAlpha = 0.45;
    g.fillStyle = "#1a0d03";
    g.beginPath();
    g.ellipse(1790, this.seat - 2, w * 0.42, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.drawImage(a.lanternDark, x, y, w, h);
    const lit = clamp(this.lantern, 0, 1);
    if (lit > 0.01) {
      g.save();
      g.globalAlpha = Math.min(1, lit * 1.4);
      g.drawImage(a.lanternLit, x, y, w, h);
      g.globalCompositeOperation = "lighter";
      const flicker = 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 7.3);
      g.globalAlpha = lit * 0.85 * flicker;
      const r = 160 + 260 * lit;
      g.drawImage(a.warm, 1790 - r, this.ledgeTop - 210 - r, r * 2, r * 2);
      g.restore();
    }
  }

  private drawBook(g: CanvasRenderingContext2D, book: Book, t: number): void {
    const a = this.c.art;
    const w = this.bookW, h = this.openH();
    const shake = book.shake > 0 ? Math.sin(t * 60) * 8 * book.shake : 0;
    const x = book.x + shake;
    const lean = clamp(book.vx / 5000, -0.08, 0.08);

    // Shadow on the ledge: narrower while the book stands shut.
    const fold = book.state === "closing" ? book.t / CLOSE_S : book.state === "opening" ? 1 - book.t / OPEN_S : book.state === "shut" ? 1 : 0;
    g.save();
    g.globalAlpha = 0.5;
    g.fillStyle = "#1a0d03";
    g.beginPath();
    g.ellipse(x, this.seat - 4, w * lerp(0.48, SHUT_T * 0.75, fold), 14, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // The catch zone, faintly, so the reach can be judged; brighter in easy mode.
    if (book.state === "open" && this.state === "playing") {
      g.save();
      g.globalCompositeOperation = "lighter";
      const top = this.seat - h - this.zoneUp;
      const grad = g.createLinearGradient(0, top, 0, this.seat - h * 0.4);
      const strength = this.c.easy ? 0.16 : 0.07;
      grad.addColorStop(0, "rgba(255,210,120,0)");
      grad.addColorStop(1, `rgba(255,210,120,${strength})`);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x - this.zoneW * 1.15, top);
      g.lineTo(x + this.zoneW * 1.15, top);
      g.lineTo(x + w * 0.45, this.seat - h * 0.4);
      g.lineTo(x - w * 0.45, this.seat - h * 0.4);
      g.closePath();
      g.fill();
      g.restore();
    }

    // The book. Shutting, both halves swing up about the spine and clap together; shut, it stands on its spine and
    // is seen end-on (boards, page edges, the spine's gold cap at the bottom).
    g.save();
    g.translate(x, this.seat);
    g.rotate(lean);
    const swing = book.state === "closing" ? Math.min(1, book.t / CLOSE_S) ** 2 : book.state === "opening" ? 1 - easeOut(Math.min(1, book.t / OPEN_S)) : book.state === "shut" ? 1 : 0;
    if (swing < 1) this.drawHalves(g, swing);
    // The standing book fades in over the last of the swing, then claps with a little squash.
    const show = book.state === "shut" ? 1 : clamp((swing - 0.65) / 0.35, 0, 1);
    if (show > 0) {
      const sh = a.shut;
      const ch = w * SHUT_H * 1.12;
      const cw = (ch * sh.width) / sh.height;
      const clap = book.state === "shut" ? Math.sin(Math.min(1, book.t / 0.16) * Math.PI) : 0;
      const sx = 1 + 0.16 * clap, sy = 1 - 0.1 * clap;
      g.globalAlpha = show;
      g.drawImage(sh, (-cw / 2) * sx, -ch * 0.96 * sy, cw * sx, ch * sy);
      if (book.inked > 0) {
        // Ink running down the seam
        g.globalAlpha = Math.min(1, book.inked * 2);
        g.drawImage(a.splat, -cw * 0.42, -ch * 0.93, cw * 0.84, cw * 0.84);
      }
      // A puff of light from the seam as it claps shut
      if (book.state === "shut" && book.inked <= 0) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.7 * (1 - Math.min(1, book.t / SHUT_S));
        g.drawImage(a.warm, -cw * 1.1, -ch * 1.25, cw * 2.2, cw * 2.2);
      }
    }
    g.restore();

    // A flash of light from the pages on a catch
    if (book.glow > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = book.glow;
      const r = 220 + 120 * (1 - book.glow);
      g.drawImage(a.warm, x - r, this.mouth(book).y - r, r * 2, r * 2);
      g.restore();
    }

    this.drawMedallion(g, book, x, t);
  }

  /**
   * The open book's two halves, swung up about the spine by `swing` (0 open, 1 upright). Each half is drawn with an
   * affine map: its width turns about the spine, its depth stays upright and shortens, so it reads as a cover lifting.
   */
  private drawHalves(g: CanvasRenderingContext2D, swing: number): void {
    const img = this.c.art.open;
    const s = this.bookW / img.width;
    const half = img.width / 2;
    const th = (swing * Math.PI) / 2;
    const depth = s * lerp(1, 0.35, Math.sin(th));
    const base = g.getTransform();
    for (const side of [-1, 1]) {
      // Image x (from the spine) runs along the turning direction; image y stays upright.
      g.setTransform(base.multiply(new DOMMatrix([s * Math.cos(th), -side * s * Math.sin(th), 0, depth, 0, 0])));
      g.drawImage(img, side < 0 ? 0 : half, 0, half, img.height, side < 0 ? -half : 0, -img.height, half, img.height);
    }
    g.setTransform(base);
  }

  /** The book's rune, on a gold-rimmed disc pinned to the ledge's front below it; the next ones wait to its right. */
  private drawMedallion(g: CanvasRenderingContext2D, book: Book, x: number, t: number): void {
    const y = this.seat + 64;
    const turn = book.flip > 0 ? Math.cos(book.flip * Math.PI) : 1; // spins over when the rune changes
    // The queue first, so the main disc sits on top as it slides along.
    book.upcoming.slice(0, 3).forEach((k, i) => {
      const slide = book.flip * 70;
      this.drawDisc(g, k, x + 96 + i * 66 + slide, y + 8, 26, 0.75 - i * 0.18, 1, t);
    });
    this.drawDisc(g, book.target, x, y, 46, 1, Math.abs(turn) * 0.98 + 0.02, t);
  }

  private drawDisc(g: CanvasRenderingContext2D, kind: number, x: number, y: number, r: number, alpha: number, squeeze: number, t: number): void {
    const a = this.c.art;
    g.save();
    g.translate(x, y);
    g.globalAlpha = alpha;
    g.scale(squeeze, 1);
    g.fillStyle = "#3b2613";
    g.beginPath();
    g.arc(0, 0, r + 7, 0, Math.PI * 2);
    g.fill();
    const rim = g.createLinearGradient(0, -r, 0, r);
    rim.addColorStop(0, "#f4dc95");
    rim.addColorStop(1, "#a9782c");
    g.fillStyle = rim;
    g.beginPath();
    g.arc(0, 0, r + 3, 0, Math.PI * 2);
    g.fill();
    const face = g.createRadialGradient(-r * 0.26, -r * 0.3, 4, 0, 0, r);
    face.addColorStop(0, "#fbf3dc");
    face.addColorStop(1, "#dcc391");
    g.fillStyle = face;
    g.beginPath();
    g.arc(0, 0, r - 2, 0, Math.PI * 2);
    g.fill();
    const img = a.runes[kind];
    const rh = r * 1.45;
    const rw = (rh * img.width) / img.height;
    g.globalAlpha *= 0.85 + 0.15 * Math.sin(t * 3);
    g.drawImage(img, -rw / 2, -rh / 2, rw, rh);
    g.restore();
  }

  private drawInk(g: CanvasRenderingContext2D, r: Rune): void {
    const a = this.c.art;
    const size = this.runeH * 0.62;
    const alpha = r.state === "fizzle" ? Math.max(0, 1 - r.t / 0.3) : 1;
    // A drop stretches as it falls and wobbles a little.
    const wob = 1 + 0.06 * Math.sin(r.t * 9 + r.phase);
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.state === "bounce" ? r.rot : 0);
    g.globalAlpha = alpha;
    g.drawImage(a.ink, (-size / 2) * wob, (-size * 0.62) / wob, size * wob, (size * 1.1) / wob);
    g.restore();
  }

  private drawRune(g: CanvasRenderingContext2D, r: Rune, t: number): void {
    const a = this.c.art;
    if (r.kind === INK) return this.drawInk(g, r);
    const isShard = r.kind === SHARD;
    const img = isShard ? a.shard : a.runes[r.kind];
    const glow = isShard ? a.shardGlow : a.runeGlow[r.kind];
    let alpha = 1, size = this.runeH * (isShard ? 0.8 : 1);
    if (r.state === "caught") size *= lerp(1, 0.25, easeOut(Math.min(1, r.t / 0.22)));
    if (r.state === "fizzle") {
      alpha = Math.max(0, 1 - r.t / 0.5);
      size *= 1 + r.t * 0.6;
    }
    // In easy mode the runes to catch shine brighter.
    const wanted = r.kind === this.book.target;
    const boost = this.c.easy && wanted && r.state === "fall" ? 1.5 : 1;
    const pulse = 0.75 + 0.25 * Math.sin(t * 4 + r.phase);
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.rot);
    // a coin turns about its middle: full on for a good while, then edge-on for a moment
    if (this.cfg.coins && r.kind >= 0 && r.state !== "caught") g.scale(clamp(Math.abs(Math.cos(r.t * 1.5 + r.phase)) * 1.6, 0.07, 1), 1);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = alpha * pulse * 0.8 * boost > 1 ? 1 : alpha * pulse * 0.8 * boost;
    const gs = size * 1.9;
    g.drawImage(glow, -gs / 2 * (glow.width / glow.height), -gs / 2, gs * (glow.width / glow.height), gs);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = alpha;
    const w = (size * img.width) / img.height;
    g.drawImage(img, -w / 2, -size / 2, w, size);
    g.restore();
  }
}

// --- pictures made in code -------------------------------------------------------------------------------------------

/**
 * The shut book standing on its spine, seen end-on from a little above, as the open picture is: two leather boards
 * with gold corners, the page edges between them, the gilded fore-edge on top and the spine's gold cap below.
 * Leather is sampled from the closed book's spine; the cap is the spine end cut from the open book.
 */
function shutBook(open: Img, closed: Img): HTMLCanvasElement {
  const Hh = 560, T = 250, pad = 16; // height to the fore-edge, thickness
  const c = canvas(T + pad * 2, Hh + 60 + pad);
  const g = c.getContext("2d")!;
  const cx = c.width / 2, base = Hh + pad; // where the spine meets the ledge
  const board = 46, top = pad + 22;
  // Boards: a strip of the closed book's spine leather, darkened toward the outside edge
  for (const side of [-1, 1]) {
    const x = side < 0 ? cx - T / 2 : cx + T / 2 - board;
    g.drawImage(closed, closed.width * 0.05, closed.height * 0.2, closed.width * 0.05, closed.height * 0.5, x, top, board, base - top);
    const edge = g.createLinearGradient(x, 0, x + board, 0);
    edge.addColorStop(side < 0 ? 0 : 1, "rgba(20,6,0,0.55)");
    edge.addColorStop(0.5, "rgba(20,6,0,0.1)");
    edge.addColorStop(side < 0 ? 1 : 0, "rgba(255,200,140,0.12)");
    g.fillStyle = edge;
    g.fillRect(x, top, board, base - top);
  }
  // Page edges: warm parchment with fine vertical lines, shaded toward the boards
  const px = cx - T / 2 + board, pw = T - board * 2;
  const pg = g.createLinearGradient(px, 0, px + pw, 0);
  pg.addColorStop(0, "#8d6534");
  pg.addColorStop(0.2, "#d6b77c");
  pg.addColorStop(0.5, "#e7cf9c");
  pg.addColorStop(0.8, "#d6b77c");
  pg.addColorStop(1, "#8d6534");
  g.fillStyle = pg;
  g.fillRect(px, top + 8, pw, base - top - 20);
  for (let i = 0; i < pw; i += 2) {
    g.fillStyle = `rgba(96,62,24,${0.1 + 0.14 * Math.abs(Math.sin(i * 2.3) * Math.cos(i * 0.7))})`;
    g.fillRect(px + i, top + 8, 1, base - top - 20);
  }
  // The seam where the halves met
  g.fillStyle = "rgba(70,40,12,0.7)";
  g.fillRect(cx - 2, top + 8, 4, base - top - 20);
  // Light from above, shade at the foot
  const sh = g.createLinearGradient(0, top, 0, base);
  sh.addColorStop(0, "rgba(255,226,170,0.22)");
  sh.addColorStop(0.45, "rgba(0,0,0,0)");
  sh.addColorStop(1, "rgba(40,16,4,0.5)");
  g.fillStyle = sh;
  g.fillRect(cx - T / 2, top, T, base - top);
  // The gilded fore-edge on top, seen from a little above
  g.fillStyle = "#b0802e";
  g.beginPath();
  g.ellipse(cx, top + 6, pw / 2 + 2, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ecc96e";
  g.beginPath();
  g.ellipse(cx, top + 4, pw / 2 - 4, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(70,40,12,0.75)";
  g.fillRect(cx - 2, top - 4, 4, 18);
  // Gold corners at the top of both boards, with a rivet
  for (const side of [-1, 1]) {
    const bx = side < 0 ? cx - T / 2 - 4 : cx + T / 2 - board - 4;
    const gold = g.createLinearGradient(bx, 0, bx + board + 8, 0);
    gold.addColorStop(0, "#7a4f16");
    gold.addColorStop(0.45, "#f0d488");
    gold.addColorStop(1, "#8c5f1e");
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(bx, top - 8);
    g.lineTo(bx + board + 8, top - 8);
    g.lineTo(bx + board + 8, top + (side < 0 ? 40 : 84));
    g.lineTo(bx, top + (side < 0 ? 84 : 40));
    g.closePath();
    g.fill();
    g.fillStyle = "#fff0c0";
    g.beginPath();
    g.arc(bx + (board + 8) / 2, top + 26, 6, 0, Math.PI * 2);
    g.fill();
  }
  // The spine's rounded end at the foot, with its glowing emblem: cut from the open book and squashed a little
  const cap = { x: open.width * 0.44, y: open.height * 0.74, w: open.width * 0.12, h: open.height * 0.24 };
  const capW = T * 1.02, capH = ((capW * cap.h) / cap.w) * 0.62;
  g.drawImage(open, cap.x, cap.y, cap.w, cap.h, cx - capW / 2, base - capH * 0.8, capW, capH);
  // A dark outline to sit it on the ledge
  g.globalCompositeOperation = "destination-over";
  g.fillStyle = "rgba(30,12,4,0.9)";
  g.beginPath();
  g.roundRect(cx - T / 2 - 3, top - 11, T + 6, base - top + 12, 10);
  g.fill();
  return c;
}

/** A drop of shadowy ink with a highlight, and a splat. */
function inkDrop(size = 96): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  const s = size / 96;
  g.scale(s, s);
  const body = g.createRadialGradient(40, 58, 4, 48, 56, 36);
  body.addColorStop(0, "#4a3a6a");
  body.addColorStop(0.6, "#1c1430");
  body.addColorStop(1, "#0b0814");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(48, 6);
  g.bezierCurveTo(56, 26, 80, 44, 80, 62);
  g.arc(48, 62, 32, 0, Math.PI);
  g.bezierCurveTo(16, 44, 40, 26, 48, 6);
  g.fill();
  g.fillStyle = "rgba(220,210,255,0.55)";
  g.beginPath();
  g.ellipse(37, 54, 6, 11, -0.4, 0, Math.PI * 2);
  g.fill();
  return c;
}

function inkSplat(size = 160): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext("2d")!;
  g.fillStyle = "#140e22";
  const m = size / 2;
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = m * (i % 2 ? 0.42 : 0.58) * rand(0.8, 1.1);
    g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
  }
  g.fill();
  for (let i = 0; i < 7; i++) {
    const a = rand(0, 6.28), d = rand(0.6, 0.85) * m;
    g.beginPath();
    g.arc(m + Math.cos(a) * d, m + Math.sin(a) * d, rand(4, 9) * (size / 160), 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const bookCatch: MinigameDef<Art> = {
  id: "book_catch",
  title: "Book Catch",
  place: "The Luminous Library · Aunt Kayla",
  levels: SHELVES.length,
  storyLevels: STORY_SHELVES,
  levelName: (i) => `Shelf ${i + 1}`,
  goal: (i) => SHELVES[i]?.goal ?? "Catch the matching runes.",
  hint: (i) =>
    SHELVES[i]?.ink
      ? "Let the ink drops fall past. If you catch one, the book stays shut for a moment."
      : "Wait until the rune is just above the pages, then press A. Easy mode makes the book bigger.",
  controls: () => [
    ["◀ ▶", "slide the book"],
    ["A", "clap it shut"],
  ],
  doneText: "The Lantern of Knowledge shines again!",
  music: ["game_book_catch", "game_book_catch_2", "game_book_catch_3"],

  async load(image) {
    const [backdrop, strip, open, closed, dark, lit, ...runes] = await Promise.all([
      image("minigames/book_catch/backdrop"),
      image("minigames/book_catch/shelf_strip"),
      image("minigames/book_catch/book_open"),
      image("minigames/book_catch/book_closed"),
      image("minigames/shared/lantern_knowledge_dark"),
      image("minigames/shared/lantern_knowledge_lit"),
      ...Array.from({ length: RUNES }, (_, i) => image(`minigames/book_catch/rune_${i + 1}`)),
    ]);
    const colours = ["#d9a441", "#e0b85a", "#c98f2e", "#e8c46a", "#d39b38", "#f0cc70", "#c4882a", "#e6b04c"];
    const runeArt = runes.map((r, i) => (r ? trimmed(r) : standIn(170, 220, colours[i], String(i + 1))));
    const stripArt = strip ?? (() => {
      const c = canvas(1920, 1080);
      const g = c.getContext("2d")!;
      g.fillStyle = "#5a3418";
      g.fillRect(0, 860, 1920, 220);
      return c;
    })();
    const sparkImg = twinkle();
    return {
      backdrop: backdrop ?? plain("#3a2412"),
      strip: stripArt,
      ledgeAt: solidFrom(stripArt),
      open: open ? trimmed(open) : standIn(400, 190, "#c9a46a", "open"),
      closed: closed ? trimmed(closed) : standIn(240, 320, "#7a2a18", "shut"),
      runes: runeArt,
      runeGlow: runeArt.map((r) => glowOf(r, { blur: 14, size: 200, boost: 1.4 })),
      runeUrls: runeArt.map((r) => r.toDataURL()),
      shut: shutBook(open ? trimmed(open) : standIn(400, 190, "#c9a46a"), closed ? trimmed(closed) : standIn(240, 320, "#7a2a18")),
      ink: inkDrop(),
      splat: inkSplat(),
      lanternDark: dark ? trimmed(dark) : standIn(200, 380, "#4a3a22", "lantern"),
      lanternLit: lit ? trimmed(lit) : standIn(200, 380, "#e0a640", "lantern"),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      spark: sparkImg,
      mote: softLight("rgba(255,224,160,0.8)", 64),
      warm: softLight("rgba(255,196,96,0.55)", 256),
      vignette: vignette(0.5),
      clips: await loadClips(image, ["sparkle_gold", "ring_gold", "splat_ink", "firework_gold"]),
    };
  },

  level: (context) => new Shelf(context),
};
