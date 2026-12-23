// Vine Blaster (Region 2, top of the Ironwood canopy). The Beacon stands caged in black metal vines, and more creep in
// from the edges of the sky. We stand behind the brothers on a great bough: the stick moves the aiming ring and the
// boy's arms follow it. R2 fires (Tristan's Sparkfire Cutter, Henry's lantern); holding A charges a big shot, the
// only thing that stops the thick old vines. Spitting vines lob slow spores at the Beacon, to be shot down. Hits fill
// the Beacon's flare: L1 lets it go, a ring of light that drives every vine back. A vine that reaches the Beacon
// drains its light. The last wave is the Bramble Heart: three great vines that can only be hurt while their pods are
// open. Five waves in the story and more on the Minigames page (vineWaves.ts); the brothers take turns.

import { VineRig, type VineArt } from "../rig/vine";
import { vineDef } from "../rig/vineDef";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { loadBoy } from "../rig/boyDef";
import { LightBoy, loadLightBoy, type LightBoyArt } from "../rig/lightBoy";
import { STORY_WAVES, WAVES, type Side, type WaveSpec } from "./vineWaves";
import { Callouts, drawBadges, drawPickup, Effects, loadPickups, PICKUPS, type PickupArt, type PickupId } from "./pickups";
import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCover, H, Particles, pick, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";

type Kind = "vine" | "tendril" | "spitter" | "old" | "heart";

const KINDS: Record<Kind, { scale: number; hp: number; speed: number }> = {
  vine: { scale: 0.78, hp: 3, speed: 1 },
  tendril: { scale: 0.55, hp: 1, speed: 1.9 },
  spitter: { scale: 0.7, hp: 2, speed: 0.9 },
  old: { scale: 1.08, hp: 2, speed: 0.6 }, // hp in charged shots: plain orbs only make it flinch
  heart: { scale: 1.2, hp: 6, speed: 0.8 }, // only hurt while its pod is open
};

const BEACON = { x: 960, y: 470, r: 150 };
const CHARGE_S = 0.75;
/** The top of the bough the boys stand on. */
const GROUND = 1002;
/** Where each boy stands, and how tall he is (Henry is only a little shorter). */
const STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 560, height: 290 }, henry: { x: 1360, height: 275 } };
/** Spitters stop this far from the Beacon's middle and lob spores from there. */
const SPIT_AT = BEACON.r + 420;

interface Art {
  backdrop: Img;
  crown: HTMLCanvasElement;
  bough: HTMLCanvasElement;
  beacon: [Img, Img, Img]; // caged, half free, free
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  /** The newer painted boys; used when both have all their pictures. */
  lightBoys: Record<Player, LightBoyArt> | null;
  vine: VineArt;
  pickups: PickupArt;
  orb: Record<Player, HTMLCanvasElement>;
  orbBig: Record<Player, HTMLCanvasElement>;
  spark: Record<Player, HTMLCanvasElement>;
  violet: HTMLCanvasElement;
  spore: HTMLCanvasElement;
  warm: HTMLCanvasElement;
  shard: HTMLCanvasElement;
  shardGlow: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
  clips: Clips;
}

// --- pictures made in code -------------------------------------------------------------------------------------------

/** The top of the great tree: the Beacon stands on the crown of the climb's trunk picture. */
function paintCrown(trunk: Img | null): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  if (trunk) {
    const s = 0.95;
    const w = trunk.width * s;
    g.drawImage(trunk, 0, 0, trunk.width, (H - 700) / s, W / 2 - w / 2 + 8, 700, w, H - 700);
    return c;
  }
  g.strokeStyle = "#3d3a3a";
  g.lineCap = "round";
  g.lineWidth = 150;
  g.beginPath();
  g.moveTo(960, 1100);
  g.lineTo(955, 735);
  g.stroke();
  return c;
}

/**
 * The bough in the foreground the boys stand on: a straight stretch of the trunk picture laid on its side, with a lit
 * top edge and shade below, so their feet have something solid under them.
 */
function paintBough(trunk: Img | null): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  const top = GROUND - 14, depth = H - top + 40;
  g.save();
  g.filter = "blur(14px)";
  g.fillStyle = "rgba(0,0,0,0.7)";
  g.fillRect(-40, top - 30, W + 80, 60);
  g.restore();
  if (trunk) {
    // only the solid middle of the trunk: its ragged sides would leave gaps under the boys' feet
    const sx = trunk.width * 0.36, sw = trunk.width * 0.24, sy = trunk.height * 0.5, sh = trunk.height * 0.4;
    g.save();
    g.translate(0, top + depth);
    g.rotate(-Math.PI / 2);
    g.drawImage(trunk, sx, sy, sw, sh, 0, -20, depth + 10, W + 40);
    g.restore();
  } else {
    g.fillStyle = "#3d3a3a";
    g.fillRect(0, top, W, depth);
  }
  // the rounded top catches the Beacon's light; the front falls into shade
  const grad = g.createLinearGradient(0, top, 0, H);
  grad.addColorStop(0, "rgba(255,220,160,0.28)");
  grad.addColorStop(0.12, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,10,0.55)");
  g.fillStyle = grad;
  g.fillRect(0, top, W, H - top);
  return c;
}

function sporeArt(): HTMLCanvasElement {
  const c = canvas(96, 96);
  const g = c.getContext("2d")!;
  const glow = g.createRadialGradient(48, 48, 4, 48, 48, 46);
  glow.addColorStop(0, "rgba(220,170,255,0.95)");
  glow.addColorStop(0.35, "rgba(150,60,220,0.7)");
  glow.addColorStop(1, "rgba(90,20,140,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 96, 96);
  g.fillStyle = "#26103a";
  g.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = i % 2 ? 13 : 20;
    g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r);
  }
  g.fill();
  return c;
}

function standIn(w: number, h: number, colour: string, label = ""): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(4, 4, w - 8, h - 8, Math.min(w, h) / 4);
  g.fill();
  if (label) {
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.font = `bold ${Math.round(w / 6)}px Georgia`;
    g.textAlign = "center";
    g.fillText(label, w / 2, h / 2);
  }
  return c;
}

/** A plain night sky for when the backdrop picture is missing. Solid to the very edges: nothing else clears them. */
function plainSky(colour: string): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, W, H);
  return c;
}

/** Plain shapes in the vine parts' sizes, so the game plays before the parts sheet is cut. */
function standInVine(): VineArt {
  const stem = (w: number, h: number, thick: number) => {
    const c = canvas(w, h);
    const g = c.getContext("2d")!;
    g.strokeStyle = "#2b2230";
    g.lineCap = "round";
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(26, h / 2);
    g.lineTo(w - 26, h / 2);
    g.stroke();
    return c;
  };
  const blob = (w: number, h: number, colour: string) => {
    const c = canvas(w, h);
    const g = c.getContext("2d")!;
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, Math.PI * 2);
    g.fill();
    return c;
  };
  return {
    segThick: stem(340, 137, 90), segMid: stem(263, 94, 64), segThin: stem(234, 65, 40),
    pod: blob(299, 235, "#3a2a40"), podOpen: blob(305, 295, "#5a2a6a"), podWithered: blob(275, 228, "#2a2420"),
    podHalo: softLight("rgba(190,90,255,0.8)", 256), leaf: blob(313, 163, "#2d3a2a"), thorn: blob(209, 135, "#222"),
    tendril: stem(280, 116, 14), root: blob(339, 192, "#221a14"),
  };
}

