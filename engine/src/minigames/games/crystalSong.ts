// Crystal Song (Region 3, the Crystal Conservatory). Four frozen crystals float in a diamond, one for each face
// button, in the same spot as the button on the pad (FACES in framework/input.ts). The crystals sing
// a tune; the player sings it back. Each round the tune grows by a note, and each tune sung right melts more of the
// frost, until the conservatory blooms. Later verses add long notes (hold the button till the ring fills) and
// two-crystal chords (press both together). The verses themselves are in crystalVerses.ts; some of the Minigames
// page's are real songs.

import { loadClips, type Clips } from "../framework/clips";
import { canvas, clamp, damp, drawCentred, drawCover, glowOf, lerp, Particles, rand, shard, softLight, trimmed, twinkle, vignette, W, type Img } from "../framework/draw";
import { FACE_KEYS, FACES, type Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef, Player } from "../framework/types";
import { restored } from "../framework/progress";
import { BoyRig, scaleForHeight, type BoyArt, type BoyDef } from "../rig/boy";
import { loadBoy } from "../rig/boyDef";
import { readSong, roundsOf, STORY_VERSES, VERSES, type Note, type Verse } from "./crystalVerses";

// --- the crystals ----------------------------------------------------------------------------------------------------

/** Bottom, right, left, top. Each keeps its colour and its note whatever letter the pad has at that spot. */
const CRYSTALS = [
  { button: FACES.bottom, art: "crystal_green", notes: "music_green", colour: "120,230,120", x: 1130, y: 680, h: 310, step: 0 },
  { button: FACES.right, art: "crystal_red", notes: "music_red", colour: "255,110,90", x: 1480, y: 480, h: 300, step: 3 },
  { button: FACES.left, art: "crystal_blue", notes: "music_blue", colour: "110,180,255", x: 780, y: 480, h: 300, step: 2 },
  { button: FACES.top, art: "crystal_gold", notes: "music_gold", colour: "255,210,100", x: 1130, y: 270, h: 260, step: 5 },
] as const;
/** Back to front, so the nearer crystals cover the farther. */
const DRAW_ORDER = [3, 2, 1, 0];
/** Where the floor is under each crystal (they float above it). */
const floorOf = (i: number) => CRYSTALS[i].y + CRYSTALS[i].h * 0.5 + 70;

const LANTERN = { x: 1735, y: 300, h: 300 };
const GROUND = 1062;
const STAND: Record<Player, { x: number; height: number }> = { tristan: { x: 300, height: 290 }, henry: { x: 530, height: 275 } };

/** Each crystal's place in a verse's tuning: bottom, left, right, top from the lowest note to the highest. */
const RANK = [0, 2, 1, 3];

/**
 * A tune that grows: `to` notes, of which each round plays a longer part from the start. A song is as written. Never the same crystal
 * three times running; long notes and chords never come first or side by side.
 */
function compose(v: Verse): Note[] {
  if (v.song) return readSong(v.song.notes);
  const notes: Note[] = [];
  for (let i = 0; i < v.to; i++) {
    let k: number;
    do k = Math.floor(Math.random() * 4);
    while (i >= 2 && notes[i - 1].k[0] === k && notes[i - 2].k[0] === k);
    notes.push({ k: [k], long: false });
  }
  // place the specials in the part every round plays, so even the first round has them (unless they're spread out)
  const spots = Array.from({ length: (v.spread ? v.to : v.from) - 1 }, (_, i) => i + 1);
  const take = (): number | undefined => {
    for (let tries = 0; tries < 20 && spots.length; tries++) {
      const at = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
      const n = notes[at];
      if (n.long || n.k.length > 1 || notes[at - 1]?.long || notes[at - 1]?.k.length > 1 || notes[at + 1]?.long || (notes[at + 1]?.k.length ?? 0) > 1) continue;
      return at;
    }
    return undefined;
  };
  for (let i = 0; i < v.held; i++) {
    const at = take();
    if (at !== undefined) notes[at].long = true;
  }
  for (let i = 0; i < v.chords; i++) {
    const at = take();
    if (at === undefined) continue;
    let other: number;
    do other = Math.floor(Math.random() * 4);
    while (other === notes[at].k[0]);
    notes[at].k.push(other);
  }
  return notes;
}

// --- the level ---------------------------------------------------------------------------------------------------

interface Art {
  frozen: Img;
  thawed: Img;
  crystals: Img[];
  /** A pale frost coat of each crystal's own shape. */
  frost: Img[];
  glow: Img[];
  lanternFrozen: Img;
  lanternLit: Img;
  boys: Record<Player, { art: BoyArt; def: BoyDef }>;
  spark: Img[];
  pool: Img[];
  snow: Img;
  mote: Img;
  shard: Img;
  shardGlow: Img;
  vignette: Img;
  clips: Clips;
  icon: string;
}

