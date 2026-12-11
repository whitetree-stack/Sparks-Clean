// Book Catch (Region 1, the Luminous Library). Glowing runes drift down between the shelves. Slide an open book
// along the ledge and press A to snap it shut on the runes that match the one on its cover; wrong ones bounce off
// harmlessly. Each shelf filled lights more of the Lantern of Knowledge. Later shelves change the rune as you go, add
// a second book (L1 / R1 to swap which one you hold), more runes, faster, and finally gusts through the library.

import { canvas, clamp, damp, drawCover, easeBack, easeOut, glowOf, H, lerp, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Sfx } from "../framework/sfx";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";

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
  lanternDark: Img;
  lanternLit: Img;
  shard: Img;
  shardGlow: Img;
  spark: Img;
  mote: Img;
  warm: Img;
  vignette: Img;
}

/** How each shelf plays. Easy mode slows it and widens the catch (see `level`). */
const SHELVES = [
  { kinds: 3, books: 1, fall: 140, every: 1.7, need: 6, retarget: 0, gusts: false },
  { kinds: 4, books: 1, fall: 165, every: 1.45, need: 8, retarget: 4, gusts: false },
  { kinds: 4, books: 2, fall: 160, every: 1.35, need: 10, retarget: 0, gusts: false },
  { kinds: 6, books: 1, fall: 190, every: 1.15, need: 10, retarget: 3, gusts: false },
  { kinds: 8, books: 2, fall: 180, every: 1.2, need: 12, retarget: 0, gusts: true },
];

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
  kind: number; // -1: a light shard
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
}

const CLOSE_S = 0.09, SHUT_S = 0.2, OPEN_S = 0.16;