// --- one wave --------------------------------------------------------------------------------------------------------

interface Vine {
  kind: Kind;
  rig: VineRig;
  /** Where its stem comes in from, off screen, and the way it points (towards the Beacon). */
  from: { x: number; y: number };
  dir: { x: number; y: number };
  angle: number;
  advance: number;
  hp: number;
  /** Seconds before it may reach for the Beacon again (spitters: spit again). */
  rest: number;
  striking: boolean;
  gone: boolean;
  hitFlash: number;
  /** Seconds since it withered, and how far it has faded away (0 to 1). */
  limpT: number;
  fade: number;
  /** Bramble Heart vines: seconds left with the pod open (the only time they can be hurt), and until the next. */
  openT: number;
  nextOpen: number;
}

interface Orb {
  x: number; y: number; vx: number; vy: number;
  big: boolean; t: number; life: number;
  hit: Set<Vine>;
}

interface Spore { x: number; y: number; vx: number; vy: number; t: number; popped: boolean }

class Wave implements Level {
  state: Level["state"] = "playing";
  shards = 0;
  hud: Hud;

  private cfg: WaveSpec;
  private queue: Kind[];
  private vines: Vine[] = [];
  private orbs: Orb[] = [];
  private spores: Spore[] = [];
  private fx = new Particles();
  private aim = { x: BEACON.x + 320, y: BEACON.y - 80 };
  private fireIn = 0;
  private charge = 0;
  private spawnIn = 1;
  private energy: number;
  private lostEnergy = 0;
  private cleared = 0;
  private total: number;
  private time = 0;
  private beaconShake = 0;
  private beaconGlow = 0;
  private light = 0;
  private recoil = 0;
  private wisp: { x: number; y: number; t: number; vx: number; caught: boolean } | null = null;
  private wispAt: number;
  /** The Beacon's flare: filled by hits, let go with L1. */
  private flare = 0;
  private flareRing = -1;
  private boys: Record<Player, BoyRig>;
  private lightBoys: Record<Player, LightBoy> | null = null;
  private sway = { t: 0, v: 0 };
  /** Power-ups that drift down from withered pods, and Gloom Motes that float across: shoot one to take it. */
  private drops: { id: PickupId; x: number; y: number; vx: number; t: number; life: number }[] = [];
  private effects = new Effects();
  private callouts = new Callouts();
  private moteIn: number;
  /** How far the Beacon was free before this wave, and how much of it this wave frees. */
  private freed: { before: number; share: number };
  /** Packs sent so far, for the waves that say where each one comes from. */
  private packs = 0;

  constructor(private c: LevelContext<Art>) {
    this.cfg = WAVES[Math.min(c.level, WAVES.length - 1)];
    const kinds: Kind[] = [];
    const add = (k: Kind, n: number) => { for (let i = 0; i < n; i++) kinds.push(k); };
    const { vine = 0, tendril = 0, spitter = 0, old = 0, heart = 0 } = this.cfg;
    add("vine", vine);
    add("tendril", tendril);
    add("spitter", spitter);
    this.queue = shuffle(kinds);
    // the old vines come in the second half of the wave; the Bramble Heart's three come first
    // (a wave with many old vines spreads them all through)
    const first = old > 2 ? 0.1 : 0.5;
    for (let i = 0; i < old; i++) this.queue.splice(Math.floor(this.queue.length * (first + (0.9 - first) * (i / Math.max(1, old)))), 0, "old");
    for (let i = 0; i < heart; i++) this.queue.splice(i * 2, 0, "heart");
    this.total = this.queue.length;
    this.energy = c.easy ? 5 : 3;
    // The story frees the Beacon bit by bit over its waves; each extra wave frees it from caged to shining by itself.
    this.freed = c.level < STORY_WAVES ? { before: c.level / STORY_WAVES, share: 1 / STORY_WAVES } : { before: 0, share: 1 };
    this.light = this.freed.before;
    this.moteIn = this.moteGap() * 0.85;
    this.wispAt = rand(6, 14);
    this.boys = {
      tristan: this.makeBoy("tristan"),
      henry: this.makeBoy("henry"),
    };
    const light = c.art.lightBoys;
    if (light) this.lightBoys = { tristan: new LightBoy(light.tristan, { ...STAND.tristan, ground: GROUND }), henry: new LightBoy(light.henry, { ...STAND.henry, ground: GROUND }) };
    this.hud = { hearts: this.energy, heartsMax: this.energy, progress: 0, goal: this.total, icons: [], active: -1, note: "" };
  }

  private moteGap(): number {
    return (this.cfg.motes ?? 21) * rand(0.76, 1.24);
  }

  private makeBoy(p: Player): BoyRig {
    const { art, def } = this.c.art.boys[p];
    const stand = STAND[p];
    const rig = new BoyRig(art, def, { scale: scaleForHeight(def, stand.height), pelvis: { x: stand.x, y: GROUND - stand.height * 0.45 } });
    const k = def.scale * rig.scale;
    const leg = rig.leg;
    // standing straight: legs at full length, feet just under the hips
    const hipHalf = Math.abs(def.hips.hip.x - def.hips.waist.x) * k, stance = hipHalf + 3;
    const footY = GROUND - 6;
    const reach = (leg.thigh + leg.shin) * 0.998;
    const pelvisY = footY - Math.sqrt(reach * reach - (stance - hipHalf) ** 2) - (def.hips.hip.y - def.hips.waist.y) * k;
    rig.pose.pelvis = { x: stand.x, y: pelvisY };
    rig.pose.feet = [{ x: stand.x - stance, y: footY }, { x: stand.x + stance, y: footY }];
    rig.rim = { at: { x: BEACON.x, y: BEACON.y }, colour: "rgba(255,214,140,0.9)", strength: 0.55 };
    return rig;
  }

  // --- update --------------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    this.time += dt;
    const playing = this.state === "playing";
    const easy = this.c.easy;