interface Crystal {
  /** 0..1, how brightly it is singing. */
  glow: number;
  /** A small hop up when it sings, as a spring. */
  lift: number;
  liftV: number;
  shake: number;
  /** A long note's ring, 0..1 full. */
  ring: number;
  /** A gentle pulse on the crystal to press next (easy mode, after a wait). */
  hint: number;
}

type Phase = "intro" | "call" | "respond" | "ok" | "oops";

/** Notes in the call, laid out in time. */
interface Cue { at: number; len: number; note: Note; index: number }

class VerseLevel implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private v: Verse;
  private tune: Note[];
  private round = 0;
  /** How many notes each round plays. */
  private lengths: number[];
  private rounds: number;
  private phase: Phase = "intro";
  private phaseT = 0;
  private time = 0;
  private cues: Cue[] = [];
  private cued = 0;
  /** Which notes of the tune are lit on the strip under the crystals. */
  private lit = 0;
  /** How far the player has sung back. */
  private pos = 0;
  private chord: { got: number; t: number } | null = null;
  private holding: { k: number; t: number; stop: () => void } | null = null;
  private callStop: (() => void) | null = null;
  private idle = 0;
  private hearts: number;
  private slips = 0;
  /** No slip and no replay in this round, for the shard in the last one. */
  private clean = true;
  private crystals: Crystal[] = CRYSTALS.map(() => ({ glow: 0, lift: 0, liftV: 0, shake: 0, ring: 0, hint: 0 }));
  private fx = new Particles();
  private beams: { k: number; t: number }[] = [];
  private waves: { k: number; t: number }[] = [];
  private thaw: number;
  private boys: Record<Player, BoyRig>;
  private aim: { x: number; y: number };
  private raise = 0;
  /** The crystal the player's arm points at, and for how much longer. */
  private point: { k: number; t: number } | null = null;
  private sway = { t: 0, v: 0 };
  private shardFly: { x: number; y: number; t: number } | null = null;
  private snowIn = 0;
  /** A controller has been seen: the keyboard keys under the crystals are hidden. */
  private padSeen = false;
  /** On a touch screen the on-screen pad shows the letters, so no keyboard keys. */
  private touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

  constructor(private c: LevelContext<Art>) {
    this.v = VERSES[Math.min(c.level, VERSES.length - 1)];
    this.tune = compose(this.v);
    this.lengths = roundsOf(this.v);
    this.rounds = this.lengths.length;
    this.hearts = c.easy ? 5 : 3;
    this.thaw = restored(c.level, STORY_VERSES, 0);
    this.aim = { x: CRYSTALS[0].x, y: CRYSTALS[0].y };
    this.boys = { tristan: this.makeBoy("tristan"), henry: this.makeBoy("henry") };
    this.hud = { hearts: this.hearts, heartsMax: this.hearts, progress: 0, goal: this.rounds, icons: [c.art.icon], active: -1, note: "Listen…" };
  }

  private get beat(): number {
    return this.v.beat * (this.c.easy ? 1.25 : 1);
  }

  private get length(): number {
    return this.lengths[Math.min(this.round, this.rounds - 1)];
  }

  /** The note a crystal sings, as a step of the chime scale. */
  private step(k: number): number {
    return this.v.tuning?.[RANK[k]] ?? CRYSTALS[k].step;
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
    return rig;
  }

  // --- flow --------------------------------------------------------------------------------------------------------

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseT = 0;
    if (phase === "call") this.startCall();
    if (phase === "respond") {
      this.pos = 0;
      this.lit = 0;
      this.idle = 0;
      this.chord = null;
    }
  }

  /** Lay out the round's tune in time; easy mode hears it twice. */
  private startCall(): void {
    const b = this.beat;
    this.cues = [];
    let at = 0.35;
    const times = this.c.easy ? 2 : 1;
    for (let pass = 0; pass < times; pass++) {
      if (pass) at += b * 1.4;
      for (let i = 0; i < this.length; i++) {
        const note = this.tune[i];
        const len = note.long ? b * 2.2 : b * 0.78;
        this.cues.push({ at, len, note, index: i });
        at += len + b * (note.rest ? 1 : 0.36);
      }
    }
    this.cued = 0;
    this.lit = 0;
  }

  private callEnds(): number {
    const last = this.cues[this.cues.length - 1];
    return last ? last.at + last.len + 0.35 : 0;
  }

  update(dt: number, input: Input): void {
    this.padSeen = input.padSeen;
    this.time += dt;
    this.phaseT += dt;
    const playing = this.state === "playing";

    if (playing) {
      switch (this.phase) {
        case "intro":
          if (this.phaseT > 0.9) this.enter("call");
          break;
        case "call":
          this.stepCall();
          break;
        case "respond":
          this.stepRespond(dt, input);
          break;
        case "ok":
          if (this.phaseT > 1.25) this.enter("call");
          break;
        case "oops":
          if (this.phaseT > 1.2) {
            if (this.hearts <= 0) this.state = "lost";
            else this.enter("call");
          }
          break;
      }
    }

    this.stepCrystals(dt);
    this.poseBoys(dt);
    this.stepAmbience(dt);
    this.fx.update(dt);
    for (const b of this.beams) b.t += dt;
    this.beams = this.beams.filter((b) => b.t < 0.45);
    for (const w of this.waves) w.t += dt;
    this.waves = this.waves.filter((w) => w.t < 0.9);
    if (this.shardFly) this.shardFly.t += dt;
    this.thaw = damp(this.thaw, restored(this.c.level, STORY_VERSES, this.round / this.rounds), 1.6, dt);

    this.hud.hearts = this.hearts;
    this.hud.progress = this.round;
    const next = this.phase === "respond" ? this.tune[this.pos] : undefined;
    this.hud.note =
      this.phase === "intro" || this.phase === "call" ? "Listen…" :
      this.phase === "ok" ? "Lovely!" :
      this.phase === "oops" ? "Listen again…" :
      this.holding ? "Hold it…" :
      this.chord ? "And the other!" :
      next && next.k.length > 1 ? "Two at once!" :
      next?.long ? "A long one: hold it!" : "Your turn! R1: hear it again";
  }

  private stepCall(): void {
    while (this.cued < this.cues.length && this.cues[this.cued].at <= this.phaseT) {
      const cue = this.cues[this.cued++];
      // the strip starts again for a second hearing
      this.lit = cue.index + 1;
      this.singNote(cue.note, cue.len, false);
    }
    if (this.phaseT > this.callEnds()) {
      this.callStop?.();
      this.callStop = null;
      this.enter("respond");
    }
  }

  /** The crystals sing a note of the call: light, a hop and its chime (a long note hums with its ring filling). */
  private singNote(note: Note, len: number, byPlayer: boolean): void {
    for (const k of note.k) this.flash(k, byPlayer);
    if (note.long) {
      this.callStop?.();
      this.callStop = this.c.sfx.sustain(this.step(note.k[0]), { gain: 0.24 });
      const k = note.k[0];
      const started = this.phaseT;
      this.crystals[k].ring = 0.001;
      // filled and let go in stepCrystals, by the clock
      this.longCall = { k, from: started, len };
    } else {
      for (const k of note.k) this.c.sfx.chime(this.step(k), { gain: note.k.length > 1 ? 0.26 : 0.34, length: 1.1 });
    }
  }

  private longCall: { k: number; from: number; len: number } | null = null;

  /** A crystal lights and hops; the player's also send a streak of light from the tool. */
  private flash(k: number, byPlayer: boolean): void {
    const cr = this.crystals[k], def = CRYSTALS[k], a = this.c.art;
    cr.glow = 1;
    cr.liftV -= 260;
    this.waves.push({ k, t: 0 });
    this.fx.burst(def.x, def.y, a.spark[k], { count: 12, speed: 320, size: 40, life: 0.7, gravity: -40 });
    this.fx.clip(a.clips[def.notes], def.x, def.y, byPlayer ? 520 : 440, { alpha: byPlayer ? 0.9 : 0.7 });
    if (byPlayer) {
      this.beams.push({ k, t: 0 });
      this.point = { k, t: 0.5 };
    }
  }

  private stepRespond(dt: number, input: Input): void {
    const note = this.tune[this.pos];
    this.idle += dt;

    // a long note: hold until the ring fills
    if (this.holding) {
      const h = this.holding;
      h.t += dt;
      const need = this.holdNeed();
      this.crystals[h.k].ring = clamp(h.t / need, 0, 1);
      this.crystals[h.k].glow = Math.max(this.crystals[h.k].glow, 0.8);
      if (h.t >= need) {
        h.stop();
        this.holding = null;
        this.crystals[h.k].ring = 0;
        this.c.sfx.chime(this.step(h.k) + 5, { gain: 0.2, length: 0.6 });
        this.fx.burst(CRYSTALS[h.k].x, CRYSTALS[h.k].y, this.c.art.spark[h.k], { count: 20, speed: 420, size: 44, life: 0.8, gravity: -30 });
        this.good();
      } else if (!input.held(CRYSTALS[h.k].button)) {
        h.stop();
        this.holding = null;
        this.crystals[h.k].ring = 0;
        this.slip(h.k);
      }
      return;
    }

    if (this.chord) {
      this.chord.t += dt;
      if (this.chord.t > (this.c.easy ? 0.5 : 0.35)) {
        const k = this.chord.got;
        this.chord = null;
        this.slip(k);
        return;
      }
    }

    if (input.pressed("r1") && !this.chord) {
      this.clean = false;
      this.enter("call");
      return;
    }

    for (let k = 0; k < 4; k++) {
      if (!input.pressed(CRYSTALS[k].button)) continue;
      this.idle = 0;
      if (!note.k.includes(k) || (this.chord && this.chord.got === k)) {
        this.chord = null;
        this.slip(k);
        return;
      }
      if (note.k.length > 1) {
        this.flash(k, true);
        this.c.sfx.chime(this.step(k), { gain: 0.26, length: 1.1 });
        if (!this.chord) {
          this.chord = { got: k, t: 0 };
          continue;
        }
        this.chord = null;
        this.good();
        return;
      }
      if (note.long) {
        this.flash(k, true);
        this.holding = { k, t: 0, stop: this.c.sfx.sustain(this.step(k), { gain: 0.24 }) };
        return;
      }
      this.flash(k, true);
      this.c.sfx.chime(this.step(k), { gain: 0.34, length: 1.1 });
      this.good();
      return;
    }

    // easy mode: after a wait, the next crystal glimmers
    if (this.c.easy && this.idle > 4) for (const k of note.k) this.crystals[k].hint = 1;
  }

  private holdNeed(): number {
    return this.beat * (this.c.easy ? 1.5 : 1.9);
  }

  /** One note sung back right. */
  private good(): void {
    this.pos++;
    this.lit = this.pos;
    if (this.pos < this.length) return;
    // the whole tune: the frost melts a little more
    this.round++;
    const a = this.c.art;
    this.c.sfx.fanfare();
    for (let k = 0; k < 4; k++) this.fx.burst(CRYSTALS[k].x, CRYSTALS[k].y, a.spark[k], { count: 10, speed: 360, size: 36, life: 0.9, gravity: -60 });
    // and the last of it flies off the crystals
    CRYSTALS.forEach((cr, k) => this.fx.clip(a.clips.shatter_small, cr.x, cr.y, 420, { delay: 0.1 + k * 0.07 }));
    for (let i = 0; i < 26; i++) this.fx.add({ x: rand(200, W - 200), y: rand(150, 700), vx: rand(-30, 30), vy: rand(-60, -20), img: a.mote, size: rand(30, 70), life: rand(1.2, 2.2), drag: 0.6, grow: 0.4 });
    if (this.round >= this.rounds) {
      if (this.clean) {
        this.shards = 1;
        this.shardFly = { x: CRYSTALS[3].x, y: CRYSTALS[3].y - 40, t: 0 };
        this.c.sfx.chime(12, { gain: 0.2, length: 1.6, delay: 0.5 });
      }
      this.state = "won";
      [[420, 330, 0.3], [1130, 200, 0.6], [1560, 300, 0.9]].forEach(([x, y, delay]) => this.fx.clip(a.clips.firework_gold, x, y, 460, { delay }));
    }
    this.clean = true;
    this.enter("ok");
  }

  private slip(k: number): void {
    this.hearts--;
    this.slips++;
    this.clean = false;
    this.crystals[k].shake = 1;
    this.c.sfx.oops();
    const def = CRYSTALS[k];
    this.fx.burst(def.x, def.y, this.c.art.snow, { count: 14, speed: 200, size: 30, life: 0.9, gravity: 160 });
    this.enter("oops");
  }

  rest(dt: number): void {
    this.fx.update(dt);
  }

  stars(): number {
    return this.slips === 0 ? 3 : this.slips <= 2 ? 2 : 1;
  }

  // --- motion --------------------------------------------------------------------------------------------------------

  private stepCrystals(dt: number): void {
    if (this.longCall) {
      const l = this.longCall;
      const t = (this.phaseT - l.from) / l.len;
      this.crystals[l.k].ring = clamp(t, 0, 1);
      this.crystals[l.k].glow = Math.max(this.crystals[l.k].glow, 0.8);
      if (t >= 1 || this.phase !== "call") {
        this.callStop?.();
        this.callStop = null;
        this.crystals[l.k].ring = 0;
        this.longCall = null;
      }
    }
    for (const cr of this.crystals) {
      cr.glow = Math.max(0, cr.glow - dt * 2.2);
      // a spring back to rest after the hop
      cr.liftV += (-cr.lift * 90 - cr.liftV * 9) * dt;
      cr.lift += cr.liftV * dt;
      cr.shake = Math.max(0, cr.shake - dt * 2);
      cr.hint = Math.max(0, cr.hint - dt * 0.6);
    }
  }

  /** The brother whose turn it is points his tool at each crystal he sings; the other waits. */
  private poseBoys(dt: number): void {
    if (this.point) {
      this.point.t -= dt;
      if (this.point.t <= 0 && !this.holding) this.point = null;
    }
    const target = this.point ? CRYSTALS[this.point.k] : null;
    if (target) {
      this.aim.x = damp(this.aim.x, target.x, 18, dt);
      this.aim.y = damp(this.aim.y, target.y, 18, dt);
    }
    const want = this.point ? 1 : this.phase === "respond" ? 0.35 : 0;
    this.raise = damp(this.raise, want, this.point ? 14 : 5, dt);

    for (const p of ["tristan", "henry"] as Player[]) {
      const rig = this.boys[p];
      const active = p === this.c.player;
      const pose = rig.pose;
      const [shL, shR] = rig.shoulders;
      const arm = rig.arm, reach = arm.upper + arm.fore;
      const breathe = Math.sin(this.time * 2 + (p === "henry" ? 1.3 : 0)) * 2;
      rig.dim = damp(rig.dim, active ? 0 : 0.5, 6, dt);
      pose.lean = 0;
      pose.look = 0;
      pose.grips = [false, false];
      pose.toolHand = 1;
      const rest: [{ x: number; y: number }, { x: number; y: number }] = [
        { x: shL.x - reach * 0.2, y: shL.y + reach * 0.96 + breathe * 0.3 },
        { x: shR.x + reach * 0.2, y: shR.y + reach * 0.96 + breathe * 0.3 },
      ];
      const r = active ? this.raise : 0;
      if (p === "tristan") {
        // both hands on the Cutter, arms out to meet at the grip
        const mid = { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 };
        const dx = this.aim.x - mid.x, dy = this.aim.y - mid.y, d = Math.hypot(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        const half = (shR.x - shL.x) / 2;
        const out = Math.sqrt(Math.max(1, (reach * 0.985) ** 2 - half * half));
        const grip = { x: mid.x + ux * out, y: mid.y + uy * out + breathe * 0.5 };
        const up: [typeof grip, typeof grip] = [{ x: grip.x - ux * 12, y: grip.y - uy * 12 }, grip];
        pose.hands = [mix(rest[0], up[0], r), mix(rest[1], up[1], r)];
        pose.toolAngle = lerp(Math.PI * 0.85, Math.atan2(uy, ux) + Math.PI / 2, r);
      } else {
        // the lantern held up and out in his right hand, always to his right so it stays in sight
        const out = reach * 0.985;
        const ax = this.aim.x - shR.x, ay = this.aim.y - shR.y, ad = Math.hypot(ax, ay) || 1;
        let hx = ax / ad, hy = ay / ad;
        if (hx < 0.72) { hx = 0.72; hy = -Math.sqrt(1 - hx * hx); }
        const hand = mix(rest[1], { x: shR.x + hx * out, y: shR.y + hy * out + breathe }, r);
        const moved = hand.x - pose.hands[1].x;
        pose.hands = [rest[0], hand];
        this.sway.v += -moved * 0.004 - this.sway.t * 60 * dt - this.sway.v * 4 * dt;
        this.sway.t = clamp(this.sway.t + this.sway.v * dt, -0.5, 0.5);
        pose.toolAngle = this.sway.t;
      }
      // the crystal that last sang lights his outline in its colour
      const lastLit = this.crystals.reduce((best, cr, i) => (cr.glow > this.crystals[best].glow ? i : best), 0);
      const g = this.crystals[lastLit].glow;
      rig.rim = g > 0.02 ? { at: { x: CRYSTALS[lastLit].x, y: CRYSTALS[lastLit].y }, colour: `rgba(${CRYSTALS[lastLit].colour},0.95)`, strength: g * 0.6 } : null;
    }
  }

  /** Snow drifts while it's frozen; warm motes float up as it thaws. */
  private stepAmbience(dt: number): void {
    this.snowIn -= dt;
    if (this.snowIn > 0) return;
    const a = this.c.art;
    const cold = 1 - this.thaw;
    this.snowIn = 0.12;
    if (Math.random() < cold) this.fx.add({ x: rand(0, W), y: -20, vx: rand(-20, 20), vy: rand(40, 90), img: a.snow, size: rand(10, 24), life: rand(6, 10), drag: 1, gravity: 0, grow: 1 });
    if (Math.random() < this.thaw * 0.6) this.fx.add({ x: rand(100, W - 100), y: rand(500, 1000), vx: rand(-15, 15), vy: rand(-40, -15), img: a.mote, size: rand(18, 40), life: rand(3, 6), drag: 1, gravity: 0, grow: 0.6 });
  }

  // --- drawing -------------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D, dt: number): void {
    const a = this.c.art;
    void dt;
    // the conservatory, thawing as the tunes come back
    drawCover(g, a.frozen);
    g.save();
    g.globalAlpha = clamp(this.thaw, 0, 1);
    drawCover(g, a.thawed);
    g.restore();
    g.drawImage(a.vignette, 0, 0);

    this.drawLantern(g);
    this.fx.draw(g, false);

    // pools of light on the floor under each crystal
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 4; k++) {
      const def = CRYSTALS[k], cr = this.crystals[k];
      const s = def.h * (0.9 + cr.glow * 0.5);
      g.globalAlpha = 0.25 + cr.glow * 0.6 + cr.hint * 0.3;
      g.drawImage(a.pool[k], def.x - s, floorOf(k) - s * 0.22, s * 2, s * 0.44);
    }
    g.restore();

    for (const k of DRAW_ORDER) this.drawCrystal(g, k);

    // the brothers, from behind
    for (const p of ["tristan", "henry"] as Player[]) if (p !== this.c.player) this.boys[p].draw(g);
    this.boys[this.c.player].draw(g);

    this.drawBeams(g);
    this.fx.draw(g, true);
    this.drawStrip(g);
    this.drawShard(g);
  }

  private drawCrystal(g: CanvasRenderingContext2D, k: number): void {
    const a = this.c.art, def = CRYSTALS[k], cr = this.crystals[k];
    const bob = Math.sin(this.time * 1.3 + k * 1.7) * 8;
    const shake = cr.shake > 0 ? Math.sin(this.time * 60) * 10 * cr.shake : 0;
    const x = def.x + shake, y = def.y + bob + cr.lift * 0.25;
    const h = def.h * (1 + cr.glow * 0.04);
    // the ring of a held note, behind the crystal
    if (cr.ring > 0) {
      g.save();
      g.lineCap = "round";
      g.strokeStyle = "rgba(255,255,255,0.18)";
      g.lineWidth = 12;
      g.beginPath();
      g.arc(x, y, h * 0.62, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = `rgba(${def.colour},0.95)`;
      g.shadowColor = `rgba(${def.colour},1)`;
      g.shadowBlur = 24;
      g.beginPath();
      g.arc(x, y, h * 0.62, -Math.PI / 2, -Math.PI / 2 + cr.ring * Math.PI * 2);
      g.stroke();
      g.restore();
    }
    // waves of sound rippling out
    for (const w of this.waves) {
      if (w.k !== k) continue;
      const t = w.t / 0.9;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = `rgba(${def.colour},${0.7 * (1 - t)})`;
      g.lineWidth = 10 * (1 - t) + 2;
      g.beginPath();
      g.ellipse(x, y, h * (0.3 + t * 0.6), h * (0.55 + t * 0.6), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    drawCentred(g, a.crystals[k], x, y, h);
    // frost, thinning as the conservatory thaws, and wiped away for a moment while it sings
    const frost = clamp((1 - this.thaw) * 0.6 - cr.glow * 0.6, 0, 1);
    if (frost > 0.01) drawCentred(g, a.frost[k], x, y, h, { alpha: frost });
    const glow = Math.max(cr.glow, cr.hint * (0.4 + 0.3 * Math.sin(this.time * 8)));
    if (glow > 0.01) {
      g.save();
      g.globalCompositeOperation = "lighter";
      drawCentred(g, a.glow[k], x, y, h * 1.5, { alpha: glow });
      g.restore();
    }
    // the button's letter under the crystal, lit as it sings; the keyboard key too while no controller is seen
    const by = def.y + def.h * 0.5 + 44;
    const r = 40 * (1 + cr.glow * 0.15);
    g.save();
    g.fillStyle = "rgba(30,20,10,0.72)";
    g.strokeStyle = `rgba(${def.colour},${0.8 + cr.glow * 0.2})`;
    g.lineWidth = 6;
    g.shadowColor = `rgba(${def.colour},1)`;
    g.shadowBlur = 10 + cr.glow * 30;
    g.beginPath();
    g.arc(x, by, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = "#fff6e0";
    g.font = "700 48px Cinzel Variable, Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(def.button.toUpperCase(), x, by + 3);
    if (!this.padSeen && !this.touch) {
      g.font = "600 26px Alegreya Variable, Georgia, serif";
      g.lineWidth = 6;
      g.strokeStyle = "rgba(20,12,6,0.85)";
      g.strokeText(`key ${FACE_KEYS[def.button]}`, x, by + r + 20);
      g.fillStyle = "rgba(255,246,224,0.95)";
      g.fillText(`key ${FACE_KEYS[def.button]}`, x, by + r + 20);
    }
    g.restore();
  }

  /** A streak of light from the tool to the crystal it sang. */
  private drawBeams(g: CanvasRenderingContext2D): void {
    if (!this.beams.length) return;
    const rig = this.boys[this.c.player];
    const from = rig.tip.x || rig.tip.y ? rig.tip : rig.shoulders[1];
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const b of this.beams) {
      const def = CRYSTALS[b.k], t = b.t / 0.45;
      const mx = (from.x + def.x) / 2, my = Math.min(from.y, def.y) - 120;
      for (const [w, alpha] of [[22, 0.25], [7, 0.9]] as const) {
        g.strokeStyle = `rgba(${def.colour},${alpha * (1 - t)})`;
        g.lineWidth = w * (1 - t * 0.5);
        g.beginPath();
        g.moveTo(from.x, from.y);
        g.quadraticCurveTo(mx, my, def.x, def.y);
        g.stroke();
      }
    }
    g.restore();
  }

  /** The tune as a row of gems: how long it is, which notes are long or chords, and how far it has got. */
  private drawStrip(g: CanvasRenderingContext2D): void {
    const n = this.length;
    const widths = this.tune.slice(0, n).map((note) => (note.long ? 96 : 52));
    const gap = 18;
    // a line of a song ends with a wider gap
    const after = this.tune.slice(0, n - 1).map((note) => gap * (note.rest ? 2.4 : 1));
    const total = widths.reduce((s, w) => s + w, 0) + after.reduce((s, w) => s + w, 0);
    let x = -total / 2;
    const y = 0;
    g.save();
    // a long song's strip is drawn smaller, so it stays between the boys and the lantern
    const fit = Math.min(1, 1000 / total);
    g.translate(CRYSTALS[0].x + 20 * (1 - fit), 1010);
    g.scale(fit, fit);
    g.fillStyle = "rgba(20,14,8,0.45)";
    g.beginPath();
    g.roundRect(x - 26, y - 40, total + 52, 80, 40);
    g.fill();
    for (let i = 0; i < n; i++) {
      const note = this.tune[i], w = widths[i];
      const on = i < this.lit;
      const now = this.phase === "respond" && i === this.pos;
      const ys = note.k.length > 1 ? [y - 12, y + 12] : [y];
      for (const yy of ys) {
        g.beginPath();
        const hh = note.k.length > 1 ? 13 : 20;
        g.moveTo(x, yy);
        g.lineTo(x + Math.min(w / 2, 26), yy - hh);
        g.lineTo(x + w - Math.min(w / 2, 26), yy - hh);
        g.lineTo(x + w, yy);
        g.lineTo(x + w - Math.min(w / 2, 26), yy + hh);
        g.lineTo(x + Math.min(w / 2, 26), yy + hh);
        g.closePath();
        g.fillStyle = on ? "#ffe39a" : "rgba(242,230,202,0.22)";
        if (on) { g.shadowColor = "rgba(255,220,130,0.9)"; g.shadowBlur = 16; } else g.shadowBlur = 0;
        g.fill();
        if (now) {
          g.shadowBlur = 0;
          g.strokeStyle = `rgba(255,236,180,${0.6 + 0.4 * Math.sin(this.time * 7)})`;
          g.lineWidth = 4;
          g.stroke();
        }
      }
      x += w + (after[i] ?? 0);
    }
    g.restore();
  }

  private drawLantern(g: CanvasRenderingContext2D): void {
    const a = this.c.art;
    const swing = Math.sin(this.time * 0.9) * 0.03;
    const top = LANTERN.y - LANTERN.h / 2;
    g.save();
    g.translate(LANTERN.x, 0);
    g.rotate(swing);
    g.strokeStyle = "rgba(40,34,30,0.9)";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, top + 14);
    g.stroke();
    const light = clamp(this.thaw, 0, 1);
    drawCentred(g, a.lanternFrozen, 0, LANTERN.y, LANTERN.h, { alpha: 1 - light });
    drawCentred(g, a.lanternLit, 0, LANTERN.y, LANTERN.h, { alpha: light });
    if (light > 0.02) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = light * (0.75 + 0.1 * Math.sin(this.time * 3));
      g.drawImage(a.mote, -LANTERN.h * 0.6, LANTERN.y - LANTERN.h * 0.6, LANTERN.h * 1.2, LANTERN.h * 1.2);
    }
    g.restore();
  }

  private drawShard(g: CanvasRenderingContext2D): void {
    const s = this.shardFly;
    if (!s) return;
    const a = this.c.art;
    const t = clamp(s.t / 1.6, 0, 1);
    // rises out of the top crystal, hangs, then flies up to the bar
    const x = lerp(s.x, 1500, Math.max(0, t - 0.5) * 2);
    const y = s.y - Math.min(1, t * 3) * 120 - Math.max(0, t - 0.5) * 2 * 160;
    const size = 90 * (1 - Math.max(0, t - 0.8) * 4);
    if (size <= 0) return;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.drawImage(a.shardGlow, x - size, y - size, size * 2, size * 2);
    g.restore();
    g.drawImage(a.shard, x - size / 2, y - size / 2, size, size);
  }
}

