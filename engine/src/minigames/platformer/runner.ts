// What every side-view platformer level shares: reading the pad, stepping the physics, the hero's animation, getting
// hurt (a knock back, or back to the last safe spot after a fall or thorns), the B tool (Tristan's Cutter slash or
// Henry's lantern flare), dust and sparkle dots, and the win and lose timers. The Climb and Skybridge Crossing build
// their own worlds on top.

import { clamp, damp, rand } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext } from "../framework/types";
import { FxPlayer, type FxName, type FxSheets } from "./fx";
import { drawHero, drawSwing, FEET, heroMid, SHINE, shineFrame, type Anim, type HeroArt } from "./hero";
import { newBody, P, step, type Body, type Grid, type Pad } from "./physics";

/** Screen pixels per art pixel, and the view in art pixels. */
export const S = 4;
export const VIEW = { w: 480, h: 270 };
export const INVULN = 1.3;
/** How long the B tool shows. Either can be used again after the slash's time. */
export const TOOL_TIME = { slash: 0.32, shine: 0.46 };

export interface RunnerArt {
  heroes: Record<"tristan" | "henry", HeroArt>;
  /** A soft warm light, for the lantern flare. */
  warm: CanvasImageSource;
  /** The pack's pixel effects (fx.ts); any that are missing fall back to dots. */
  fx?: FxSheets;
}

export interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  colour: string;
  grav: number;
}

export interface Spot {
  x: number;
  y: number;
  facing: 1 | -1;
}

export abstract class Runner<Art extends RunnerArt> implements Level {
  abstract hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  protected body: Body;
  protected time = 0;
  protected hurtT = -1;
  protected invuln = 0;
  protected lost = 0;
  protected safe: Spot;
  protected fade = 0;
  protected respawnAt: Spot | null = null;
  protected dots: Dot[] = [];
  protected fx: FxPlayer;
  /** He's out of sight this long: arriving in the warp after a fall. */
  protected hiddenT = 0;
  protected tool = { t: -1, kind: "slash" as "slash" | "shine" };
  protected landT = -1;
  protected kickT = -1;
  /** Since the double jump, for a quick tuck. */
  protected doubleT = -1;
  protected settle = 0;
  protected runPhase = 0;
  /** Left/right held this update: while turning round he keeps running instead of flashing a standing frame. */
  protected steer = 0;
  /** Squash (above 0) and stretch (below 0) on jumps and landings, a quick spring back to 0. Only looks: the box never
   *  changes. A game opts in with `springy`. */
  protected springy = false;
  protected spring = { s: 0, v: 0 };
  protected wonT = -1;
  protected lostT = -1;
  /** Hazards move this much slower in easy mode. */
  protected speed: number;

  constructor(
    protected c: LevelContext<Art>,
    protected grid: Grid,
    start: { x: number; y: number },
  ) {
    this.body = newBody(start.x, start.y);
    this.body.mode = "ground";
    this.safe = { x: start.x, y: start.y, facing: 1 };
    this.speed = c.easy ? 0.75 : 1;
    this.fx = new FxPlayer(c.art.fx ?? {});
  }

  /** Playing, not winning or losing. */
  protected get playing(): boolean {
    return this.state === "playing" && this.wonT < 0 && this.lostT < 0;
  }

  /** The pad, with the hero's hands tied while he's hurt, coming back, or done. */
  protected readPad(input: Input): Pad {
    const pad: Pad = {
      x: input.x > 0.35 ? 1 : input.x < -0.35 ? -1 : 0,
      up: input.held("up") || input.y < -0.6,
      down: input.held("down") || input.y > 0.6,
      jump: input.pressed("a"),
      jumpHeld: input.held("a"),
    };
    if (!this.playing || this.respawnAt || this.hurtT >= 0) {
      pad.x = 0;
      pad.jump = pad.up = false;
      if (this.hurtT >= 0) pad.jumpHeld = false;
    }
    return pad;
  }