    // Aim: the stick moves the ring; easy mode pulls it gently onto the nearest vine or spore.
    if (playing) {
      // Gloom makes the ring heavy and wandering
      const gloom = this.effects.has("gloom");
      const speed = gloom ? 520 : 1250;
      this.aim.x = clamp(this.aim.x + input.x * speed * dt + (gloom ? Math.sin(this.time * 2.3) * 90 * dt : 0), 60, W - 60);
      this.aim.y = clamp(this.aim.y + input.y * speed * dt + (gloom ? Math.cos(this.time * 1.7) * 70 * dt : 0), 100, 820);
      if (easy && Math.hypot(input.x, input.y) < 0.2) {
        const near = this.nearestTarget(this.aim.x, this.aim.y, 220);
        if (near) {
          this.aim.x = damp(this.aim.x, near.x, 4, dt);
          this.aim.y = damp(this.aim.y, near.y, 4, dt);
        }
      }

      // R2 (held): a stream of orbs. A (held): charge a big one, fired on release. L1: the Beacon's flare.
      this.fireIn -= dt;
      if (input.held("r2") && this.fireIn <= 0 && this.charge === 0) {
        this.fire(false);
        this.fireIn = this.effects.has("quickfire") ? 0.07 : 0.15;
      }
      const m = this.muzzle();
      if (input.held("a")) {
        const before = this.charge;
        this.charge = Math.min(CHARGE_S, this.charge + dt);
        if (before < CHARGE_S && this.charge >= CHARGE_S) this.c.sfx.chime(9, { gain: 0.18, length: 0.5 });
        if (Math.random() < dt * 30 * (this.charge / CHARGE_S)) {
          const a = rand(0, Math.PI * 2), r = rand(50, 90);
          this.fx.add({ x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, img: this.c.art.spark[this.c.player], size: rand(14, 26), life: 0.3, drag: 0.5 });
        }
      } else if (this.charge > 0) {
        if (this.charge >= CHARGE_S) this.fire(true);
        this.charge = 0;
      }
      if (input.pressed("l1") && this.flare >= 1) this.letFlare();

      this.spawnIn -= dt;
      const alive = this.vines.filter((v) => !v.gone && !v.rig.withered).length;
      if (this.queue.length && (this.spawnIn <= 0 || alive === 0) && alive < this.cfg.at) {
        const side = this.cfg.from?.[this.packs % this.cfg.from.length];
        // a pack of two or three from different sides comes from all of them at once
        for (let i = 0; i < (this.cfg.pack ?? 1) && this.queue.length; i++) this.spawn(this.queue.shift()!, this.cfg.from && this.cfg.spread ? this.cfg.from[(this.packs + i) % this.cfg.from.length] : side);
        this.packs++;
        this.spawnIn = this.cfg.every * rand(0.8, 1.25) / (easy ? 0.8 : 1);
      }
      this.effects.tick(dt);
      // From the second wave, Gloom Motes float across now and then: leave them be
      if (this.c.level >= 1 && this.time > this.moteIn) {
        this.moteIn = this.time + this.moteGap();
        const left = Math.random() < 0.5;
        this.drops.push({ id: "gloom", x: left ? -60 : W + 60, y: rand(180, 520), vx: left ? 110 : -110, t: 0, life: 30 });
      }
      if (!this.wisp && this.time > this.wispAt && !this.shards) {
        const left = Math.random() < 0.5;
        this.wisp = { x: left ? -60 : W + 60, y: rand(160, 380), t: 0, vx: left ? 170 : -170, caught: false };
        this.c.sfx.chime(11, { gain: 0.1, length: 1.4 });
      }
    }

    this.stepOrbs(dt);
    this.stepVines(dt);
    this.stepSpores(dt);
    this.stepWisp(dt);
    this.stepDrops(dt);
    this.callouts.update(dt);
    this.poseBoys(dt);
    this.fx.update(dt);
    this.beaconShake = Math.max(0, this.beaconShake - dt * 2.5);
    this.beaconGlow = Math.max(0, this.beaconGlow - dt * 1.5);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    if (this.flareRing >= 0) this.flareRing += dt;
    if (this.flareRing > 1.2) this.flareRing = -1;
    const goal = this.freed.before + this.freed.share * (this.cleared / this.total);
    this.light = damp(this.light, goal, 2.5, dt);