const mix = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });

// --- pictures ------------------------------------------------------------------------------------------------------

/** A pale frost coat in a crystal's own shape, with a speckle of rime. */
function frostOf(img: Img): HTMLCanvasElement {
  const c = canvas(img.width, img.height);
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-atop";
  const grad = g.createLinearGradient(0, 0, img.width * 0.3, img.height);
  grad.addColorStop(0, "rgba(240,248,255,0.92)");
  grad.addColorStop(1, "rgba(190,215,235,0.85)");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.7)" : "rgba(150,180,210,0.5)";
    const r = rand(1, 4);
    g.fillRect(rand(0, c.width), rand(0, c.height), r, r);
  }
  return c;
}

/** A crystal for when the picture is missing: a long faceted gem in its colour. */
function standInCrystal(colour: string): HTMLCanvasElement {
  const c = canvas(348, 874);
  const g = c.getContext("2d")!;
  const pts = [[174, 10], [320, 260], [290, 700], [174, 864], [58, 700], [28, 260]];
  g.fillStyle = `rgb(${colour})`;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.beginPath();
  g.moveTo(174, 10);
  g.lineTo(28, 260);
  g.lineTo(174, 420);
  g.closePath();
  g.fill();
  return c;
}

function standIn(w: number, h: number, colour: string): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext("2d")!;
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h);
  return c;
}