class Shelf implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: (typeof SHELVES)[number];
  private bookW: number;
  private runeH: number;
  private zoneW: number;
  private zoneUp: number;
  private ledgeTop: number;
  private seat: number;
  private books: Book[] = [];
  private held = 0;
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
    const targets = shuffle([...this.kinds]);
    for (let i = 0; i < this.cfg.books; i++) {
      const x = this.cfg.books === 1 ? W * 0.45 : W * (i === 0 ? 0.3 : 0.62);
      this.books.push({ x, vx: 0, target: targets[i], state: "open", t: 0, glow: 0, shake: 0, flip: 0, catches: 0 });
    }
    const expected = (this.cfg.need / 0.45) * this.cfg.every;
    this.shardAt = expected * rand(0.3, 0.6);
    for (let i = 0; i < 46; i++) this.dust.push({ x: rand(0, W), y: rand(0, H * 0.85), vx: rand(-8, 8), vy: rand(-6, 10), s: rand(6, 16), a: rand(0.15, 0.5) });
    this.lantern = (c.cleared + 0) / c.levels;
    this.hud = {
      hearts: this.hearts,
      heartsMax: this.hearts,
      progress: 0,
      goal: this.cfg.need,
      icons: this.books.map((b) => a.runeUrls[b.target]),
      active: this.books.length > 1 ? 0 : -1,
      note: this.books.length > 1 ? "L1 / R1: swap books" : this.cfg.retarget ? "The rune changes as you go" : "",
    };
  }

  private get speedScale(): number {
    return this.c.easy ? 0.72 : 1;
  }

  // --- input and rules ---------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const playing = this.state === "playing";

    if (playing && this.books.length > 1 && (input.pressed("l1") || input.pressed("r1"))) {
      this.held = input.pressed("l1") ? Math.max(0, this.held - 1) : Math.min(this.books.length - 1, this.held + 1);
      if (input.pressed("l1") && input.pressed("r1")) this.held = 1 - this.held;
      this.sfx.chime(1, { gain: 0.15, length: 0.3 });
    }

    // The held book slides; the other one rests where it was left. Books never pass through each other.
    this.books.forEach((book, i) => {
      const steer = playing && i === this.held ? input.x : 0;
      book.vx = damp(book.vx, steer * (this.c.easy ? 820 : 900), 12, dt);
      book.x += book.vx * dt;
      const min = 230 + (this.books.length > 1 && i === 1 ? this.bookW + 20 : 0);
      const max = 1580 - (this.books.length > 1 && i === 0 ? this.bookW + 20 : 0);
      if (this.books.length > 1) {
        const other = this.books[1 - i];
        if (i === 0) book.x = Math.min(book.x, other.x - this.bookW - 20);
        else book.x = Math.max(book.x, other.x + this.bookW + 20);
      }
      const clamped = clamp(book.x, min, max);
      if (clamped !== book.x) book.vx = 0;
      book.x = clamped;
      this.stepBook(book, dt);
    });

    if (playing && input.pressed("a")) this.snap(this.books[this.held]);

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
    const goal = (this.c.cleared + Math.min(1, this.caught / this.cfg.need)) / this.c.levels;
    this.lantern = damp(this.lantern, goal, 3, dt);
    this.heartShake = Math.max(0, this.heartShake - dt * 3);

    this.fx.update(dt);
    this.stepMotes(dt);

    this.hud.hearts = this.hearts;
    this.hud.progress = this.caught;
    this.hud.icons = this.books.map((b) => this.c.art.runeUrls[b.target]);
    this.hud.active = this.books.length > 1 ? this.held : -1;
  }

  private stepBook(book: Book, dt: number): void {
    book.t += dt;
    book.glow = Math.max(0, book.glow - dt * 2.2);
    book.shake = Math.max(0, book.shake - dt * 3);
    book.flip = Math.max(0, book.flip - dt * 2.5);
    if (book.state === "closing" && book.t >= CLOSE_S) [book.state, book.t] = ["shut", 0];
    else if (book.state === "shut" && book.t >= SHUT_S) [book.state, book.t] = ["opening", 0];
    else if (book.state === "opening" && book.t >= OPEN_S) [book.state, book.t] = ["open", 0];
  }

  /** The pages' middle, where runes go in. */
  private mouth(book: Book): { x: number; y: number } {
    return { x: book.x, y: this.seat - this.openH() * 0.55 };
  }

  private openH(): number {
    const img = this.c.art.open;
    return (this.bookW * img.height) / img.width;
  }

  private snap(book: Book): void {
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
      if (r.kind === -1 || r.kind === book.target) {
        r.state = "caught";
        r.t = 0;
        r.into = this.books.indexOf(book);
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
    const matchers = this.books.map((b) => b.target);
    const onScreen = this.runes.some((r) => r.state === "fall" && matchers.includes(r.kind));
    // About half the runes match; never too long without one.
    const match = !onScreen && this.sinceMatch >= 1 ? true : Math.random() < (this.cfg.kinds <= 3 ? 0.5 : 0.45);
    const others = this.kinds.filter((k) => !matchers.includes(k));
    const kind = isShard ? -1 : match || others.length === 0 ? pick(matchers) : pick(others);
    this.sinceMatch = matchers.includes(kind) ? 0 : this.sinceMatch + 1;
    let x = rand(280, 1500);
    for (let i = 0; i < 6 && Math.abs(x - this.lastX) < 220; i++) x = rand(280, 1500);
    this.lastX = x;
    const fall = this.cfg.fall * this.speedScale * rand(0.9, 1.12) * (isShard ? 0.8 : 1);
    this.runes.push({
      kind, x, y: -this.runeH, base: x, vx: 0, vy: fall, fall, phase: rand(0, 6.28), sway: rand(18, 46) * (isShard ? 1.6 : 1),
      rot: 0, spin: 0, t: 0, state: "fall", into: 0, from: { x, y: 0 },
    });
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
        const book = this.books[r.into];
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
    if (r.kind === -1) {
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
    if (this.cfg.retarget && book.catches % this.cfg.retarget === 0 && this.caught < this.cfg.need) {
      const choices = this.kinds.filter((k) => !this.books.some((b) => b.target === k));
      if (choices.length) {
        book.target = pick(choices);
        book.flip = 1;
        this.sfx.whoosh({ gain: 0.12, length: 0.4, from: 900, to: 2400 });
      }
    }
    if (this.caught >= this.cfg.need) this.win();
  }

  /** A rune that reached the ledge without being caught fades away. A matching one costs a heart. */
  private land(r: Rune): void {
    r.state = "fizzle";
    r.t = 0;
    const a = this.c.art;
    for (let i = 0; i < 7; i++) this.fx.add({ x: r.x + rand(-30, 30), y: r.y + rand(-10, 20), vx: rand(-40, 40), vy: rand(-90, -40), img: a.mote, size: rand(20, 40), life: rand(0.5, 0.9), drag: 0.4, grow: 1.6 });
    if (this.state !== "playing" || r.kind === -1) return;
    if (this.books.some((b) => b.target === r.kind)) {
      this.hearts--;
      this.lost++;
      this.heartShake = 1;
      this.sfx.oops();
      if (this.hearts <= 0) this.lose();
    }
  }

  private win(): void {
    this.state = "won";
    for (const r of this.runes) if (r.state === "fall" || r.state === "bounce") [r.state, r.t] = ["fizzle", 0];
    this.fx.burst(1790, this.ledgeTop - 220, this.c.art.spark, { count: 30, speed: 520, size: 40, life: 1.1, gravity: 120 });
  }

  private lose(): void {
    this.state = "lost";
    for (const r of this.runes) if (r.state === "fall" || r.state === "bounce") [r.state, r.t] = ["fizzle", 0];
  }

  stars(): number {
    const slack = this.c.easy ? 2 : 1;
    return this.lost === 0 ? 3 : this.lost <= slack ? 2 : 1;
  }

  /** Gusts on the last shelf: a whisper of warning, then the air pushes every rune one way. */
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
        w.next = rand(3.5, 6);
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

    // The active book's place on the ledge glows softly when there are two.
    this.books.forEach((book, i) => this.drawBook(g, book, i === this.held && this.books.length > 1, t));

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

  private drawBook(g: CanvasRenderingContext2D, book: Book, highlight: boolean, t: number): void {
    const a = this.c.art;
    const w = this.bookW, h = this.openH();
    const shake = book.shake > 0 ? Math.sin(t * 60) * 8 * book.shake : 0;
    const x = book.x + shake;
    const lean = clamp(book.vx / 5000, -0.08, 0.08);

    // Shadow on the ledge, and a gold pool under the book in hand
    g.save();
    if (highlight) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 4);
      g.drawImage(a.warm, x - w * 0.85, this.seat - 90, w * 1.7, 150);
      g.drawImage(a.warm, x - w * 0.85, this.seat - 90, w * 1.7, 150);
      g.globalCompositeOperation = "source-over";
    }
    g.globalAlpha = 0.5;
    g.fillStyle = "#1a0d03";
    g.beginPath();
    g.ellipse(x, this.seat - 4, w * 0.48, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // The catch zone, faintly, so the reach can be judged; brighter in easy mode.
    if (book.state === "open" && this.state === "playing") {
      g.save();
      g.globalCompositeOperation = "lighter";
      const top = this.seat - h - this.zoneUp;
      const grad = g.createLinearGradient(0, top, 0, this.seat - h * 0.4);
      const strength = (this.c.easy ? 0.16 : 0.07) * (highlight || this.books.length === 1 ? 1 : 0.4);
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

    // The book: open, folding shut, shut (standing, cover out), or unfolding.
    const fold = book.state === "closing" ? book.t / CLOSE_S : book.state === "opening" ? 1 - book.t / OPEN_S : book.state === "shut" ? 1 : 0;
    g.save();
    g.translate(x, this.seat);
    g.rotate(lean);
    if (book.state === "shut") {
      // Pops up standing with its cover to us, then settles.
      const pop = easeBack(Math.min(1, book.t / 0.14));
      const ch = h * 1.55 * lerp(0.75, 1, pop);
      const cw = (ch * a.closed.width) / a.closed.height;
      const squash = 1 + 0.08 * Math.sin(Math.min(1, book.t / SHUT_S) * Math.PI);
      g.drawImage(a.closed, -cw / 2 * squash, -ch / squash, cw * squash, ch / squash);
      // A warm shine on the cover as it claps shut
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6 * (1 - Math.min(1, book.t / SHUT_S));
      g.drawImage(a.warm, -cw * 0.7, -ch * 0.95, cw * 1.4, cw * 1.4);
    } else {
      // Each half of the open book turns up about the spine.
      const ang = easeOut(fold);
      const lift = -h * 0.35 * Math.sin(ang * Math.PI);
      const sx = Math.cos((ang * Math.PI) / 2);
      const img = a.open;
      const half = img.width / 2;
      for (const side of [-1, 1]) {
        g.save();
        g.translate(0, lift * 0.3);
        g.scale(side === -1 ? sx : sx, 1);
        const srcX = side === -1 ? 0 : half;
        g.drawImage(img, srcX, 0, half, img.height, side === -1 ? -w / 2 : 0, -h, w / 2, h);
        g.restore();
      }
    }
    g.restore();

    // A flash of light from the pages on a catch
    if (book.glow > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = book.glow;
      const r = 220 + 120 * (1 - book.glow);
      g.drawImage(a.warm, x - r, this.seat - h * 0.7 - r, r * 2, r * 2);
      g.restore();
    }

    this.drawMedallion(g, book, x, t, highlight || this.books.length === 1);
  }

  /** The book's rune, on a gold-rimmed disc pinned to the ledge's front below it. */
  private drawMedallion(g: CanvasRenderingContext2D, book: Book, x: number, t: number, held: boolean): void {
    const a = this.c.art;
    const y = this.seat + 64;
    const r = 46;
    const turn = book.flip > 0 ? Math.cos(book.flip * Math.PI) : 1; // spins over when the rune changes
    g.save();
    g.translate(x, y);
    if (held && this.books.length > 1) {
      // The book in hand: its disc shines.
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.8 + 0.2 * Math.sin(t * 5);
      g.drawImage(a.warm, -r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
      g.restore();
    }
    if (!held) g.globalAlpha = 0.6;
    g.scale(Math.abs(turn) * 0.98 + 0.02, 1);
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
    const face = g.createRadialGradient(-12, -14, 4, 0, 0, r);
    face.addColorStop(0, "#fbf3dc");
    face.addColorStop(1, "#dcc391");
    g.fillStyle = face;
    g.beginPath();
    g.arc(0, 0, r - 2, 0, Math.PI * 2);
    g.fill();
    const img = a.runes[book.target];
    const rh = r * 1.45;
    const rw = (rh * img.width) / img.height;
    g.globalAlpha *= 0.85 + 0.15 * Math.sin(t * 3);
    g.drawImage(img, -rw / 2, -rh / 2, rw, rh);
    g.restore();
  }

  private drawRune(g: CanvasRenderingContext2D, r: Rune, t: number): void {
    const a = this.c.art;
    const isShard = r.kind === -1;
    const img = isShard ? a.shard : a.runes[r.kind];
    const glow = isShard ? a.shardGlow : a.runeGlow[r.kind];
    let alpha = 1, size = this.runeH * (isShard ? 0.8 : 1);
    if (r.state === "caught") size *= lerp(1, 0.25, easeOut(Math.min(1, r.t / 0.22)));
    if (r.state === "fizzle") {
      alpha = Math.max(0, 1 - r.t / 0.5);
      size *= 1 + r.t * 0.6;
    }
    // In easy mode the runes to catch shine brighter.
    const wanted = !isShard && this.books.some((b) => b.target === r.kind);
    const boost = this.c.easy && wanted && r.state === "fall" ? 1.5 : 1;
    const pulse = 0.75 + 0.25 * Math.sin(t * 4 + r.phase);
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.rot);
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
  levelName: (i) => `Shelf ${i + 1}`,
  goal: (i) =>
    [
      "Snap the book shut on the runes that match its cover.",
      "Watch closely: the book wants a new rune as you go.",
      "Two books now! Each one catches its own rune.",
      "More runes, and faster. Keep your eyes on the cover.",
      "A wind is blowing through the library! Two books, every rune.",
    ][i] ?? "Catch the matching runes.",
  hint: (i) =>
    i === 2 || i === 4
      ? "Swap books with L1 and R1 before a rune lands. The disc on the shelf shows each book's rune."
      : "Wait until the rune is just above the pages, then press A. Easy mode makes the book bigger.",
  controls: (i) => [
    ["◀ ▶", "slide the book"],
    ["A", "snap it shut"],
    ...((i === 2 || i === 4 ? [["L1 R1", "swap books"]] : []) as [string, string][]),
  ],
  doneText: "The Lantern of Knowledge shines again!",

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
      backdrop: backdrop ?? standIn(1920, 1080, "#3a2412"),
      strip: stripArt,
      ledgeAt: solidFrom(stripArt),
      open: open ? trimmed(open) : standIn(400, 190, "#c9a46a", "open"),
      closed: closed ? trimmed(closed) : standIn(240, 320, "#7a2a18", "shut"),
      runes: runeArt,
      runeGlow: runeArt.map((r) => glowOf(r, { blur: 14, size: 200, boost: 1.4 })),
      runeUrls: runeArt.map((r) => r.toDataURL()),
      lanternDark: dark ? trimmed(dark) : standIn(200, 380, "#4a3a22", "lantern"),
      lanternLit: lit ? trimmed(lit) : standIn(200, 380, "#e0a640", "lantern"),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      spark: sparkImg,
      mote: softLight("rgba(255,224,160,0.8)", 64),
      warm: softLight("rgba(255,196,96,0.55)", 256),
      vignette: vignette(0.5),
    };
  },

  level: (context) => new Shelf(context),
};