  /** The respawn fade: out, move, back in. Returns true on the frame he's moved. */
  protected respawning(dt: number): boolean {
    if (this.respawnAt) {
      this.fade = Math.min(1, this.fade + dt * 4);
      if (this.fade >= 1) {
        Object.assign(this.body, newBody(this.respawnAt.x, this.respawnAt.y), { mode: "ground", facing: this.respawnAt.facing });
        // he arrives in a blue shimmer as the screen comes back
        if (this.fx.play("warp", this.respawnAt.x, this.respawnAt.y - 26)) this.hiddenT = 0.3;
        this.respawnAt = null;
        return true;
      }
    } else this.fade = Math.max(0, this.fade - dt * 3);
    return false;
  }

  /**
   * Physics in steps no longer than a 60th. `before(h)` runs ahead of each step (to move platforms) and `push` gives
   * the wind. Returns true if thorns were touched.
   */
  protected physics(dt: number, pad: Pad, before?: (h: number) => void, push: () => number = () => 0): boolean {
    const b = this.body, was = b.mode;
    let thorns = false;
    this.steer = pad.x;
    for (let left = dt; left > 1e-6; ) {
      const h = Math.min(left, 1 / 60);
      before?.(h);
      if (step(this.grid, b, pad, h, push())) thorns = true;
      this.events(b);
      pad.jump = false;
      left -= h;
    }
    if (was === "climb" && b.mode === "ground") this.settle = -3 * b.wallSide;
    this.settle = damp(this.settle, 0, 14, dt);
    if (b.mode === "ground" && Math.abs(b.vx) > 5) this.runPhase += (Math.abs(b.vx) / P.runMax) * dt * 14;
    return thorns;
  }

  /** Timers, dots, and the won/lost hand-off. Call once per update, last. */
  protected tick(dt: number): void {
    if (this.tool.t >= 0) { this.tool.t += dt; if (this.tool.t > TOOL_TIME[this.tool.kind]) this.tool.t = -1; }
    if (this.hurtT >= 0) { this.hurtT += dt; if (this.hurtT > 0.4) this.hurtT = -1; }
    if (this.landT >= 0) { this.landT += dt; if (this.landT > 0.14) this.landT = -1; }
    if (this.kickT >= 0) { this.kickT += dt; if (this.kickT > 0.28) this.kickT = -1; }
    if (this.doubleT >= 0) { this.doubleT += dt; if (this.doubleT > 0.3 || this.body.mode !== "air") this.doubleT = -1; }
    if (this.springy) {
      const p = this.spring;
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        p.v += (-420 * p.s - 26 * p.v) * h;
        p.s += p.v * h;
      }
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.hiddenT = Math.max(0, this.hiddenT - dt);
    this.fx.update(dt);
    this.dots = this.dots.filter((d) => {
      d.life -= dt;
      d.vy += d.grav * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      return d.life > 0;
    });
    if (this.wonT >= 0) {
      this.wonT += dt;
      if (this.wonT > 1.4 && this.state === "playing") this.state = "won";
    }
    if (this.lostT >= 0) {
      this.lostT += dt;
      if (this.lostT > 1.4 && this.state === "playing") this.state = "lost";
    }
  }