export const crystalSong: MinigameDef<Art> = {
  id: "crystal_song",
  title: "Crystal Song",
  place: "The Crystal Conservatory · Mom",
  levels: VERSES.length,
  storyLevels: STORY_VERSES,
  touchPad: "faces",
  levelName: (i) => `Verse ${i + 1}`,
  goal: (i) => VERSES[i]?.goal ?? "Sing the tune back.",
  hint: (i) =>
    VERSES[i]?.chords
      ? "A doubled gem on the strip means two crystals at once. Press R1 to hear the tune again."
      : VERSES[i]?.held
        ? "Watch the ring around the crystal: keep holding until it goes all the way round."
        : "Say the colours to yourself as they play: green, blue, gold… Press R1 to hear it again.",
  controls: (i) => [
    ["A B X Y", "sing the crystal in that spot"],
    ["R1", "hear the tune again"],
    ...((VERSES[i]?.held ? [["Hold", "a long note, until the ring fills"]] : []) as [string, string][]),
    ...((VERSES[i]?.chords ? [["2 at once", "press both crystals together"]] : []) as [string, string][]),
  ],
  doneText: "The crystals remember their song!",
  music: "none", // the crystals' tune has to be heard on its own

  async load(image) {
    const [frozen, thawed, lanternFrozen, lanternLit, ...gems] = await Promise.all([
      image("minigames/conservatory/frozen"),
      image("minigames/conservatory/thawed"),
      image("minigames/shared/lantern_conservatory_frozen"),
      image("minigames/shared/lantern_conservatory_lit"),
      ...CRYSTALS.map((cr) => image(`minigames/crystal_song/${cr.art}`)),
    ]);
    const crystals = gems.map((img, i) => (img ? trimmed(img) : standInCrystal(CRYSTALS[i].colour)));
    const [tristan, henry] = await Promise.all([loadBoy(image, "tristan"), loadBoy(image, "henry")]);
    const lantern = (img: Img | null, colour: string) => (img ? trimmed(img) : standIn(160, 300, colour));
    const iconCanvas = canvas(40, 100);
    iconCanvas.getContext("2d")!.drawImage(crystals[3], 0, 0, 40, 100);
    return {
      frozen: frozen ?? standIn(1920, 1080, "#7c8ea4"),
      thawed: thawed ?? standIn(1920, 1080, "#c9a46a"),
      crystals,
      frost: crystals.map(frostOf),
      glow: crystals.map((img, i) => glowOf(img, { blur: 20, size: 300, boost: 1.8, tint: `rgba(${CRYSTALS[i].colour},0.55)` })),
      lanternFrozen: lantern(lanternFrozen, "#a8b8c8"),
      lanternLit: lantern(lanternLit, "#e8d8a8"),
      boys: { tristan, henry },
      spark: CRYSTALS.map((cr) => twinkle(cr.colour)),
      pool: CRYSTALS.map((cr) => softLight(`rgba(${cr.colour},0.8)`, 256)),
      snow: softLight("rgba(240,248,255,0.95)", 32),
      mote: softLight("rgba(255,214,150,0.8)", 64),
      shard: shard(),
      shardGlow: softLight("rgba(255,240,190,0.9)", 128),
      vignette: vignette(0.5),
      clips: await loadClips(image, ["music_green", "music_red", "music_blue", "music_gold", "shatter_small", "firework_gold"]),
      icon: iconCanvas.toDataURL(),
    };
  },

  level: (context) => new VerseLevel(context),
};