    this.hud.hearts = this.energy;
    this.hud.progress = this.cleared;
    const live = this.vines.filter((v) => !v.gone && !v.rig.withered);
    this.hud.note =
      this.flare >= 1 ? "L1: Beacon Flare!" :
      this.drops.some((p) => p.id !== "gloom") ? "Shoot the power-up to take it" :
      this.drops.some((p) => p.id === "gloom") ? "Don't shoot the Gloom Mote" :
      live.some((v) => v.kind === "heart") ? "Hit the hearts while they're open" :
      live.some((v) => v.kind === "old") ? "Thick vine! Hold A to charge" :
      this.spores.length ? "Shoot the spores!" : "Hold R2 to fire";
  }

  /** Arms follow the ring: Tristan holds the Cutter out in both hands, Henry raises his lantern. The other waits. */
  private poseBoys(dt: number): void {
    if (this.lightBoys) {
      for (const p of ["tristan", "henry"] as Player[]) {
        const boy = this.lightBoys[p], active = p === this.c.player && this.state === "playing";
        boy.dim = damp(boy.dim, p === this.c.player ? 0 : 0.5, 6, dt);
        boy.aim = { ...this.aim };
        boy.raise = damp(boy.raise, active ? 1 : 0, 10, dt);
        // he braces while he charges, and holds it until the big shot's kick is over
        boy.lunging = active && (this.charge > 0.12 || (boy.lunging && this.recoil > 0.05));
        boy.kick = active ? this.recoil : 0;
        boy.lit = { at: BEACON, colour: "rgba(255,214,140,0.9)", strength: 0.35 };
        boy.update(dt);
      }
      return;
    }
    for (const p of ["tristan", "henry"] as Player[]) {
      const rig = this.boys[p];
      const active = p === this.c.player;
      const pose = rig.pose;
      const [shL, shR] = rig.shoulders;
      const arm = rig.arm, reach = arm.upper + arm.fore;
      const breathe = Math.sin(this.time * 2 + (p === "henry" ? 1.3 : 0)) * 2;
      rig.dim = damp(rig.dim, active ? 0 : 0.5, 6, dt);
      if (active && this.state === "playing") {
        const mid = { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 };
        const dx = this.aim.x - mid.x, dy = this.aim.y - mid.y, d = Math.hypot(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        // Only the arms move: the body stays upright, the arms stay straight unless a shot kicks them back.
        pose.lean = 0;
        pose.look = 0;
        const kick = this.recoil * 18;
        if (p === "tristan") {
          // both hands on the Cutter, arms straight out from both shoulders to meet at the grip
          const half = (shR.x - shL.x) / 2;
          const out = Math.sqrt(Math.max(1, (reach * 0.985) ** 2 - half * half)) - kick;
          const grip = { x: mid.x + ux * out, y: mid.y + uy * out + breathe * 0.5 };
          pose.hands = [{ x: grip.x - ux * 12, y: grip.y - uy * 12 }, grip];
          pose.toolHand = 1;
          pose.toolAngle = Math.atan2(uy, ux) + Math.PI / 2;
        } else {
          // the lantern held up and out in his right hand, swinging a little; the left hand out for balance
          // always out to his right side, never across behind his head, so the lantern stays in sight
          const out = reach * 0.985 - kick;
          const ax = this.aim.x - shR.x, ay = this.aim.y - shR.y, ad = Math.hypot(ax, ay) || 1;
          let hx = ax / ad, hy = ay / ad;
          if (hx < 0.72) { hx = 0.72; hy = -Math.sqrt(1 - hx * hx); }
          const hand = { x: shR.x + hx * out, y: shR.y + hy * out + breathe };
          const moved = hand.x - pose.hands[1].x;
          pose.hands = [{ x: shL.x - reach * 0.2, y: shL.y + reach * 0.96 }, hand];
          pose.toolHand = 1;
          this.sway.v += (-moved * 0.004 - this.sway.t * 60 * dt - this.sway.v * 4 * dt);
          this.sway.t = clamp(this.sway.t + this.sway.v * dt, -0.5, 0.5);
          pose.toolAngle = this.sway.t;
        }
      } else {
        // waiting: tool lowered, looking up at the Beacon
        pose.lean = 0;
        pose.look = 0;
        pose.hands = [{ x: shL.x - reach * 0.2, y: shL.y + reach * 0.96 }, { x: shR.x + reach * 0.2, y: shR.y + reach * 0.96 }];
        pose.toolHand = 1;
        pose.toolAngle = p === "tristan" ? Math.PI * 0.85 : 0;
      }
      pose.grips = [false, false];
    }
  }

  /** Where shots come from: the Cutter's lens or the lantern's flame. */
  private muzzle(): { x: number; y: number } {
    if (this.lightBoys) return this.lightBoys[this.c.player].tip;
    const rig = this.boys[this.c.player];
    const t = rig.tip;
    if (t.x || t.y) return t;
    const [, r] = rig.shoulders;
    return r;
  }

  private fire(big: boolean): void {
    const m = this.muzzle();
    const dx = this.aim.x - m.x, dy = this.aim.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = big ? 1900 : 2400;
    const life = Math.min(1.2, d / speed + 0.25);
    const shot = (turn: number) => {
      const c = Math.cos(turn), s = Math.sin(turn), ux = dx / d, uy = dy / d;
      this.orbs.push({ x: m.x, y: m.y, vx: (ux * c - uy * s) * speed, vy: (ux * s + uy * c) * speed, big, t: 0, life, hit: new Set() });
    };
    if (this.effects.has("twin")) { shot(-0.07); shot(0.07); } else shot(0);
    this.recoil = big ? 1 : 0.5;
    const sfx = this.c.sfx;
    if (big) {
      sfx.whoosh({ gain: 0.35, length: 0.6, from: 300, to: 2200 });
      sfx.sample("fire_weapon_shoot", 0.45);
    }
    else sfx.chime((rand(6, 9) | 0) + (this.c.player === "henry" ? -2 : 0), { gain: 0.06, length: 0.18 });
    this.fx.add({ x: m.x, y: m.y, img: this.c.art.spark[this.c.player], size: big ? 160 : 70, life: 0.15, grow: 1.6 });
  }

  /** The Beacon flares: a ring of light that hurts and drives back every vine and pops every spore. */
  private letFlare(): void {
    this.flare = 0;
    this.flareRing = 0;
    this.beaconGlow = 1;
    this.c.sfx.whoosh({ gain: 0.4, length: 1.1, from: 200, to: 2600 });
    this.c.sfx.chime(12, { gain: 0.3, length: 1.4 });
    this.fx.clip(this.c.art.clips.ring_gold, BEACON.x, BEACON.y, 1000, { fps: 8 });
    this.fx.clip(this.c.art.clips.sparkle_gold, BEACON.x, BEACON.y, 760, { delay: 0.1 });
    for (const s of this.spores) this.popSpore(s);
    for (const v of this.vines) {
      if (v.gone || v.rig.withered) continue;
      v.hitFlash = 1;
      v.striking = false;
      v.hp -= v.kind === "heart" ? 2 : 1;
      if (v.hp <= 0) this.wither(v);
      else {
        const at = this.toRig(v, BEACON);
        v.rig.recoil(at.x, at.y);
        v.advance = Math.max(0, v.advance - 260);
      }
    }
  }

  private gainFlare(amount: number): void {
    const before = this.flare;
    this.flare = Math.min(1, this.flare + amount * (this.c.easy ? 1.4 : 1));
    if (before < 1 && this.flare >= 1) this.c.sfx.chime(10, { gain: 0.25, length: 1 });
  }

  private spawn(kind: Kind, comes?: Side): void {
    // In from the left, the right or the sky, never from below the boys. Every vine starts the same way out.
    const heartSides = ["left", "top", "right"] as const;
    const side = kind === "heart" ? heartSides[this.vines.filter((v) => v.kind === "heart").length % 3] : comes ?? pick(["left", "right", "top", "left", "right"] as const);
    const angle = side === "left" ? rand(-0.8, 0.05) : side === "right" ? Math.PI - rand(-0.8, 0.05) : -Math.PI / 2 + rand(-0.6, 0.6);
    const from = { x: BEACON.x + Math.cos(angle) * 1050, y: BEACON.y + Math.sin(angle) * 1050 };
    const dir = { x: -Math.cos(angle), y: -Math.sin(angle) };
    const k = KINDS[kind];
    const rig = new VineRig(this.c.art.vine, vineDef, { x: from.x, y: from.y, scale: k.scale });
    rig.showRoot = false;
    rig.regrow();
    const v: Vine = {
      kind, rig, from, dir, angle: Math.atan2(dir.y, dir.x) + Math.PI / 2, advance: 0, hp: k.hp, rest: kind === "spitter" ? 1.5 : 0,
      striking: false, gone: false, hitFlash: 0, limpT: 0, fade: 0, openT: 0, nextOpen: rand(3, 5),
    };
    rig.onEvent = (e, at) => {
      if (e !== "impact") return;
      if (v.striking) this.bite(v);
      else if (v.kind === "spitter" && !v.rig.withered) this.spit(v, at);
    };
    this.vines.push(v);
    this.c.sfx.whoosh({ gain: kind === "heart" ? 0.2 : 0.08, length: 0.8, from: 200, to: 120 });
  }

  /** The vine's own up-the-page frame is turned to point at the Beacon: these move points in and out of it. */
  private toScreen(v: Vine, p: { x: number; y: number }): { x: number; y: number } {
    const b = v.rig.base, c = Math.cos(v.angle), s = Math.sin(v.angle);
    const x = p.x - b.x, y = p.y - b.y;
    return { x: b.x + x * c - y * s, y: b.y + x * s + y * c };
  }

  private toRig(v: Vine, p: { x: number; y: number }): { x: number; y: number } {
    const b = v.rig.base, c = Math.cos(-v.angle), s = Math.sin(-v.angle);
    const x = p.x - b.x, y = p.y - b.y;
    return { x: b.x + x * c - y * s, y: b.y + x * s + y * c };
  }

  private stepVines(dt: number): void {
    const easy = this.c.easy;
    for (const v of this.vines) {
      if (v.gone) continue;
      const k = KINDS[v.kind];
      v.hitFlash = Math.max(0, v.hitFlash - dt * 4);
      v.rest = Math.max(0, v.rest - dt);
      if (v.rig.withered) {
        // A withered vine hangs limp from where it got to, darkens, and fades away.
        v.limpT += dt;
        if (v.limpT > 1.8) v.fade = Math.min(1, v.fade + dt / 0.8);
        if (v.fade >= 1) v.gone = true;
      } else if (this.state === "playing") {
        const tip = this.toScreen(v, v.rig.center);
        const near = Math.hypot(tip.x - BEACON.x, tip.y - BEACON.y);
        if (v.kind === "heart") this.stepHeart(v, dt);
        if (v.kind === "spitter" && near < SPIT_AT) {
          // holds off and spits now and then
          if (!v.rig.busy && v.rest <= 0) {
            v.rig.strike(...xy(this.toRig(v, BEACON)));
            v.rest = (this.cfg.spit ?? 3.6) * (easy ? 1.28 : 1);
          }
        } else if (!v.rig.busy) {
          if (near < BEACON.r + 70 && v.rest <= 0) {
            v.striking = true;
            v.rig.strike(...xy(this.toRig(v, BEACON)));
          } else if (near > BEACON.r + 30) v.advance += this.cfg.creep * k.speed * (easy ? 0.7 : 1) * dt;
        }
      }
      v.rig.base = { x: v.from.x + v.dir.x * v.advance, y: v.from.y + v.dir.y * v.advance };
      v.rig.look = this.toRig(v, BEACON);
      v.rig.update(dt);
    }
    this.vines = this.vines.filter((v) => !v.gone);
    if (this.state === "playing" && this.cleared >= this.total) {
      this.state = "won";
      this.c.sfx.fanfare();
      this.beaconGlow = 1;
      this.fx.burst(BEACON.x, BEACON.y, this.c.art.spark.tristan, { count: 40, speed: 700, size: 44, life: 1.2, gravity: 60 });
      const { firework_gold: gold, firework_blue: blue } = this.c.art.clips;
      [[960, 300, 0], [560, 260, 0.35], [1360, 240, 0.6], [760, 160, 0.95], [1180, 170, 1.15]].forEach(([x, y, delay], n) => this.fx.clip(n % 2 ? blue : gold, x, y, 520, { delay }));
    }
  }

  /** The Bramble Heart's vines open their pods now and then: the only time a shot gets through. */
  private stepHeart(v: Vine, dt: number): void {
    if (v.openT > 0) {
      v.openT -= dt;
      return;
    }
    v.nextOpen -= dt;
    if (v.nextOpen <= 0 && !v.rig.busy) {
      v.rig.coil();
      v.openT = this.c.easy ? 2.6 : 2;
      v.nextOpen = rand(3.5, 5.5);
      this.c.sfx.whoosh({ gain: 0.1, length: 0.5, from: 600, to: 300 });
    }
  }

  private bite(v: Vine): void {
    v.striking = false;
    v.rest = 4;
    v.advance = Math.max(0, v.advance - 240);
    this.hurtBeacon();
  }

  private hurtBeacon(): void {
    if (this.state !== "playing") return;
    if (this.effects.has("beacon_ward")) {
      this.effects.end("beacon_ward");
      this.callouts.add("Warded!", BEACON.x, BEACON.y - 160, true);
      this.beaconGlow = 1;
      this.c.sfx.chime(11, { gain: 0.3, length: 0.9 });
      this.fx.burst(BEACON.x, BEACON.y, this.c.art.pickups.halo.beacon_ward, { count: 22, speed: 480, size: 60, life: 0.7, gravity: 0 });
      this.fx.clip(this.c.art.clips.ring_gold, BEACON.x, BEACON.y, 620);
      return;
    }
    this.energy--;
    this.lostEnergy++;
    this.beaconShake = 1;
    this.fx.clip(this.c.art.clips.zap_violet, BEACON.x, BEACON.y, 560);
    this.c.sfx.oops();
    this.c.sfx.crackle(0.3);
    for (let i = 0; i < 16; i++) this.fx.add({ x: BEACON.x + rand(-60, 60), y: BEACON.y + rand(-120, 120), vx: rand(-300, 300), vy: rand(-300, 100), img: this.c.art.violet, size: rand(20, 40), life: rand(0.4, 0.8), gravity: 300 });
    if (this.energy <= 0) this.state = "lost";
  }

  /** A spitter's pod snaps and lets go a slow spore that drifts to the Beacon. */
  private spit(v: Vine, at: { x: number; y: number }): void {
    const p = this.toScreen(v, at);
    const dx = BEACON.x - p.x, dy = BEACON.y - p.y, d = Math.hypot(dx, dy) || 1;
    const speed = this.c.easy ? 120 : 160;
    this.spores.push({ x: p.x, y: p.y, vx: (dx / d) * speed, vy: (dy / d) * speed, t: 0, popped: false });
    this.c.sfx.pop(0.15);
    this.fx.burst(p.x, p.y, this.c.art.violet, { count: 8, speed: 200, size: 24, life: 0.4, gravity: 0 });
  }

  private stepSpores(dt: number): void {
    for (const s of this.spores) {
      s.t += dt;
      // a lazy wobble across its path
      const wob = Math.sin(s.t * 3) * 40;
      s.x += (s.vx + -s.vy / 160 * wob) * dt;
      s.y += (s.vy + s.vx / 160 * wob) * dt;
      if (Math.random() < dt * 14) this.fx.add({ x: s.x, y: s.y, vx: rand(-20, 20), vy: rand(-20, 20), img: this.c.art.violet, size: rand(10, 20), life: 0.5, drag: 0.3 });
      if (Math.hypot(s.x - BEACON.x, s.y - BEACON.y) < BEACON.r * 0.6) {
        s.popped = true;
        this.hurtBeacon();
      }
    }
    this.spores = this.spores.filter((s) => !s.popped);
  }

  private popSpore(s: Spore): void {
    s.popped = true;
    this.fx.burst(s.x, s.y, this.c.art.violet, { count: 12, speed: 260, size: 26, life: 0.45, gravity: 0 });
    this.fx.clip(this.c.art.clips.puff_violet, s.x, s.y - 20, 210);
    this.c.sfx.pop(0.18);
  }

  private stepOrbs(dt: number): void {
    const spark = this.c.art.spark[this.c.player];
    for (const o of this.orbs) {
      o.t += dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      // a trail
      if (Math.random() < dt * (o.big ? 90 : 40)) this.fx.add({ x: o.x, y: o.y, vx: rand(-30, 30), vy: rand(-30, 30), img: spark, size: o.big ? rand(30, 50) : rand(12, 22), life: 0.3, drag: 0.2 });
      // easy mode: orbs curve a little towards the nearest target
      if (this.c.easy) {
        const p = this.nearestTarget(o.x, o.y, 200);
        if (p) {
          o.vx += (p.x - o.x) * 9 * dt;
          o.vy += (p.y - o.y) * 9 * dt;
        }
      }
      for (const s of this.spores) {
        if (!s.popped && Math.hypot(o.x - s.x, o.y - s.y) < (o.big ? 80 : 46)) {
          this.popSpore(s);
          this.gainFlare(0.06);
          if (!o.big) o.t = o.life;
        }
      }
      for (const v of this.vines) {
        if (o.t >= o.life) break;
        if (v.gone || v.rig.withered || o.hit.has(v)) continue;
        if (this.touches(v, o)) {
          o.hit.add(v);
          this.strikeVine(v, o);
          if (!o.big) o.t = o.life; // a small orb is spent; a big one carries on
        }
      }
      for (const p of this.drops) {
        if (p.t < p.life && Math.hypot(o.x - p.x, o.y - p.y) < (o.big ? 90 : 60)) {
          p.t = p.life;
          this.take(p);
          if (!o.big) o.t = o.life;
        }
      }
      if (this.wisp && !this.wisp.caught && Math.hypot(o.x - this.wisp.x, o.y - this.wisp.y) < 70) {
        this.wisp.caught = true;
        this.shards = 1;
        this.c.sfx.fanfare();
        this.fx.burst(this.wisp.x, this.wisp.y, this.c.art.shard, { count: 8, speed: 260, size: 40, life: 0.9, gravity: 100 });
      }
      if (o.t >= o.life) this.fx.burst(o.x, o.y, spark, { count: o.big ? 18 : 6, speed: o.big ? 420 : 200, size: o.big ? 36 : 20, life: 0.4, gravity: 0 });
    }
    this.orbs = this.orbs.filter((o) => o.t < o.life);
  }

  /** Does the orb touch the vine's stem or pod? */
  private touches(v: Vine, o: Orb): boolean {
    const r = o.big ? 70 : this.c.easy ? 34 : 24;
    const s = v.rig.scale;
    const pts = v.rig.points.map((p) => this.toScreen(v, p));
    const pod = this.toScreen(v, v.rig.center);
    if (Math.hypot(o.x - pod.x, o.y - pod.y) < r + 70 * s) return true;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].x < -20 || pts[i].x > W + 20 || pts[i].y < -20) continue;
      if (segDist(o, pts[i - 1], pts[i]) < r + 26 * s) return true;
    }
    return false;
  }

  private strikeVine(v: Vine, o: Orb): void {
    const sfx = this.c.sfx;
    const at = this.toRig(v, o);
    v.hitFlash = 1;
    v.striking = false;
    const armoured = (v.kind === "old" && !o.big) || (v.kind === "heart" && v.openT <= 0);
    if (armoured) {
      // Plain light only stings the thick vines; a closed heart shrugs off anything.
      v.rig.recoil(at.x, at.y);
      v.advance = Math.max(0, v.advance - 12);
      sfx.pop(0.12);
      this.fx.burst(o.x, o.y, this.c.art.spark[this.c.player], { count: 5, speed: 260, size: 18, life: 0.3, gravity: 0 });
      return;
    }
    v.hp -= o.big && v.kind !== "old" ? 3 : 1;
    this.gainFlare(o.big ? 0.12 : 0.05);
    this.fx.burst(o.x, o.y, this.c.art.violet, { count: o.big ? 22 : 10, speed: o.big ? 520 : 300, size: o.big ? 40 : 26, life: 0.5, gravity: 200 });
    this.fx.clip(this.c.art.clips[this.c.player === "henry" ? "ring_gold" : "ring_blue"], o.x, o.y, o.big ? 420 : 190);
    if (v.hp <= 0) this.wither(v);
    else {
      if (v.kind !== "heart") v.rig.recoil(at.x, at.y);
      v.advance = Math.max(0, v.advance - (o.big ? 160 : 70) * (v.kind === "heart" ? 0.3 : 1));
      sfx.thud(0.25);
    }
  }

  private wither(v: Vine): void {
    // It goes limp under the screen's gravity (the rig's frame is turned), with no ground to land on.
    v.rig.limp = { gravity: { x: Math.sin(v.angle), y: Math.cos(v.angle) }, ground: false, keep: 0.965, thrash: 0.35, stiffness: 0.05 };
    v.rig.defeat();
    this.cleared++;
    const pod = this.toScreen(v, v.rig.center), heart = v.kind === "heart";
    this.fx.clip(this.c.art.clips[heart ? "firework_gold" : "sparkle_green"], pod.x, pod.y, heart ? 700 : 420);
    this.gainFlare(v.kind === "heart" ? 0.3 : 0.12);
    // A withered pod sometimes lets go a power-up (a Bramble Heart always does)
    if (v.kind === "heart" || Math.random() < (this.cfg.gifts ?? 0.3) * (this.c.easy ? 1.33 : 1)) {
      const at = this.toScreen(v, v.rig.center);
      const id = pick(["twin", "quickfire", "beacon_ward", "flare_shard"] as PickupId[]);
      this.drops.push({ id, x: clamp(at.x, 80, W - 80), y: clamp(at.y, 140, 760), vx: rand(-30, 30), t: 0, life: 7 });
    }
    const sfx = this.c.sfx;
    sfx.chime(2 + Math.min(this.cleared, 10), { gain: 0.3, length: 1 });
    sfx.whoosh({ gain: 0.15, length: 0.9, from: 900, to: 150 });
    sfx.sample("vine_destroy", 0.5);
  }

  private stepDrops(dt: number): void {
    for (const p of this.drops) {
      p.t += dt;
      p.x += p.vx * dt;
      if (p.id !== "gloom") p.y += 34 * dt; // power-ups sink slowly; a mote drifts level
      else p.y += Math.sin(p.t * 1.6) * 40 * dt;
    }
    this.drops = this.drops.filter((p) => p.t < p.life && p.x > -120 && p.x < W + 120);
  }

  /** A shot took a drifting pickup. */
  private take(p: { id: PickupId; x: number; y: number }): void {
    const info = PICKUPS[p.id], sfx = this.c.sfx;
    if (p.id === "flare_shard") this.gainFlare(0.5);
    else this.effects.add(p.id, p.id === "beacon_ward" ? Infinity : p.id === "gloom" ? 5 : 9);
    this.callouts.add(info.name, p.x, p.y - 50, info.good);
    if (info.good) sfx.chime(9, { gain: 0.3, length: 0.9 });
    else { sfx.oops(); sfx.pop(0.2); }
    this.fx.burst(p.x, p.y, this.c.art.pickups.halo[p.id], { count: 16, speed: 320, size: 44, life: 0.7, gravity: 0 });
    this.fx.clip(this.c.art.clips[info.good ? "sparkle_gold" : "sparkle_violet"], p.x, p.y, 300);
  }

  private nearestTarget(x: number, y: number, within: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null, bd = within;
    for (const s of this.spores) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) [best, bd] = [s, d];
    }
    for (const v of this.vines) {
      if (v.gone || v.rig.withered) continue;
      const p = this.toScreen(v, v.rig.center);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) [best, bd] = [p, d];
    }
    return best;
  }

  private stepWisp(dt: number): void {
    const w = this.wisp;
    if (!w) return;
    w.t += dt;
    if (w.caught) return;
    w.x += w.vx * dt;
    w.y += Math.sin(w.t * 2.2) * 60 * dt;
    if (w.x < -100 || w.x > W + 100) {
      this.wisp = null;
      this.wispAt = this.time + rand(8, 14);
    }
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    const slack = this.c.easy ? 2 : 1;
    return this.lostEnergy === 0 ? 3 : this.lostEnergy <= slack ? 2 : 1;
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    drawCover(g, a.backdrop);
    // the sky warms as the Beacon frees itself
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.15 + 0.45 * this.light + 0.4 * this.beaconGlow;
    g.drawImage(a.warm, BEACON.x - 900, BEACON.y - 700, 1800, 1400);
    g.restore();

    // vines that come from the sky go behind the Beacon; the rest in front
    for (const v of this.vines) this.drawVine(g, v, true);
    g.drawImage(a.crown, 0, 0);
    this.drawBeacon(g);
    for (const v of this.vines) this.drawVine(g, v, false);

    // the bough in front, and the boys on it
    g.drawImage(a.bough, 0, 0);
    for (const p of ["tristan", "henry"] as Player[]) {
      const boy = this.lightBoys?.[p] ?? this.boys[p];
      boy.drawShadow(g, GROUND + 4);
      boy.draw(g);
    }

    // light
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const v of this.vines) {
      if (v.gone) continue;
      g.save();
      this.vineFrame(g, v);
      v.rig.drawGlow(g);
      g.restore();
      const p = this.toScreen(v, v.rig.center);
      if (v.hitFlash > 0) {
        g.globalAlpha = v.hitFlash * 0.8;
        g.drawImage(a.violet, p.x - 90, p.y - 90, 180, 180);
        g.globalAlpha = 1;
      }
      if (v.kind === "heart" && v.openT > 0 && !v.rig.withered) {
        // an open heart: a gold ring says "now!"
        g.globalAlpha = 0.6 + 0.4 * Math.sin(this.time * 12);
        g.strokeStyle = "rgba(255,214,120,1)";
        g.lineWidth = 6;
        g.beginPath();
        g.arc(p.x, p.y, 95, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    for (const s of this.spores) {
      const r = 46 + 6 * Math.sin(s.t * 8);
      g.drawImage(a.spore, s.x - r, s.y - r, r * 2, r * 2);
    }
    for (const o of this.orbs) {
      const img = o.big ? a.orbBig[this.c.player] : a.orb[this.c.player];
      const s = o.big ? 150 : 64;
      g.drawImage(img, o.x - s / 2, o.y - s / 2, s, s);
    }
    if (this.flareRing >= 0) {
      const k = this.flareRing / 1.2;
      g.globalAlpha = 1 - k;
      g.strokeStyle = "rgba(255,226,160,1)";
      g.lineWidth = 40 * (1 - k) + 6;
      g.beginPath();
      g.arc(BEACON.x, BEACON.y, 120 + k * 1400, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    this.fx.draw(g, true);
    if (this.wisp && !this.wisp.caught) {
      const { x, y } = this.wisp;
      g.drawImage(a.shardGlow, x - 80, y - 80, 160, 160);
      g.globalCompositeOperation = "source-over";
      g.drawImage(a.shard, x - 34, y - 34, 68, 68);
      g.globalCompositeOperation = "lighter";
    }
    g.restore();
    this.fx.draw(g, false);
    for (const p of this.drops) {
      const fade = Math.min(1, p.t / 0.3, (p.life - p.t) / 1.5);
      drawPickup(g, a.pickups, p.id, p.x, p.y, 90, this.time + p.x * 0.01, fade);
    }
    if (this.effects.has("beacon_ward")) {
      // a gold shimmer round the Beacon while the ward holds
      g.save();
      g.strokeStyle = `rgba(255,214,120,${0.45 + 0.2 * Math.sin(this.time * 4)})`;
      g.lineWidth = 6;
      g.setLineDash([22, 14]);
      g.lineDashOffset = -this.time * 40;
      g.beginPath();
      g.arc(BEACON.x, BEACON.y, 230, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    g.drawImage(a.vignette, 0, 0);
    this.callouts.draw(g);
    drawBadges(g, a.pickups, this.effects, 34, 160); // under the hearts
    this.drawAim(g);
  }

  private vineFrame(g: CanvasRenderingContext2D, v: Vine): void {
    const b = v.rig.base;
    g.translate(b.x, b.y);
    g.rotate(v.angle);
    g.translate(-b.x, -b.y);
  }

  private drawVine(g: CanvasRenderingContext2D, v: Vine, behind: boolean): void {
    if (v.gone || (v.from.y < 0) !== behind) return;
    const a = this.c.art;
    g.save();
    g.globalAlpha = 1 - v.fade;
    // The stem trails back off screen behind the moving part.
    const bone = vineDef.bones.thick;
    const segLen = 105 * v.rig.scale;
    const width = 0.55 * v.rig.scale;
    const b = v.rig.base;
    const steps = Math.ceil((v.advance + 140) / segLen);
    let px = b.x, py = b.y;
    for (let i = 1; i <= steps; i++) {
      const t = i * segLen;
      const wob = Math.sin(t * 0.012 + v.from.y) * 18;
      const nx = b.x - v.dir.x * t - v.dir.y * wob, ny = b.y - v.dir.y * t + v.dir.x * wob;
      const iv = { x: bone.b.x - bone.a.x, y: bone.b.y - bone.a.y };
      const len = Math.hypot(nx - px, ny - py);
      g.save();
      g.translate(px, py);
      g.rotate(Math.atan2(ny - py, nx - px));
      g.scale(len / Math.hypot(iv.x, iv.y), width);
      g.translate(-bone.a.x, -bone.a.y);
      g.drawImage(a.vine.segThick, 0, 0);
      g.restore();
      [px, py] = [nx, ny];
    }
    g.save();
    this.vineFrame(g, v);
    v.rig.draw(g);
    g.restore();
    g.restore();
  }

  private drawBeacon(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const h = 560;
    const k = this.light * 2; // 0..2 across the game: caged, half free, free
    const sx = this.beaconShake * Math.sin(this.time * 60) * 10;
    const pulse = 0.85 + 0.15 * Math.sin(this.time * 2.4);
    const dim = this.energy / (this.c.easy ? 5 : 3);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = clamp((0.35 + 0.65 * this.light) * pulse * (0.5 + 0.5 * dim) + this.beaconGlow, 0, 1);
    g.drawImage(a.warm, BEACON.x - 330, BEACON.y - 360, 660, 720);
    g.restore();
    const layers: [Img, number][] = [
      [a.beacon[0], clamp(1 - k, 0, 1)],
      [a.beacon[1], k <= 1 ? clamp(k, 0, 1) : clamp(2 - k, 0, 1)],
      [a.beacon[2], clamp(k - 1, 0, 1)],
    ];
    for (const [img, alpha] of layers) {
      if (alpha <= 0.01) continue;
      const w = (h * img.width) / img.height;
      g.globalAlpha = alpha;
      g.drawImage(img, BEACON.x - w / 2 + sx, 760 - h, w, h);
    }
    g.globalAlpha = 1;
    // The flare filling: a ring of gold around the Beacon's heart, pulsing once it is ready.
    if (this.flare > 0.01) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const ready = this.flare >= 1;
      g.globalAlpha = ready ? 0.7 + 0.3 * Math.sin(this.time * 8) : 0.55;
      g.strokeStyle = ready ? "rgba(255,236,170,1)" : "rgba(255,200,110,0.9)";
      g.lineWidth = ready ? 10 : 7;
      g.lineCap = "round";
      g.beginPath();
      g.arc(BEACON.x, BEACON.y, 190, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.flare);
      g.stroke();
      g.restore();
    }
  }

  private drawAim(g: CanvasRenderingContext2D): void {
    if (this.state !== "playing") return;
    const { x, y } = this.aim;
    const r = this.c.easy ? 46 : 38;
    const spin = this.time * 1.5;
    g.save();
    g.translate(x, y);
    g.strokeStyle = "rgba(255,236,190,0.9)";
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(0, 0, r, spin + i * (Math.PI / 2) + 0.25, spin + (i + 1) * (Math.PI / 2) - 0.25);
      g.stroke();
    }
    g.fillStyle = "rgba(255,236,190,0.9)";
    g.beginPath();
    g.arc(0, 0, 4, 0, Math.PI * 2);
    g.fill();
    if (this.charge > 0) {
      const k = this.charge / CHARGE_S;
      g.strokeStyle = k >= 1 ? "rgba(255,255,255,1)" : this.c.player === "henry" ? "rgba(255,210,120,0.95)" : "rgba(160,210,255,0.95)";
      g.lineWidth = 8;
      g.beginPath();
      g.arc(0, 0, r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
    }
    g.restore();
  }
}

function xy(p: { x: number; y: number }): [number, number] {
  return [p.x, p.y];
}

/** Distance from a point to a line segment. */
function segDist(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function shuffle<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const vineBlaster: MinigameDef<Art> = {
  id: "vine_blaster",
  title: "Vine Blaster",
  place: "Ironwood Valley · Uncle Ryan",
  levels: WAVES.length,
  storyLevels: STORY_WAVES,
  levelName: (i) => (i < STORY_WAVES ? WAVES[i].name : `Wave ${i + 1}`),
  goal: (i) => (i < STORY_WAVES ? WAVES[i].goal : `${WAVES[i].name}. ${WAVES[i].goal}`),
  hint: (i) =>
    WAVES[i].heart
      ? "A closed heart shrugs off every shot. Wait for the gold ring, then fire everything."
      : WAVES[i].old
        ? "Thick vines only feel a charged shot: hold A until the ring glows white, then let go."
        : i >= 1
          ? "Every hit fills the gold ring around the Beacon. When it's full, press L1 for a Beacon Flare."
          : "Aim the ring at a vine's pod and hold R2. Each hit pushes it back.",
  controls: (i) => [
    ["Stick", "aim"],
    ["R2", "hold to fire"],
    ...((i >= 1 ? [["L1", "Beacon Flare, when the ring is full"]] : []) as [string, string][]),
    ...((i >= 3 ? [["A", "hold, then let go: big shot"]] : []) as [string, string][]),
  ],
  doneText: "The Ironwood Beacon is free!",
  music: WAVES.map((w, i) => (w.heart ? "game_vine_blaster_boss" : i % 2 ? "game_vine_blaster_2" : "game_vine_blaster")),
  sounds: ["fire_weapon_shoot", "vine_destroy"],

  async load(image) {
    const names = ["seg_thick", "seg_mid", "seg_thin", "pod", "pod_open", "pod_withered", "pod_glow_halo", "leaf", "thorn", "tendril", "root"];
    const [backdrop, caged, half, free, trunk, ...parts] = await Promise.all([
      image("minigames/vine_blaster/canopy_backdrop"),
      image("minigames/vine_blaster/beacon_caged"),
      image("minigames/vine_blaster/beacon_half"),
      image("minigames/vine_blaster/beacon_free"),
      image("minigames/climb/trunk"),
      ...names.map((n) => image(`creatures/vine/${n}`)),
    ]);
    const vine: VineArt = parts.every(Boolean)
      ? (() => {
          const [segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root] = parts as Img[];
          return { segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root };
        })()
      : standInVine();
    const beacon = (img: Img | null, colour: string): Img => (img ? trimmed(img) : standIn(240, 560, colour, "Beacon"));
    const bark = trunk ? trimmed(trunk) : null;
    const [tristan, henry] = await Promise.all([loadBoy(image, "tristan"), loadBoy(image, "henry")]);
    const [lightT, lightH] = await Promise.all([loadLightBoy(image, "tristan"), loadLightBoy(image, "henry")]);
    return {
      backdrop: backdrop ?? plainSky("#0d1a2e"),
      crown: paintCrown(bark),
      bough: paintBough(bark),
      beacon: [beacon(caged, "#3a3020"), beacon(half, "#8a6a30"), beacon(free, "#e0b040")],
      boys: { tristan, henry },
      lightBoys: lightT && lightH ? { tristan: lightT, henry: lightH } : null,
      vine,
      pickups: await loadPickups(image),
      // Tristan's Cutter shoots blue-white light, Henry's lantern warm gold
      orb: { tristan: softLight("rgba(200,235,255,1)", 64), henry: softLight("rgba(255,214,130,1)", 64) },
      orbBig: { tristan: softLight("rgba(235,245,255,1)", 128), henry: softLight("rgba(255,232,170,1)", 128) },
      spark: { tristan: twinkle("200,230,255"), henry: twinkle("255,220,150") },
      violet: softLight("rgba(170,80,255,0.8)", 64),
      spore: sporeArt(),
      warm: softLight("rgba(255,200,110,0.7)", 256),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.45),
      clips: await loadClips(image, ["ring_blue", "ring_gold", "puff_violet", "zap_violet", "sparkle_gold", "sparkle_violet", "sparkle_green", "firework_gold", "firework_blue"]),
    };
  },

  level: (context) => new Wave(context),
};