  /** Sounds and dust for what the body just did. */
  protected events(b: Body): void {
    const sfx = this.c.sfx;
    if (b.jumped || b.kicked || b.doubled) this.spring = { s: b.jumped ? -0.24 : -0.18, v: 0 };
    else if (b.landed > 120) this.spring = { s: clamp(b.landed / 900, 0.14, 0.26), v: 0 };
    if (b.jumped) { sfx.whoosh({ gain: 0.08, length: 0.25, from: 500, to: 1300 }); sfx.sample("jump", 0.25); if (!(Math.abs(b.vx) > 60 && this.fx.play("dash", b.x - b.facing * 12, b.y - 15, { flip: b.facing < 0, scale: 0.5 }))) this.dust(b.x, b.y, 4); }
    if (b.kicked) { sfx.whoosh({ gain: 0.1, length: 0.25, from: 600, to: 1500 }); this.kickT = 0; if (!this.fx.play("land", b.x + b.wallSide * 2, b.y - 14, { angle: (-b.wallSide * Math.PI) / 2, scale: 0.75 })) this.dust(b.x + b.wallSide * 6, b.y - 14, 5); }
    if (b.doubled) {
      sfx.whoosh({ gain: 0.1, length: 0.3, from: 700, to: 1800 });
      this.doubleT = 0;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        this.dots.push({ x: b.x + Math.cos(a) * 6, y: b.y - 2 + Math.sin(a) * 2, vx: Math.cos(a) * 55, vy: Math.sin(a) * 14 + 10, life: 0.35, max: 0.35, colour: "255,250,230", grav: 0 });
      }
    }
    if (b.landed > 120) { sfx.thud(Math.min(0.3, b.landed / 900)); this.landT = 0; if (!this.fx.play("land", b.x, b.y - 5, { scale: b.landed > 200 ? 1 : 0.75 })) this.dust(b.x, b.y, 6); }
    if (b.grabbed) sfx.thud(0.12);
    if (b.climbed) sfx.pop(0.08);
  }

  protected dust(x: number, y: number, n: number, colour = "190,170,150"): void {
    for (let i = 0; i < n; i++) this.dots.push({ x: x + rand(-5, 5), y: y - rand(0, 3), vx: rand(-30, 30), vy: rand(-30, -5), life: 0.4, max: 0.4, colour, grav: 40 });
  }

  protected burst(x: number, y: number, n: number, colour: string, speed = 80, life = 0.5, grav = 0): void {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(speed * 0.4, speed);
      this.dots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, colour, grav });
    }
  }

  /** Lose a heart. `back`: return to the last safe spot (a fall, thorns); otherwise a knock back away from `from`. */
  protected hurt(back: boolean, from?: number): void {
    const b = this.body;
    this.lost++;
    this.hud.hearts = Math.max(0, this.hud.hearts - 1);
    this.invuln = INVULN;
    this.hurtT = 0;
    this.c.sfx.oops();
    for (let i = 0; i < 8; i++) this.dots.push({ x: b.x + rand(-6, 6), y: b.y - rand(5, 28), vx: rand(-60, 60), vy: rand(-80, -20), life: 0.5, max: 0.5, colour: "255,120,100", grav: 160 });
    if (this.hud.hearts === 0) {
      this.lostT = 0;
      return;
    }
    if (back) this.respawnAt = { ...this.safe };
    else {
      const dir = from !== undefined ? (b.x >= from ? 1 : -1) : -b.facing;
      if (b.mode === "hang" || b.mode === "climb" || b.mode === "wall") b.x -= b.wallSide * 2;
      b.mode = "air";
      b.carry = b.wallCoyote = b.lean = 0;
      b.sprung = false;
      b.vx = dir * 110;
      b.vy = -170;
      b.lock = 0.25;
      b.wallSide = (-dir) as 1 | -1;
    }
  }

  /** Start the B tool if it's free. Returns true if it started. */
  protected startTool(input: Input): boolean {
    const b = this.body;
    if (!input.pressed("b") || (this.tool.t >= 0 && this.tool.t < TOOL_TIME.slash) || b.mode === "hang" || b.mode === "climb") return false;
    const henry = this.c.player === "henry";
    this.tool = { t: 0, kind: henry ? "shine" : "slash" };
    this.c.sfx.whoosh({ gain: 0.12, length: 0.25, from: henry ? 900 : 300, to: henry ? 2200 : 1500 });
    if (henry) {
      const x = b.x + b.facing * 20, y = b.y - 24;
      // behind him (Ryan): the light comes from the lantern, as it swings out in front of him
      if (this.fx.play("flare", x, y, { back: true, delay: 0.07 })) this.fx.play("ring", x, y, { back: true, delay: 0.07 });
      else this.burst(x, y, 14, "255,214,130", 110, 0.45);
    }
    return true;
  }

  /**
   * Does the tool touch this box (art px) on this frame? Call it every frame while `toolOn`. The Cutter's reach is the
   * blade in Tristan's slash frames: from just behind him to 56 px in front, head height down to his feet (Ryan: a
   * critter the blade visibly touches is hit), live through the swing. The lantern lights all round Henry at first.
   */
  protected toolHits(box: { x0: number; y0: number; x1: number; y1: number }): boolean {
    if (!this.toolOn) return false;
    const b = this.body;
    if (this.tool.kind === "shine") {
      const cx = b.x + b.facing * 8, cy = b.y - 20;
      return Math.hypot(clamp(cx, box.x0, box.x1) - cx, clamp(cy, box.y0, box.y1) - cy) < 62;
    }
    const front = b.x + b.facing * 60, back = b.x - b.facing * 8;
    return box.x1 > Math.min(front, back) && box.x0 < Math.max(front, back) && box.y1 > b.y - 46 && box.y0 < b.y + 4;
  }

  /** Where the swung lantern is (its flame), or null when it isn't out. */
  protected lanternOut(): { x: number; y: number } | null {
    if (this.tool.t < 0 || this.tool.kind !== "shine") return null;
    const { hand } = SHINE[shineFrame(this.tool.t)], h = this.heroAnim();
    return h.anim === "shine" ? { x: h.x + h.facing * (hand.x - heroMid(this.c.art.heroes.henry, "shine")), y: h.y + hand.y - FEET.y + 7 } : null;
  }

  /** The point form of toolHits. */
  protected toolReaches(x: number, y: number): boolean {
    return this.toolHits({ x0: x, y0: y, x1: x, y1: y });
  }

  /** The tool can hit things now: the slash frames' swing, or the lantern's first bright moment. */
  protected get toolOn(): boolean {
    return this.tool.t >= 0 && this.tool.t <= (this.tool.kind === "slash" ? 0.27 : 0.2);
  }

  /** A critter (or spider) sent away at (x, y): smoke, with the Cutter's impact first if it was the blade. */
  protected shooFx(x: number, y: number, smoke = true): boolean {
    if (this.toolOn && this.tool.kind === "slash") this.fx.play("hit", x, y, { flip: this.body.facing < 0 });
    return smoke ? this.fx.play("smoke", x, y - 6, { delay: 0.05 }) : this.fx.has("hit");
  }

  /** Play an effect, or run the old dots if its sheet is missing. */
  protected effect(name: FxName, x: number, y: number, fallback: () => void): void {
    if (!this.fx.play(name, x, y)) fallback();
  }

  protected win(): void {
    if (this.wonT >= 0) return;
    this.wonT = 0;
    this.c.sfx.fanfare();
  }

  stars(): number {
    return this.lost === 0 ? 3 : this.lost === 1 ? 2 : 1;
  }

  abstract update(dt: number, input: Input): void;
  abstract draw(g: CanvasRenderingContext2D, dt: number): void;

  // --- drawing (in art pixels, smoothing off) ---------------------------------------------------------------------

  protected heroAnim(): { anim: Anim; frame: number; anchor: { x: number; y: number }; x: number; y: number; facing: 1 | -1 } {
    const b = this.body, art = this.c.art.heroes[this.c.player];
    const at = (anim: Anim, frame: number) => Math.min(art[anim].length - 1, Math.max(0, Math.floor(frame)));
    const base = { anchor: FEET, x: b.x + this.settle, y: b.y, facing: b.facing };
    if (this.hurtT >= 0) return { ...base, anim: "hurt", frame: at("hurt", this.hurtT * 14) };
    if (b.mode === "hang") return { anim: "grab", frame: at("grab", b.t * 22), anchor: { x: 75, y: 48 }, x: b.corner.x, y: b.corner.y, facing: b.wallSide };
    if (b.mode === "climb") return { anim: "climb", frame: at("climb", (b.t / P.climbTime) * 11), anchor: { x: 75, y: 48 }, x: b.corner.x, y: b.corner.y, facing: b.wallSide };
    // the slide frames are drawn facing the wall; Ryan wants them turned away from it, with the back to the wall
    if (b.mode === "wall") return { ...base, anim: "wall", frame: Math.floor(this.time * 8) % 4, anchor: { x: 64, y: 80 }, facing: (-b.wallSide) as 1 | -1 };
    // Tristan swings the Cutter, Henry the lantern (standing still, he holds it out until its flash is over)
    if (this.tool.t >= 0 && this.tool.kind === "shine" && (this.tool.t < 0.28 || (b.mode === "ground" && !this.steer))) return { ...base, anim: "shine", frame: at("shine", shineFrame(this.tool.t)) };
    if (this.tool.t >= 0 && this.tool.kind === "slash") return { ...base, anim: "slash", frame: at("slash", (this.tool.t / 0.3) * art.slash.length) };
    if (b.mode === "ground") {
      if (this.landT >= 0) return { ...base, anim: "land", frame: at("land", this.landT * 28) };
      if (Math.abs(b.vx) > 8 || (this.steer && b.vx)) return { ...base, anim: "run", frame: Math.floor(this.runPhase) % art.run.length };
      return { ...base, anim: "idle", frame: Math.floor(this.time * 8) % art.idle.length };
    }
    if (this.kickT >= 0) return { ...base, anim: "kick", frame: at("kick", this.kickT * 14) };
    if (this.doubleT >= 0) return { ...base, anim: "rise", frame: at("rise", this.doubleT * 16) };
    if (b.vy < -70) return { ...base, anim: "rise", frame: at("rise", (1 - Math.min(1, -b.vy / P.jump)) * 5) };
    if (b.vy < 70) return { ...base, anim: "apex", frame: at("apex", ((b.vy + 70) / 140) * 4) };
    return { ...base, anim: "fall", frame: Math.floor(this.time * 10) % 3 };
  }

  protected drawHero(g: CanvasRenderingContext2D): void {
    const h = this.heroAnim();
    const art = this.c.art.heroes[this.c.player];
    // flip about the middle of his body, not a fixed cell point (see heroMid)
    if (h.anchor === FEET) h.anchor = { x: heroMid(art, h.anim), y: FEET.y };
    if (this.hiddenT > 0) return;
    const blink = this.invuln > 0 && this.hurtT < 0 && Math.floor(this.time * 14) % 2 === 0;
    const frame = this.c.art.heroes[this.c.player][h.anim][h.frame];
    // feet stay where they are; hands on a ledge or a wall don't stretch
    const loose = this.springy && h.anchor.y === FEET.y && h.anim !== "wall";
    const s = loose ? this.spring.s : 0;
    drawHero(g, frame, h.x, h.y, h.facing, h.anchor, blink ? 0.35 : 1, 1 + s * 0.8, 1 - s);
    if (h.anim === "shine") drawSwing(g, this.tool.t, h.x, h.y, h.facing, h.anchor.x);
  }

  /** Henry's lantern flare, behind him: a soft burst of light and the pack's flash. Call before drawHero. */
  protected drawToolFx(g: CanvasRenderingContext2D): void {
    this.fx.draw(g, true);
    if (this.tool.t < 0 || this.tool.kind === "slash") return;
    const b = this.body, k = this.tool.t / TOOL_TIME.shine, at = this.lanternOut() ?? { x: b.x + b.facing * 8, y: b.y - 20 };
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = (1 - k) * 0.9;
    const r = 20 + k * 50;
    g.drawImage(this.c.art.warm, at.x - r, at.y - r, r * 2, r * 2);
    g.restore();
  }

  /** Dots, then the pixel effects over them. */
  protected drawDots(g: CanvasRenderingContext2D): void {
    for (const d of this.dots) {
      g.fillStyle = `rgba(${d.colour},${clamp(d.life / d.max, 0, 1)})`;
      g.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
    }
    this.fx.draw(g);
  }

  protected drawFade(g: CanvasRenderingContext2D, colour = "6,4,8"): void {
    if (this.fade <= 0) return;
    g.fillStyle = `rgba(${colour},${this.fade})`;
    g.fillRect(0, 0, VIEW.w * S, VIEW.h * S);
  }
}
