// Hold the Light (Region 5, the Skybridge: Bedimurk's darkness): a wave-survival game. The boy stands in a forest
// clearing at the end of the bridge of light while shadow critters pour out of Bedimurk's storm. His light shines by
// itself (Tristan's Cutter sweeps an arc, Henry's lantern sends out a ring); he only has to keep moving. Popped
// critters leave motes of light, and each time the bar fills he picks one of three cards: a light power that fights by
// itself (sparks, darts, zaps, notes, frost, flames, stars, fireworks), a boost, or a gold power once a full light power
// meets its partner boost. He carries four light powers and five boosts, so every run grows its own build. The
// brothers take a wave each and the powers carry over, so they build one light together. The story plays four waves;
// the Minigames page adds more nights of four (holdWaves.ts), and an endless mode with a best time.
//
// Every night has its own place in the forest (holdPlaces.ts), with trees, rocks and stone terraces that he and the
// critters on the ground have to go round (holdMaps.ts); flyers go straight over. Beacon stones and snacks are out
// there to run for.
//
// Everything is drawn in art px at 3x on the same pixel grid as the platformers: the boys' pixel sheets, the critters
// (holdFoes.ts), the packs' pixel effects (platformer/fx.ts and holdFx.ts), and Ryan's forest pack (holdForest.ts).

import { canvas, clamp, pick, rand, softLight, type Img } from "../framework/draw";
import type { Input } from "../framework/input";
import type { Hud, Level, LevelContext, MinigameDef } from "../framework/types";
import { FX, FxPlayer, loadFx, type FxName, type FxSheets } from "../platformer/fx";
import { drawHero, FEET, heroMid, loadHeroes, type Anim as HeroAnim, type HeroArt } from "../platformer/hero";
import type { Anim as FoeAnim } from "./climbFoes";
import { KIND_LIST, KINDS, loadHoldFoes, type HoldFoeArt } from "./holdFoes";
import { drawStand, growForest, loadForest, type Forest, type ForestArt } from "./holdForest";
import { HoldFx, loadHoldFx, type HoldFxSheets } from "./holdFx";
import { Flow, HoldMap, TILE } from "./holdMaps";
import { PLACES } from "./holdPlaces";
import { ENDLESS, STORY_WAVES, WAVES, type HoldWave, type Kind } from "./holdWaves";
import { loadPickups, type PickupArt } from "./pickups";
import { voiceFile } from "../../engine/voices.mjs";
import { sandbox } from "../../shell/sandbox";

// --- tuning (art px and seconds) -----------------------------------------------------------------------------------

/** Screen px per art px: 3, a wider view than the platformers' 4, so he sees the critters coming. */
const S = 3;
const VIEW = { w: 640, h: 360 };
const HERO = { speed: 74, r: 6, invuln: 1.25 };
const MOTE = { reach: 18, pull: 210, life: 40 };
const FLARE = { cool: 14, r: 80 };
/** A beacon stone: how near he has to come to light it, how far its light reaches and how long, and its rest after. */
const BEACON = { near: 30, r: 74, life: 9, rest: 40 };
/** Snacks lie about for him to find: a heart each. */
const SNACK = { first: 14, every: 20, most: 3 };
const SNACKS = ["cupcake", "cookie", "watermelon", "cherry", "strawberry", "banana"];
const BEST_KEY = "sparks.hold_light.best";

/** The sides of the view that critters come in from; the storm is at the top. */
const EDGES = ["top", "right", "bottom", "left"] as const;
/** A giant: twice the size and much tougher, but slower. */
const GIANT = { size: 2, hp: 9, speed: 0.7 };
/** What the banner says when one of these comes. */
const ARRIVES: Partial<Record<Kind, string>> = { king: "The Pumpkin King!", mantis: "Look out, a mighty mantis!", nest: "A nest! Pop it quick!" };
/** The Pumpkin King's hop: a rest, then the jump, and how far his landing shakes the ground. */
const KING = { rest: 1.4, jump: 14 / 15, speed: 130, r: 36 };
/** The mantis's swipe: how long it is, when in it the swipe comes, and how far that reaches. */
const MANTIS = { swipe: 20 / 18, hit: 0.62, r: 46 };
/** The goo with the skull in it: melting, bare, pulling itself together. */
const GOO = { melt: 22 / 20, bare: 2.6, mend: 35 / 20 };
/** Critters further from him than this give up and come in again nearer by. */
const FAR = 470;
/** How big a critter is, from its middle. */
const radius = (f: Foe): number => KINDS[f.kind].r * f.size;

// --- the powers ----------------------------------------------------------------------------------------------------

/** Light powers fight by themselves; boosts make him and every light better. He carries only so many of each, so every
 *  run grows a different build, and a full light power with its partner boost turns gold. */
const WEAPONS = ["orbit", "darts", "zap", "song", "frost", "embers", "star", "fireworks"] as const;
const BOOSTS = ["bright", "wide", "quick", "feet", "magnet", "heart", "burst", "clover", "guard", "slow", "more"] as const;
type Weapon = (typeof WEAPONS)[number];
type Boost = (typeof BOOSTS)[number];
type UpId = Weapon | Boost;
const UP_LIST: UpId[] = [...WEAPONS, ...BOOSTS];
const isWeapon = (u: UpId): u is Weapon => (WEAPONS as readonly string[]).includes(u);
const SLOTS = { weapons: 4, boosts: 5 };

/** What each power is called and does, in words a 9-year-old reads to a 6-year-old; `icon` is its cell in the item icon set. */
const UPS: Record<UpId, { name: string; text: string; first?: string; max: number; icon: [number, number] }> = {
  orbit: { name: "Circling Sparks", first: "Sparks of light fly round you and pop critters.", text: "One more spark flies round you.", max: 5, icon: [6, 0] },
  darts: { name: "Light Darts", first: "Darts of light zip at the nearest critters.", text: "One more dart, a bit more often.", max: 5, icon: [6, 7] },
  zap: { name: "Chain Zap", first: "A zap jumps from critter to critter.", text: "The zap jumps one critter farther and hits harder.", max: 5, icon: [2, 4] },
  song: { name: "Crystal Song", first: "G-Mom's song sends notes spinning out all round you.", text: "More notes, and they hit harder.", max: 5, icon: [0, 5] },
  frost: { name: "Frost Ring", first: "A ring of frost freezes the critters near you.", text: "A bigger ring, and they stay frozen longer.", max: 5, icon: [1, 4] },
  embers: { name: "Warm Embers", first: "Little flames light up behind you as you run.", text: "Bigger flames that last longer.", max: 5, icon: [0, 4] },
  star: { name: "Bouncing Star", first: "A star bounces all round the screen, popping critters.", text: "Faster stars, and more of them.", max: 5, icon: [7, 5] },
  fireworks: { name: "Fireworks", first: "A firework flies at the biggest crowd and bursts.", text: "Bigger bursts, and more fireworks.", max: 5, icon: [14, 4] },
  bright: { name: "Brighter Light", text: "Every light you have hits harder.", max: 5, icon: [4, 13] },
  wide: { name: "Wider Light", text: "Every light you have reaches farther.", max: 5, icon: [8, 4] },
  quick: { name: "Quicker Light", text: "Every light you have comes back sooner.", max: 5, icon: [11, 4] },
  feet: { name: "Swift Feet", text: "Run faster.", max: 5, icon: [9, 0] },
  magnet: { name: "Mote Magnet", text: "Grab motes of light from farther away.", max: 5, icon: [12, 18] },
  heart: { name: "Warm Heart", text: "One more heart, and one heart back now.", max: 3, icon: [4, 5] },
  burst: { name: "Beacon Burst", text: "Your B flash gets bigger and comes back sooner.", max: 5, icon: [6, 19] },
  clover: { name: "Lucky Clover", text: "Critters drop more motes, and hearts more often.", max: 5, icon: [7, 1] },
  guard: { name: "Guard Shield", first: "A shield stops one bump, then grows back.", text: "Your shield grows back sooner.", max: 5, icon: [1, 5] },
  slow: { name: "Sleepy Sand", text: "The critters move slower.", max: 5, icon: [12, 13] },
  more: { name: "More Light", text: "One more spark, dart, zap, note, star and firework.", max: 2, icon: [8, 5] },
};

/** Gold powers: a full light power plus its partner boost. */
const EVOS: Record<Weapon, { needs: Boost; name: string; text: string }> = {
  orbit: { needs: "wide", name: "Sun Ring", text: "Eight big sparks whirl round you and hit twice as hard." },
  darts: { needs: "quick", name: "Star Shower", text: "Twice the darts, and each flies through three critters." },
  zap: { needs: "bright", name: "Sky Lightning", text: "Lightning leaps through a dozen critters at once." },
  song: { needs: "heart", name: "G-Mom's Song", text: "Twice the notes, and the song gives you a heart back now and then." },
  frost: { needs: "slow", name: "Deep Freeze", text: "A huge frost ring, twice as often." },
  embers: { needs: "feet", name: "Blazing Trail", text: "Big flames that last longer and hit twice as hard." },
  star: { needs: "more", name: "Shooting Stars", text: "Three more stars bounce around." },
  fireworks: { needs: "burst", name: "Grand Finale", text: "Every firework bursts into four more." },
};
/** When nothing is left to pick: G-Mom's carrot cake. */
const CAKE = { name: "Carrot Cake", text: "G-Mom's best! Two hearts back.", icon: [0, 16] as [number, number] };

/** One card on the power menu. */
interface Card { id: UpId | "cake"; gold?: boolean }

/** What carries from wave to wave: the powers, the gold ones, the motes towards the next one, and powers still to pick. */
interface RunState {
  ups: Record<UpId, number>;
  gold: Weapon[];
  xp: number;
  lvl: number;
  pending: number;
}

const freshRun = (): RunState => ({ ups: Object.fromEntries(UP_LIST.map((u) => [u, 0])) as Record<UpId, number>, gold: [], xp: 0, lvl: 0, pending: 0 });
const copyRun = (r: RunState): RunState => ({ ...r, ups: { ...r.ups }, gold: [...r.gold] });
/** Motes for the next power. */
const need = (lvl: number) => 5 + lvl * 4;

/** Three cards: a gold power whenever one is ready, then powers he has (twice as likely, so a build grows) or has room for. */
function cardsFor(run: RunState): Card[] {
  const owned = (u: UpId) => run.ups[u] > 0;
  const nW = WEAPONS.filter(owned).length, nB = BOOSTS.filter(owned).length;
  const out: Card[] = [];
  const gold = WEAPONS.filter((w) => !run.gold.includes(w) && run.ups[w] >= UPS[w].max && owned(EVOS[w].needs));
  if (gold.length) out.push({ id: pick(gold), gold: true });
  const open = UP_LIST.filter((u) => run.ups[u] < UPS[u].max && (owned(u) || (isWeapon(u) ? nW < SLOTS.weapons : nB < SLOTS.boosts)));
  // the very first pick is all light powers, so it feels big
  const pool = nW === 0 ? open.filter(isWeapon) : open;
  while (out.length < 3 && pool.length) {
    const w = pool.map((u) => (owned(u) ? 2 : 1)), sum = w.reduce((s, v) => s + v, 0);
    let r = Math.random() * sum, i = 0;
    while ((r -= w[i]) > 0 && i < pool.length - 1) i++;
    out.push({ id: pool.splice(i, 1)[0] });
  }
  if (out.length < 3) out.push({ id: "cake" });
  return out;
}

/** The card's power goes into the run (hearts are the level's business). */
function takeCard(run: RunState, card: Card): void {
  if (card.id === "cake") return;
  if (card.gold) run.gold.push(card.id as Weapon);
  else run.ups[card.id]++;
}

// --- the family's help -----------------------------------------------------------------------------------------------

/** Now and then a picture lies on the grass: running over it calls a family member, who slides in with a line and helps
 *  across the whole screen. Logan has no picture, so his truck comes on instead. */
type Helper = "mom" | "ryan" | "dad" | "kayla" | "gmom" | "logan";
const HELPERS: Record<Helper, { name: string; line: string; sprite: string | null; icon: [number, number] | "oak" | "notes" | "truck"; colour: string }> = {
  mom: { name: "Mom", line: "Here you go, Sheehan boys!", sprite: "sprites/mom_everyday_cheering", icon: [1, 4], colour: "#bfe8ff" },
  ryan: { name: "Uncle Ryan", line: "Heads up, fellas!", sprite: "sprites/ryan_everyday_cheering", icon: "oak", colour: "#cfe6a8" },
  dad: { name: "Dad", line: "Hang on, boys. I've got this one.", sprite: "sprites/dad_everyday_happy", icon: [2, 15], colour: "#ffc68a" },
  kayla: { name: "Aunt Kayla", line: "Allez, les garçons! I've got them!", sprite: "sprites/kayla_everyday_cheering", icon: [6, 14], colour: "#e7b6ff" },
  gmom: { name: "G-Mom", line: "A song for my Sheehan boys!", sprite: "sprites/gmom_everyday_cheering", icon: "notes", colour: "#bfe0ff" },
  logan: { name: "Logan", line: "Vroom vroom! Big truck!", sprite: "sprites/logan_everyday_happy", icon: "truck", colour: "#ffd27a" },
};
const HELPER_LIST = Object.keys(HELPERS) as Helper[];
/** Each helper's shout as a voice clip (assets/audio/voice), named as the voice sheet names it (tools/voice-sheet.mjs). */
const shoutOf = (who: Helper) => `voice/${voiceFile(`${HELPERS[who].name}: ${HELPERS[who].line}`, who)}`;
const HELP = { first: 22, every: 38, life: 18, cut: 1.9, hit: 0.5 };

/** How a critter is held still: ice (the Frost Ring and Mom's blizzard) or Aunt Kayla's yarn. */
type Hold = "ice" | "yarn";

// --- art -----------------------------------------------------------------------------------------------------------

interface Art {
  heroes: Record<"tristan" | "henry", HeroArt>;
  fx: FxSheets;
  foes: HoldFoeArt;
  hfx: HoldFxSheets;
  pickups: PickupArt;
  forest: ForestArt | null;
  /** The place grown last: a whole night is played in one. */
  place: Place | null;
  /** Motes, hearts and snacks: spinning gems, 7 frames of 16 px. */
  gems: { small: Img | null; gold: Img | null; heart: Img | null };
  snacks: Img[];
  icons: Record<UpId | "cake", Img>;
  warm: HTMLCanvasElement;
  cool: HTMLCanvasElement;
  pink: HTMLCanvasElement;
  fire: HTMLCanvasElement;
  /** A soft dark cloud puff for the storm. */
  puff: HTMLCanvasElement;
  clock: string;
  /** The family's pictures for their slide-in, and each one's pickup picture. */
  family: Partial<Record<Helper, Img>>;
  helpIcons: Record<Helper, Img>;
  /** Logan's big truck (Ryan's pixel art, facing right), or the little code-drawn one. */
  truck: Img;
  /** One of Uncle Ryan's falling stones. */
  stone: HTMLCanvasElement | null;
  /** The shared run: the state a level started from (for a retry) and the state the last won level ended with. */
  run: { start: { level: number; state: RunState } | null; end: { level: number; state: RunState } | null };
}

/** A night's place: its map, the way to him through it, and its picture. */
interface Place { i: number; map: HoldMap; flow: Flow; forest: Forest }

// --- the level -----------------------------------------------------------------------------------------------------

interface Foe {
  kind: Kind;
  /** 1, or a giant's 2. */
  size: number;
  x: number;
  y: number;
  hp: number;
  /** The big ones' hit points at the start, for the bar over their heads. */
  full: number;
  t: number;
  /** Knocked back this fast; fades. */
  kx: number;
  ky: number;
  flash: number;
  flip: boolean;
  /** Sparks, notes, stars and flames each hit a critter at most this often. */
  cd: { orb: number; note: number; star: number; ember: number };
  /** Held still (frozen or tied up) for this long. */
  frozen: number;
  hold: Hold;
  /** Tumbling head over heels (blown by Dad's wind or bowled by a truck) for this long. */
  tumble: number;
  /** Slime hop, zapper fire, imp blow: its own clock and phase. */
  act: number;
  phase: number;
  /** A ring critter heads for where he was when the ring formed. */
  ring?: { x: number; y: number };
  /** Popping in the wave's last chain, after this delay. */
  popAt: number;
  dead: boolean;
  /** On the ground: when to look again whether the straight way to him is open, whether it was, and where it stood. */
  look: number;
  straight: boolean;
  lx: number;
  ly: number;
}
interface Beacon { x: number; y: number; /** Seconds it still shines, and until it can be lit again. */ lit: number; rest: number; tick: number }
interface Snack { x: number; y: number; t: number; img: number }

interface Mote { x: number; y: number; big: boolean; t: number; pulled: boolean }
/** Darts, notes and stars are his; a spark is a zapper's. A note spins out from where it was sung (o, a, r). */
interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: "dart" | "spark" | "note" | "star";
  pierce?: number;
  hit?: Set<Foe>;
  o?: { x: number; y: number; a: number; r: number };
}
interface Ember { x: number; y: number; t: number; life: number; r: number }
/** A little flying bit of a helper's effect, in art px with a height (z) above the ground. */
interface Part {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  g: number;
  t: number;
  life: number;
  size: number;
  col: string;
  kind: "dot" | "flake" | "shard" | "pebble" | "leaf" | "star" | "puff" | "img" | "note";
  add: boolean;
  img?: Img;
  rot: number;
  vr: number;
}
interface Rocket { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; small: boolean }
interface Bolt { pts: { x: number; y: number }[]; t: number }

class HoldLight implements Level {
  hud: Hud;
  state: Level["state"] = "playing";
  shards = 0;

  private run: RunState;
  private place: Place;
  private map: HoldMap;
  /** Where he stands (the effects that move with him read it). */
  x: number;
  y: number;
  private aim = { x: 1, y: 0 };
  private facing: 1 | -1 = 1;
  private moving = false;
  private runPhase = 0;
  private hearts: number;
  private heartsMax: number;
  private lostHearts = 0;
  private invuln = 0;
  private hurtT = -1;
  private push = { x: 0, y: 0 };
  private time = 0;
  /** Seconds into the wave. */
  private t = 0;
  private len: number;
  /** The wave being held; null in Endless. */
  private wave: HoldWave | null;
  private endless: boolean;
  private foes: Foe[] = [];
  private motes: Mote[] = [];
  private shots: Shot[] = [];
  private fx: FxPlayer;
  private hfx: HoldFx;
  private beacons: Beacon[];
  private snacks: Snack[] = [];
  private snackT = SNACK.first;
  private trailT = 0;
  private spawnAcc = 0;
  private rings = new Set<number>();
  private giants = 0;
  /** The boy's light: Tristan's swing or Henry's ring, timer and which critters it has hit. */
  /** Which way the Cutter's swing goes (radians). */
  private swing = 0;
  private beam = { cd: 0.6, t: -1, hit: new Set<Foe>(), swung: false };
  private dartCd = 1;
  private zapCd = 1.2;
  private songCd = 1.5;
  private frostCd = 2;
  private starCd = 0.5;
  private fwCd = 1.5;
  private embers: Ember[] = [];
  private emberAt = { x: 0, y: 0 };
  private bolts: Bolt[] = [];
  private pulses: { x: number; y: number; r: number; t: number }[] = [];
  private rockets: Rocket[] = [];
  /** Seconds until the Guard Shield is back (0: it's up). */
  private guardT = 0;
  private songHealT = 0;
  private flareCd = 3;
  /** The family's help: the picture on the grass, the one coming on now, and what they're doing. */
  private helpT = HELP.first;
  private helpItem: { who: Helper; x: number; y: number; t: number } | null = null;
  private lastHelper: Helper | null = null;
  private cutIn: { who: Helper; t: number; done: boolean } | null = null;
  /** Seconds he stays safe after a helper's attack lands (it also lasts while their stones, wind or trucks are out). */
  private helpSafe = 0;
  private stones: { x: number; y: number; t: number; big: boolean; rot: number }[] = [];
  private wind: { t: number; dir: 1 | -1; hit: Set<Foe> } | null = null;
  private trucks: { x: number; y: number; dir: 1 | -1; t: number }[] = [];
  private strands: { f: Foe; x0: number; y0: number; t: number; col: string; seed: number }[] = [];
  private waves: { x: number; y: number; r: number; t: number; life: number; col: string; w: number }[] = [];
  private parts: Part[] = [];
  private timers: { t: number; run: () => void }[] = [];
  private flash = { col: "#fff", t: -1, life: 0.3, a: 0 };
  private shake = 0;
  /** Seconds into Mom's blizzard and G-Mom's song (-1: none). */
  private blizzard = -1;
  private songT = -1;
  private flareT = -1;
  private flareR = 0;
  private cam = { x: 0, y: 0 };
  private banner = { text: "", t: -1 };
  private choice: { options: Card[]; at: number; t: number } | null = null;
  private wonT = -1;
  private lostT = -1;
  private storm = 1;
  private sounds = { pop: 0, mote: 0 };
  private dark: HTMLCanvasElement;
  private best: number;

  constructor(private c: LevelContext<Art>) {
    this.endless = c.level >= ENDLESS;
    this.wave = this.endless ? null : WAVES[c.level];
    this.len = this.wave?.secs ?? Infinity;
    this.run = this.startRun();
    this.heartsMax = (c.easy ? 9 : 6) + this.run.ups.heart;
    this.hearts = this.heartsMax;
    this.fx = new FxPlayer(c.art.fx);
    this.hfx = new HoldFx(c.art.hfx);
    this.place = placeFor(c.art, this.endless ? PLACES.length - 1 : Math.floor(c.level / 4));
    this.map = this.place.map;
    this.x = this.map.start.x;
    this.y = this.map.start.y;
    this.beacons = this.map.beacons.map((b) => ({ ...b, lit: 0, rest: 0, tick: 0 }));
    for (const st of this.place.forest.stands) st.alpha = 1;
    this.best = this.endless ? Number(localStorage.getItem(BEST_KEY) ?? 0) || 0 : 0;
    this.hud = {
      hearts: this.hearts,
      heartsMax: this.heartsMax,
      progress: 0,
      goal: this.endless ? 0 : this.len,
      icons: [c.art.clock],
      active: -1,
      note: "seconds",
    };
    this.dark = canvas(VIEW.w / 2, VIEW.h / 2);
    this.camFollow(1);
    this.bannerSay(this.wave?.banner ?? "How long can you hold the light?");
  }

  /** The powers this level starts with: a retry starts over from the same place, the next wave carries on, and a new
   *  night starts from nothing but a few powers to pick. */
  private startRun(): RunState {
    const r = this.c.art.run, L = this.c.level, { part = 4, picks = 0 } = this.wave ?? {};
    let state: RunState;
    if (r.start?.level === L) state = copyRun(r.start.state);
    else if (part && r.end && r.end.level === L - 1) state = copyRun(r.end.state);
    else {
      // a new night, or one started partway (from the Minigames page): a few powers per wave missed, picked at random
      state = freshRun();
      state.pending = picks;
      for (let i = 0; i < part * 3; i++) {
        const cards = cardsFor(state).filter((c) => c.id !== "cake" && c.id !== "heart");
        if (!cards.length) break;
        takeCard(state, pick(cards));
        state.lvl++;
      }
    }
    r.start = { level: L, state: copyRun(state) };
    return state;
  }

  private get playing(): boolean {
    return this.state === "playing" && this.wonT < 0 && this.lostT < 0;
  }

  // --- the loop ----------------------------------------------------------------------------------------------------

  update(dt: number, input: Input): void {
    if (this.choice) return this.choose(dt, input);
    // while a helper slides in the world nearly stops, then their help lands
    if (this.cutIn) {
      const c = this.cutIn;
      c.t += dt;
      if (!c.done && c.t >= HELP.hit) { c.done = true; this.help(c.who); }
      if (c.t >= HELP.cut) this.cutIn = null;
      if (!c.done) dt *= 0.1;
    }
    this.time += dt;
    this.fx.update(dt);
    this.hfx.update(dt);
    if (this.banner.t >= 0) this.banner.t += dt;
    this.sounds.pop = Math.max(0, this.sounds.pop - dt);
    this.sounds.mote = Math.max(0, this.sounds.mote - dt);
    if (this.playing) {
      this.t += dt;
      this.move(dt, input);
      this.spawn(dt);
      this.shine(dt);
      this.helpers(dt);
      this.treats(dt);
      if (input.pressed("b")) this.flare();
      if (!this.endless && this.t >= this.len) this.clearWave();
    } else this.moving = false;
    this.flareCd = Math.max(0, this.flareCd - dt);
    if (this.flareT >= 0 && (this.flareT += dt) > 0.6) this.flareT = -1;
    this.updateFoes(dt);
    this.updateShots(dt);
    this.updateLights(dt);
    this.updateHelp(dt);
    this.updateMotes(dt);
    this.updateBeacons(dt);
    if (this.hurtT >= 0 && (this.hurtT += dt) > 0.3) this.hurtT = -1;
    this.invuln = Math.max(0, this.invuln - dt);
    this.helpSafe = Math.max(0, this.helpSafe - dt);
    this.camFollow(dt);
    // the last wave's storm melts away
    // motes still flying in after the wave count towards the next power
    if (this.wonT >= 0 && !this.endless) this.c.art.run.end = { level: this.c.level, state: copyRun(this.run) };
    if (this.wonT >= 0) this.storm = Math.max(0, this.storm - dt * (this.wave?.part === 3 ? 0.8 : 2));
    if (this.wonT >= 0 && (this.wonT += dt) > 2.4 && this.state === "playing") this.state = "won";
    if (this.lostT >= 0 && (this.lostT += dt) > 1.3 && this.state === "playing") this.state = "lost";
    // a power to pick, once nothing else is going on
    if (this.playing && this.run.pending > 0 && this.t > 0.6) this.offer();
    this.hud.hearts = this.hearts;
    this.hud.heartsMax = this.heartsMax;
    this.hud.progress = Math.floor(this.t);
  }

  private move(dt: number, input: Input): void {
    const sp = HERO.speed * (1 + 0.12 * this.run.ups.feet);
    const ix = this.hurtT >= 0 ? 0 : input.x, iy = this.hurtT >= 0 ? 0 : input.y;
    const m = Math.hypot(ix, iy);
    this.moving = m > 0.15;
    if (this.moving) {
      this.aim = { x: ix / m, y: iy / m };
      if (Math.abs(ix) > 0.2) this.facing = ix > 0 ? 1 : -1;
      this.runPhase += dt * 14 * Math.min(1, m + 0.3);
    }
    const p = { x: this.x + (ix * sp + this.push.x) * dt, y: this.y + (iy * sp + this.push.y) * dt };
    this.map.keepOut(p, 5);
    this.x = p.x;
    this.y = p.y;
    // a little dust off the paths
    if (this.moving && (this.trailT -= dt) <= 0) {
      this.trailT = 0.28;
      if (this.map.dirt[this.map.cell(p.x, p.y)]) this.hfx.play("trail", p.x - this.aim.x * 6, p.y + 1, { under: true, alpha: 0.6 });
    }
    this.push.x *= Math.exp(-3 * dt);
    this.push.y *= Math.exp(-3 * dt);
  }

  // --- critters ----------------------------------------------------------------------------------------------------

  /** How far on the critters are: the wave's stage, or endless growing a step every 40 s. */
  private get stage(): number {
    return this.endless ? Math.floor(this.t / 40) : this.wave!.stage;
  }

  private spawn(dt: number): void {
    const w = this.stage;
    const k = this.endless ? 1 + Math.min(2.5, this.t / 150) : 1 + 1.0 * (this.t / this.len);
    // bursts: 11 s of them, then 7 s with hardly any
    const burst = this.wave?.bursts ? (this.t % 18 < 11 ? 1.4 : 0.2) : 1;
    const rate = (0.74 + 0.31 * Math.min(w, 6)) * k * (this.c.easy ? 0.7 : 1) * (this.wave?.crowd ?? 1) * burst;
    this.spawnAcc += rate * dt;
    const cap = 70 + 20 * Math.min(w, 5);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.foes.length >= cap) continue;
      this.arrive(this.kindFor(w));
    }
    // swarms close in from all round at half way and near the end (endless: every 45 s)
    const marks = this.endless ? [Math.floor(this.t / 45)] : (this.wave?.rings ?? [0.5, 0.88]).map((at, i) => (this.t >= this.len * at ? i + 1 : 0));
    for (const mark of marks) {
      if (mark <= 0 || this.rings.has(mark)) continue;
      this.rings.add(mark);
      const n = 14 + 4 * Math.min(w, 5), kind: Kind = this.wave?.ringOf ?? (w >= 2 ? "flapper" : "bat");
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        let at = { x: this.x + Math.cos(a) * 190, y: this.y + Math.sin(a) * 130 };
        if (KINDS[kind].fly) at = this.inside(at);
        else {
          at = this.map.freeSpot(at.x, at.y);
          // walled off on that side: this one comes in from further away
          if (Math.hypot(at.x - this.x, at.y - this.y) < 90) at = this.offScreen(kind);
        }
        const f = this.add(kind, at);
        if (this.seen(at)) this.hfx.play("spawn", at.x, at.y - 8, { scale: 0.5 });
        f.ring = { x: this.x, y: this.y };
      }
      this.bannerSay("Here they come!");
      this.c.sfx.sample("htl_wave", 0.5);
    }
    const giants = this.wave?.giants;
    if (giants && this.giants < giants.at.length && this.t >= this.len * giants.at[this.giants]) this.big([giants.kind].flat()[this.giants++ % [giants.kind].flat().length]);
    // endless: a big one every minute, each kind in turn
    if (this.endless && this.t >= 60 * (this.giants + 1)) this.big((["nest", "king", "mantis"] as const)[this.giants++ % 3]);
  }

  /** One of the big ones: a boss, or a critter twice its size. */
  private big(kind: Kind): void {
    const boss = KINDS[kind].boss;
    // a nest is simply there, a way off, somewhere he can see it
    let at = this.offScreen(kind);
    if (KINDS[kind].still) {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2, p = this.map.freeSpot(this.x + Math.cos(a) * 190, this.y + Math.sin(a) * 120), d = Math.hypot(p.x - this.x, p.y - this.y);
        if (d > 110 && d < 260 && this.seen(p, -20)) { at = p; break; }
      }
      this.hfx.play("spawn", at.x, at.y - 14);
    }
    const f = this.add(kind, at);
    if (!boss) {
      f.size = GIANT.size;
      f.hp *= GIANT.hp;
    }
    f.act = 0;
    f.full = f.hp;
    this.bannerSay(ARRIVES[kind] ?? "Here comes a big one!");
    this.c.sfx.sample("htl_wave", 0.5);
  }

  private kindFor(w: number): Kind {
    const mix = this.wave?.kinds;
    const weight = (k: Kind) => mix?.[k] ?? KINDS[k].weight;
    const open = mix ? (Object.keys(mix) as Kind[]) : KIND_LIST.filter((k) => KINDS[k].from <= w && !(k === "bat" && w === 0 && this.t < 12));
    const sum = open.reduce((s, k) => s + weight(k), 0);
    let r = Math.random() * sum;
    for (const k of open) if ((r -= weight(k)) <= 0) return k;
    return open[0];
  }

  private seen(p: { x: number; y: number }, m = 8): boolean {
    const c = this.cam;
    return p.x > c.x - m && p.x < c.x + VIEW.w + m && p.y > c.y - m && p.y < c.y + VIEW.h + m;
  }

  /** The same spot, kept on the map (flyers may be anywhere on it). */
  private inside(p: { x: number; y: number }): { x: number; y: number } {
    return { x: clamp(p.x, 10, this.map.W - 10), y: clamp(p.y, 24, this.map.H - 6) };
  }

  /** Just outside the view, mostly from the storm's side. Where the woods or a wall leave no room there, a critter on
   *  the ground comes in at the nearest open spot well away from him. */
  private offScreen(kind: Kind): { x: number; y: number } {
    const edges = this.wave?.from, fly = KINDS[kind].fly, { x: cx, y: cy } = this.cam, m = 18;
    let spare: { x: number; y: number } | null = null;
    for (let i = 0; i < 14; i++) {
      const side = edges && i < 10 ? EDGES.indexOf(pick(edges)) : Math.random() < 0.45 ? 0 : Math.floor(rand(1, 4));
      const p = side === 0 ? { x: rand(cx, cx + VIEW.w), y: cy - m } : side === 1 ? { x: cx + VIEW.w + m, y: rand(cy, cy + VIEW.h) } : side === 2 ? { x: rand(cx, cx + VIEW.w), y: cy + VIEW.h + m } : { x: cx - m, y: rand(cy, cy + VIEW.h) };
      const at = fly ? this.inside(p) : this.map.freeSpot(p.x, p.y);
      if (!this.seen(at, 6)) return at;
      if (!spare && Math.hypot(at.x - this.x, at.y - this.y) > 110) spare = at;
    }
    return spare ?? this.map.freeSpot(this.x + (this.x < this.map.W / 2 ? 200 : -200), this.y);
  }

  /** One more critter; one that turns up in plain sight comes out of a ring of the storm's magic. */
  private arrive(kind: Kind): Foe {
    let at = this.offScreen(kind);
    // the mudman comes up out of the ground close by
    if (kind === "mud") at = this.nearby(120, 180) ?? at;
    const f = this.add(kind, at);
    if (kind !== "mud" && this.seen(at)) this.hfx.play("spawn", at.x, at.y - 8, { scale: 0.5 });
    return f;
  }

  /** An open spot between so near and so far from him, or null. */
  private nearby(from: number, to: number): { x: number; y: number } | null {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = rand(from, to), p = this.map.freeSpot(this.x + Math.cos(a) * d, this.y + Math.sin(a) * d * 0.7);
      if (Math.hypot(p.x - this.x, p.y - this.y) > from * 0.65 && this.seen(p, -12)) return p;
    }
    return null;
  }

  private add(kind: Kind, at: { x: number; y: number }): Foe {
    const hp = KINDS[kind].hp * (1 + 0.15 * Math.min(this.stage, 8));
    const f: Foe = { kind, size: 1, x: at.x, y: at.y, hp, full: hp, t: rand(0, 2), kx: 0, ky: 0, flash: 0, flip: false, cd: { orb: 0, note: 0, star: 0, ember: 0 }, frozen: 0, hold: "ice", tumble: 0, act: rand(0, 1.5), phase: 0, popAt: -1, dead: false, look: rand(0, 0.25), straight: true, lx: at.x, ly: at.y };
    if (kind === "mud") f.act = 0;
    this.foes.push(f);
    return f;
  }

  private updateFoes(dt: number): void {
    const easy = (this.c.easy ? 0.85 : 1) * (1 - 0.07 * this.run.ups.slow);
    this.place.flow.to(this.x, this.y);
    const hatched: { x: number; y: number }[] = [];
    for (const f of this.foes) {
      f.flash = Math.max(0, f.flash - dt);
      for (const k in f.cd) f.cd[k as keyof Foe["cd"]] -= dt;
      if (f.popAt >= 0) {
        if ((f.popAt -= dt) < 0) this.pop(f, false);
        continue;
      }
      f.tumble = Math.max(0, f.tumble - dt);
      if (f.frozen > 0) {
        // frozen in a block of ice: still knocked about, but it can't move, act or bump him; the ice shatters at the end
        if ((f.frozen -= dt) <= 0)
          this.spray(f.x, f.y - radius(f), 6, f.hold === "ice"
            ? { col: ["#ffffff", "#bfe8ff", "#7cc4ff"], speed: [30, 80], up: [30, 80], g: 300, life: [0.4, 0.7], size: [1.5, 3], kind: "shard" }
            : { col: ["#c77bff", "#ffcf4a"], speed: [20, 60], up: [20, 60], g: 300, life: [0.3, 0.6], size: [1, 2], kind: "dot" });
        f.x += f.kx * dt;
        f.y += f.ky * dt;
        f.kx *= Math.exp(-6 * dt);
        f.ky *= Math.exp(-6 * dt);
        continue;
      }
      f.t += dt;
      const K = KINDS[f.kind];
      const tx = f.ring ? f.ring.x : this.x, ty = f.ring ? f.ring.y : this.y;
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
      let sp = K.speed * easy * (f.size > 1 ? GIANT.speed : 1);
      let ux = dx / d, uy = dy / d;
      if (f.ring && d < 10 && f.kind !== "king") f.ring = undefined;
      // left behind: it comes in again nearer by
      if (d > FAR && !f.ring && !K.still && this.playing) {
        Object.assign(f, this.offScreen(f.kind));
        f.look = 0;
        continue;
      }
      if (!K.fly && !K.still && d > 14) {
        // straight at him while nothing is in the way, else round the trees and walls
        if ((f.look -= dt) <= 0) {
          // walking straight but getting nowhere: caught on something
          const caught = f.straight && Math.hypot(f.x - f.lx, f.y - f.ly) < 1.5 && f.phase === 0 && sp > 0;
          f.straight = !caught && this.map.clear(f.x, f.y, tx, ty);
          f.look = caught ? 1 : rand(0.2, 0.32);
          f.lx = f.x;
          f.ly = f.y;
          if (!f.straight && f.kind !== "king") f.ring = undefined;
        }
        if (!f.straight) ({ x: ux, y: uy } = this.place.flow.way(f.x, f.y));
      }
      // while it's in the ground, a puddle or thin air it can't bump him
      let there = true;
      switch (f.kind) {
        case "bat": {
          // a fluttering zigzag
          const s = Math.sin(f.t * 5) * 0.7;
          [ux, uy] = [ux - uy * s, uy + ux * s];
          break;
        }
        case "slime": {
          // squat, then hop
          f.act += dt;
          const k = f.act % 1.3;
          f.phase = k < 0.5 ? 0 : 1;
          sp = f.phase ? sp * 2.4 : 0;
          break;
        }
        case "zapper": {
          // keeps its distance and fires a slow spark
          if (d < 95) sp = d < 80 ? -sp * 0.6 : 0;
          f.act += dt;
          if (f.act > 3.6 && d < 220 && this.playing) {
            f.act = 0;
            f.phase = 0.9;
            this.shots.push({ x: f.x, y: f.y - 16, vx: (dx / d) * 62, vy: (dy / d) * 62, life: 4, kind: "spark" });
          }
          f.phase = Math.max(0, f.phase - dt);
          break;
        }
        case "imp": {
          // comes close, warns, then blows him across the snow
          f.act += dt;
          if (f.phase === 0 && d < 85 && f.act > 2.5) { f.phase = 1; f.act = 0; this.fx.play("alert", f.x, f.y - 34, { scale: 0.5 }); }
          else if (f.phase === 1 && f.act > 0.7) { f.phase = 2; f.act = 0; }
          else if (f.phase === 2) {
            sp = 0;
            if (d < 120 && this.playing) { this.push.x += (dx / d) * 260 * dt; this.push.y += (dy / d) * 260 * dt; }
            if (f.act > 1.3) { f.phase = 0; f.act = 0; }
          }
          if (f.phase === 1) sp = 0;
          break;
        }
        case "pumpkin": {
          // a rest, then a hop
          f.act += dt;
          const k = f.act % 1.45;
          f.phase = k < 0.52 ? 0 : 1;
          sp = k > 0.7 && k < 1.25 ? sp * 2.2 : 0;
          break;
        }
        case "skitter":
          // dash, stop, dash
          f.act += dt;
          f.phase = f.act % 1.7 < 1.1 ? 0 : 1;
          if (f.phase) sp = 0;
          break;
        case "goo":
          if (f.phase === 0) break;
          f.act += dt;
          sp = 0;
          there = false;
          if (f.phase === 1 && f.act > GOO.melt) { f.phase = 2; f.act = 0; }
          else if (f.phase === 2 && f.act > GOO.bare) { f.phase = 3; f.act = 0; }
          else if (f.phase === 3 && f.act > GOO.mend) { f.phase = 0; f.hp = f.full * 0.6; }
          break;
        case "mud":
          // up out of the ground, a slow walk, and down again to come up nearer when he gets away
          f.act += dt;
          if (f.phase === 0 && f.act > 0.6) { f.phase = 1; f.act = 0; }
          else if (f.phase === 1 && f.act > 6 && d > 130) { f.phase = 2; f.act = 0; }
          else if (f.phase === 2 && f.act > 0.6) {
            const at = this.nearby(110, 170);
            if (at) Object.assign(f, at);
            f.phase = 0;
            f.act = 0;
          }
          if (f.phase !== 1) { sp = 0; there = false; }
          break;
        case "spirit":
          // winks out and comes back nearer
          f.act += dt;
          if (f.phase === 0 && f.act > 4 && d > 110) { f.phase = 1; f.act = 0; }
          else if (f.phase === 1 && f.act > 0.6) {
            f.phase = 2;
            f.act = 0;
            const a = Math.atan2(-dy, -dx) + rand(-0.9, 0.9);
            Object.assign(f, this.inside({ x: this.x + Math.cos(a) * 84, y: this.y + Math.sin(a) * 70 }));
          } else if (f.phase === 2 && f.act > 0.6) { f.phase = 0; f.act = 0; }
          if (f.phase) { sp = 0; there = false; }
          break;
        case "nest":
          // a skitter crawls out every few seconds
          f.act += dt;
          if (f.phase === 0 && f.act > 3.2) { f.phase = 1; f.act = 0; }
          else if (f.phase === 1 && f.act > 17 / 15) {
            f.phase = 0;
            f.act = 0;
            if (this.playing && this.foes.length < 120) for (const side of [-1, 1]) hatched.push({ x: f.x + side * 12, y: f.y + 5 });
          }
          break;
        case "king":
          // waits, then a great hop to where the boy was standing (a ring shows the spot); the ground shakes as he lands
          f.act += dt;
          if (f.phase === 0 && f.act > KING.rest) {
            f.phase = 1;
            f.act = 0;
            const far = Math.min(1, (KING.speed * 0.48) / d);
            f.ring = { x: f.x + dx * far, y: f.y + dy * far };
          } else if (f.phase === 1 && f.act > KING.jump) {
            f.phase = 0;
            f.act = 0;
            this.hfx.play("shock", f.x, f.y + 4, { under: true });
            this.hfx.play("dust", f.x, f.y + 4, { under: true });
            this.shake = Math.max(this.shake, 5);
            this.c.sfx.thud(0.35);
            f.ring = undefined;
            if (Math.hypot(this.x - f.x, this.y - f.y) < KING.r) this.knock(f.x, f.y);
          }
          sp = f.phase && f.act > 0.27 && f.act < 0.75 && d > 3 ? KING.speed : 0;
          there = f.phase === 0;
          break;
        case "mantis":
          // stalks up to him, rears back, then swipes
          f.act += dt;
          if (f.phase === 0 && d < 52 && f.act > 1.4) { f.phase = 1; f.act = 0; f.flip = dx < 0; this.fx.play("alert", f.x, f.y - 60, { scale: 0.5 }); }
          else if (f.phase === 1) {
            if (f.act >= MANTIS.hit && f.act - dt < MANTIS.hit && Math.hypot(dx - (f.flip ? -14 : 14), dy * 1.3) < MANTIS.r) this.knock(f.x, f.y);
            if (f.act > MANTIS.swipe) { f.phase = 0; f.act = 0; }
          }
          if (f.phase) sp = 0;
          break;
      }
      if (!this.playing && this.lostT >= 0) sp *= 0.3;
      f.x += (ux * sp + f.kx) * dt;
      f.y += (uy * sp + f.ky) * dt;
      f.kx *= Math.exp(-6 * dt);
      f.ky *= Math.exp(-6 * dt);
      if (Math.abs(ux) > 0.15 && !(f.kind === "mantis" && f.phase)) f.flip = ux < 0;
      // a bump
      if (there && f.tumble <= 0 && Math.hypot(this.x - f.x, this.y - 6 - (f.y - (K.fly ? 6 : 0))) < radius(f) * (K.boss ? 0.75 : 1) + HERO.r) this.knock(f.x, f.y);
    }
    for (const at of hatched) this.add("skitter", at);
    // critters jostle instead of piling up on one spot
    const list = this.foes;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j], dx = b.x - a.x, dy = b.y - a.y, r = radius(a) + radius(b) - 2;
        // (flyers are above it all: a hovering one must not block the way of those below)
        if (Math.abs(dx) > r || Math.abs(dy) > r || KINDS[a.kind].fly !== KINDS[b.kind].fly) continue;
        const d = Math.hypot(dx, dy);
        if (d >= r || d < 0.01) continue;
        const k = ((r - d) / d) * 0.5;
        // a nest stays put
        if (!KINDS[a.kind].still) { a.x -= dx * k; a.y -= dy * k; }
        if (!KINDS[b.kind].still) { b.x += dx * k; b.y += dy * k; }
      }
    }
    // nobody on the ground ends up inside a tree, a rock or a wall
    for (const f of list) {
      if (KINDS[f.kind].fly) Object.assign(f, this.inside(f));
      else this.map.keepOut(f, Math.min(KINDS[f.kind].r, 7));
    }
    this.foes = this.foes.filter((f) => !f.dead);
  }

  /** Something got him, unless he can't be hurt just now. */
  private knock(x: number, y: number): void {
    if (this.playing && this.invuln <= 0 && !this.helped) this.bump(x, y);
  }

  private hurtFoe(f: Foe, dmg: number, fromX: number, fromY: number, knock = 60): void {
    if (f.dead || f.popAt >= 0) return;
    // the hit that melts the goo can't get the skull too
    if (f.kind === "goo" && f.phase === 1 && f.act < 0.4) return;
    f.hp -= dmg;
    f.flash = 0.12;
    const dx = f.x - fromX, dy = f.y - fromY, d = Math.hypot(dx, dy) || 1;
    const heavy = KINDS[f.kind].still ? 0 : f.size > 1 || KINDS[f.kind].boss ? 0.12 : f.kind === "crab" || f.kind === "biter" ? 0.4 : 1;
    f.kx += (dx / d) * knock * heavy;
    f.ky += (dy / d) * knock * heavy;
    if (f.hp > 0) return;
    if (f.kind === "goo" && f.phase === 0) { f.phase = 1; f.act = 0; f.hp = 1.5; }
    else this.pop(f, true);
  }

  private pop(f: Foe, drop: boolean): void {
    if (f.dead) return;
    f.dead = true;
    const K = KINDS[f.kind], lift = (K.mid + 3) * f.size, big = f.size > 1 || K.boss;
    if (!this.fx.play(K.pop, f.x, f.y - lift, { scale: K.boss ? 2 : 1 })) this.fx.play("smoke", f.x, f.y - lift, { scale: 0.6 });
    if (this.sounds.pop <= 0) { this.c.sfx.sample("htl_pop", 0.22); this.sounds.pop = 0.06; }
    if (big) {
      this.fx.play("flare", f.x, f.y - lift);
      this.hfx.play("boom", f.x, f.y);
    }
    if (!drop) return;
    // the big ones leave a ring of big motes and a heart
    if (big) {
      const n = K.boss ? 9 : 6;
      for (let i = 0; i < n; i++) this.drop(f.x + Math.cos((i / n) * 6.28) * 18, f.y + Math.sin((i / n) * 6.28) * 12, true);
      this.drop(f.x, f.y, false, true);
      return;
    }
    const luck = this.run.ups.clover;
    const n = K.motes + (Math.random() < 0.12 * luck ? 1 : 0);
    if (n >= 3) this.drop(f.x, f.y, true);
    else for (let i = 0; i < n; i++) this.drop(f.x + rand(-4, 4), f.y + rand(-3, 3), false);
    if (this.hearts < this.heartsMax && Math.random() < (1 + 0.6 * luck) / 55) this.drop(f.x + 4, f.y, false, true);
  }

  /** A mote or a heart, where he can get to it. */
  private drop(x: number, y: number, big: boolean, heart = false): void {
    this.motes.push({ ...this.map.freeSpot(x, y), big, t: heart ? -1 : 0, pulled: false });
  }

  private bump(fx: number, fy: number): void {
    if (this.run.ups.guard && this.guardT <= 0) {
      // the Guard Shield takes it
      this.guardT = 20 - 2.5 * this.run.ups.guard;
      this.invuln = 0.8;
      this.fx.play("shield", this.x, this.y - 14, { scale: 0.75 });
      this.c.sfx.chime(9, { gain: 0.18, length: 0.5 });
      for (const f of this.foes) {
        const ex = f.x - this.x, ey = f.y - this.y, e = Math.hypot(ex, ey) || 1;
        if (e < 50) { f.kx += (ex / e) * 160; f.ky += (ey / e) * 160; }
      }
      return;
    }
    this.hearts--;
    this.lostHearts++;
    this.invuln = HERO.invuln;
    this.hurtT = 0;
    if (!this.c.sfx.sample("htl_bump", 0.5)) this.c.sfx.thud(0.3);
    const dx = this.x - fx, dy = this.y - fy, d = Math.hypot(dx, dy) || 1;
    this.push.x += (dx / d) * 90;
    this.push.y += (dy / d) * 90;
    // the critters close by are pushed back, so he has room to get away
    for (const f of this.foes) {
      const ex = f.x - this.x, ey = f.y - this.y, e = Math.hypot(ex, ey) || 1;
      if (e < 46) { f.kx += (ex / e) * 140; f.ky += (ey / e) * 140; }
    }
    if (this.hearts <= 0) {
      this.hearts = 0;
      if (this.endless) this.endRun();
      else { this.lostT = 0; this.c.sfx.oops(); }
    }
  }

  // --- his light ---------------------------------------------------------------------------------------------------

  /** Boosts every light gets: how hard, how far, how soon. */
  private get power(): number {
    return 1 + 0.3 * this.run.ups.bright;
  }
  private get area(): number {
    return 1 + 0.1 * this.run.ups.wide;
  }
  private get quickK(): number {
    return 0.9 ** this.run.ups.quick;
  }
  private isGold(w: Weapon): boolean {
    return this.run.gold.includes(w);
  }

  /** Tristan's Cutter swings close in front; Henry's lantern ring is round him, so it reaches farther. */
  private get reach(): number {
    return (this.c.player === "henry" ? 64 : 46) * this.area;
  }

  private nearest(within: number, skip?: Set<Foe>): Foe | null {
    let best: Foe | null = null, bd = within;
    for (const f of this.foes) {
      if (f.popAt >= 0 || f.dead || skip?.has(f)) continue;
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private nearestFoes(n: number, within: number): Foe[] {
    return this.foes
      .filter((f) => f.popAt < 0 && Math.hypot(f.x - this.x, f.y - this.y) < within)
      .sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))
      .slice(0, n);
  }

  /** Where a critter's middle is (flyers hover). */
  private mid(f: Foe): number {
    return f.y - KINDS[f.kind].mid * f.size;
  }

  private shine(dt: number): void {
    const u = this.run.ups, henry = this.c.player === "henry";
    this.ownLight(dt, henry);
    if (u.orbit) this.orbitHits();
    if (u.darts) this.darts(dt);
    if (u.zap) this.zap(dt);
    if (u.song) this.song(dt);
    if (u.frost) this.frost(dt);
    if (u.embers) this.dropEmbers();
    if (u.star) this.bounceStars(dt);
    if (u.fireworks) this.fireworks(dt);
    if (u.guard && this.guardT > 0 && (this.guardT -= dt) <= 0) this.fx.play("charge", this.x, this.y - 14, { scale: 0.75 });
    if (this.isGold("song") && (this.songHealT += dt) > 25 && this.hearts < this.heartsMax) {
      this.songHealT = 0;
      this.hearts++;
      this.cured();
      this.c.sfx.sample("htl_heart", 0.4);
    }
  }

  /** A heart back: stars circle him. */
  private cured(): void {
    this.fx.play("heart", this.x, this.y - 14, { scale: 0.5 });
    this.hfx.play("cureBack", 0, 2, { on: this, under: true });
    this.hfx.play("cureFront", 0, 2, { on: this });
  }

  /** The boy's own light, on its own beat: the Cutter's sweep or the lantern's ring. */
  private ownLight(dt: number, henry: boolean): void {
    this.beam.cd -= dt;
    if (this.beam.cd <= 0) {
      this.beam = { cd: (henry ? 1.15 : 1.0) * this.quickK, t: 0, hit: new Set(), swung: false };
      if (henry) this.c.sfx.sample("htl_shine", 0.18);
      else {
        // the Cutter swings at the nearest critter in reach, else the way he's going
        const near = this.nearest(this.reach * 1.6);
        this.swing = near ? Math.atan2(near.y - (this.y - 10), near.x - this.x) : Math.atan2(this.aim.y, this.aim.x);
        this.c.sfx.sample("htl_swing", 0.2);
      }
    }
    if (this.beam.t < 0) return;
    this.beam.t += dt;
    const R = this.reach, bx = this.x, by = this.y - 10;
    if (henry) {
      // the lantern's ring spreads out, touching each critter as it passes and pushing it back
      const r = R * Math.min(1, this.beam.t / 0.3);
      for (const f of this.foes) {
        if (this.beam.hit.has(f)) continue;
        if (Math.hypot(f.x - bx, f.y - by) - radius(f) <= r) {
          this.beam.hit.add(f);
          this.hurtFoe(f, this.power, bx, by, 95);
          this.fx.play("hitBlue", f.x, this.mid(f), { scale: 0.6, angle: Math.atan2(this.mid(f) - by, f.x - bx) });
        }
      }
    } else if (this.beam.t >= 0.05 && !this.beam.swung) {
      // the Cutter sweeps an arc in front of him, and catches anything right on top of him
      const a = this.swing;
      this.beam.swung = true;
      for (const f of this.foes) {
        const dx = f.x - bx, dy = f.y - by, d = Math.hypot(dx, dy);
        let da = Math.abs(Math.atan2(dy, dx) - a);
        if (da > Math.PI) da = Math.PI * 2 - da;
        if (d - radius(f) <= R && (da < 1.35 || d < 14)) {
          this.hurtFoe(f, this.power, bx, by, 80);
          this.fx.play("hit", f.x, f.y - 8, { flip: dx < 0, scale: 0.5 });
        }
      }
    }
    if (this.beam.t > (henry ? 0.34 : 0.3)) this.beam.t = -1;
  }

  /** Circling Sparks: where each one is now. */
  private orbitSpots(): { x: number; y: number; a: number }[] {
    const L = this.run.ups.orbit;
    if (!L) return [];
    const gold = this.isGold("orbit"), n = (gold ? 8 : L) + this.run.ups.more;
    const R = (gold ? 40 : 28 + 2 * n) * this.area, spin = gold ? 3.2 : 2.6;
    return Array.from({ length: n }, (_, i) => {
      const a = this.time * spin + (i / n) * Math.PI * 2;
      return { x: this.x + Math.cos(a) * R, y: this.y - 10 + Math.sin(a) * R * 0.8, a };
    });
  }

  private orbitHits(): void {
    const gold = this.isGold("orbit"), reach = gold ? 9 : 6, dmg = this.power * (gold ? 2 : 1);
    for (const o of this.orbitSpots()) {
      for (const f of this.foes) {
        if (f.cd.orb > 0 || f.popAt >= 0 || Math.hypot(f.x - o.x, this.mid(f) - o.y) >= radius(f) + reach) continue;
        f.cd.orb = gold ? 0.25 : 0.45;
        this.hurtFoe(f, dmg, o.x, o.y, 40);
        this.fx.play("popGold", f.x, this.mid(f), { scale: 0.75 });
      }
      for (const s of this.shots) if (s.kind === "spark" && Math.hypot(s.x - o.x, s.y - o.y) < reach + 2) s.life = 0;
    }
  }

  private darts(dt: number): void {
    if ((this.dartCd -= dt) > 0) return;
    const L = this.run.ups.darts, gold = this.isGold("darts");
    this.dartCd = 1.6 * 0.92 ** L * this.quickK * (gold ? 0.5 : 1);
    const near = this.nearestFoes(L + this.run.ups.more, 200);
    for (const f of near) {
      const tx = f.x, ty = this.mid(f), sx = this.x, sy = this.y - 14, d = Math.hypot(tx - sx, ty - sy) || 1;
      this.shots.push({ x: sx, y: sy, vx: ((tx - sx) / d) * 230, vy: ((ty - sy) / d) * 230, life: 1.1, kind: "dart", pierce: gold ? 3 : 0, hit: new Set() });
    }
  }

  /** Chain Zap: from him to the nearest critter, then on to the next one close by, and the next. */
  private zap(dt: number): void {
    if ((this.zapCd -= dt) > 0) return;
    const L = this.run.ups.zap, gold = this.isGold("zap"), first = this.nearest(150);
    if (!first) { this.zapCd = 0.3; return; }
    this.zapCd = 2.8 * 0.92 ** L * this.quickK * (gold ? 0.7 : 1);
    const jumps = (gold ? 12 : 1 + L) + this.run.ups.more * (gold ? 2 : 1), dmg = (1.5 + 0.3 * L) * this.power * (gold ? 2 : 1);
    const pts = [{ x: this.x, y: this.y - 16 }], hit = new Set<Foe>();
    let f: Foe | null = first;
    while (f && hit.size < jumps) {
      hit.add(f);
      const at = { x: f.x, y: this.mid(f) }, from = pts[pts.length - 1];
      // a jagged line, bent once or twice on the way
      const steps = Math.max(2, Math.round(Math.hypot(at.x - from.x, at.y - from.y) / 16));
      for (let i = 1; i < steps; i++) pts.push({ x: from.x + ((at.x - from.x) * i) / steps + rand(-5, 5), y: from.y + ((at.y - from.y) * i) / steps + rand(-5, 5) });
      pts.push(at);
      this.fx.play("zap", at.x, at.y, { scale: 0.75 });
      if (gold && hit.size <= 6) this.hfx.play("bolt", f.x, f.y, { delay: hit.size * 0.03 });
      this.hurtFoe(f, dmg, from.x, from.y, 30);
      let next: Foe | null = null, bd = 75 * this.area;
      for (const g of this.foes) {
        if (g.popAt >= 0 || g.dead || hit.has(g)) continue;
        const d = Math.hypot(g.x - f.x, g.y - f.y);
        if (d < bd) { bd = d; next = g; }
      }
      f = next;
    }
    this.bolts.push({ pts, t: 0 });
    this.c.sfx.crackle(0.14);
  }

  /** Crystal Song: notes spin out all round him. */
  private song(dt: number): void {
    if ((this.songCd -= dt) > 0) return;
    const L = this.run.ups.song, gold = this.isGold("song");
    this.songCd = 3.2 * this.quickK;
    const n = (2 + L + this.run.ups.more) * (gold ? 2 : 1), a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const o = { x: this.x, y: this.y - 12, a: a0 + (i / n) * Math.PI * 2, r: 6 };
      this.shots.push({ x: o.x, y: o.y, vx: 0, vy: 0, life: 1.9, kind: "note", o });
    }
    this.fx.play("notes", this.x, this.y - 26, { scale: 0.75 });
    this.c.sfx.chime(pick([0, 2, 4, 7]), { gain: 0.12, length: 0.6 });
  }

  /** Frost Ring: everything close is frozen in a block of ice for a moment. */
  private frost(dt: number): void {
    if ((this.frostCd -= dt) > 0) return;
    const L = this.run.ups.frost, gold = this.isGold("frost");
    const R = (48 + 6 * L) * this.area * (gold ? 1.4 : 1);
    const near = this.foes.filter((f) => f.popAt < 0 && Math.hypot(f.x - this.x, f.y - this.y) < R);
    if (!near.length) { this.frostCd = 0.4; return; }
    this.frostCd = (5 - 0.3 * L) * this.quickK * (gold ? 0.5 : 1);
    this.pulses.push({ x: this.x, y: this.y - 8, r: R, t: 0 });
    if (gold) this.hfx.play("blizzard", this.x, this.y - 8, { alpha: 0.7 });
    const hold = 1 + 0.25 * L + (gold ? 1 : 0);
    near.forEach((f, i) => {
      f.frozen = Math.max(f.frozen, hold);
      f.hold = "ice";
      this.hurtFoe(f, 0.5 * this.power, this.x, this.y, 0);
      if (i < 10) this.hfx.play("ice", f.x, this.mid(f), { scale: 0.5, delay: i * 0.02 });
    });
    this.c.sfx.chime(11, { gain: 0.16, length: 0.7 });
  }

  /** Warm Embers: a little flame wherever he has just been. */
  private dropEmbers(): void {
    if (Math.hypot(this.x - this.emberAt.x, this.y - this.emberAt.y) < 12) return;
    this.emberAt = { x: this.x, y: this.y };
    const L = this.run.ups.embers, gold = this.isGold("embers");
    this.embers.push({ x: this.x + rand(-2, 2), y: this.y + rand(-1, 2), t: 0, life: (1.6 + 0.4 * L) * (gold ? 2 : 1), r: (6 + L) * this.area * (gold ? 1.6 : 1) });
    if (this.embers.length > 90) this.embers.shift();
  }

  /** Bouncing Star: keeps the right number of stars in the air, sending a new one when one fades. */
  private bounceStars(dt: number): void {
    const L = this.run.ups.star, want = Math.ceil(L / 2) + this.run.ups.more + (this.isGold("star") ? 3 : 0);
    if ((this.starCd -= dt) > 0 || this.shots.filter((s) => s.kind === "star").length >= want) return;
    this.starCd = 0.9 * this.quickK;
    const a = Math.random() * Math.PI * 2, sp = 140 + 12 * L;
    this.shots.push({ x: this.x, y: this.y - 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 3 + 0.4 * L, kind: "star" });
  }

  /** Fireworks: aimed at the thickest crowd near him. */
  private fireworks(dt: number): void {
    if ((this.fwCd -= dt) > 0) return;
    const near = this.foes.filter((f) => f.popAt < 0 && Math.hypot(f.x - this.x, f.y - this.y) < 170);
    if (!near.length) { this.fwCd = 0.4; return; }
    const L = this.run.ups.fireworks;
    this.fwCd = 3.4 * 0.93 ** L * this.quickK;
    const tries = near.length > 24 ? Array.from({ length: 24 }, () => pick(near)) : near;
    let best = tries[0], most = -1;
    for (const f of tries) {
      let n = 0;
      for (const g of near) if (Math.abs(g.x - f.x) < 30 && Math.abs(g.y - f.y) < 30) n++;
      if (n > most) { most = n; best = f; }
    }
    const count = 1 + Math.floor(L / 3) + this.run.ups.more;
    for (let k = 0; k < count; k++) {
      const x1 = best.x + (k ? rand(-28, 28) : 0), y1 = best.y - 6 + (k ? rand(-20, 20) : 0);
      this.rockets.push({ x0: this.x, y0: this.y - 16, x1, y1, t: -k * 0.12, dur: 0.5, small: false });
    }
    this.c.sfx.whoosh({ gain: 0.1, length: 0.4, from: 600, to: 1600 });
  }

  private burst(x: number, y: number, small: boolean): void {
    const L = this.run.ups.fireworks, R = (22 + 3 * L) * this.area * (small ? 0.6 : 1), dmg = (3 + L) * this.power * (small ? 0.6 : 1);
    this.fx.play("magic", x, y, { scale: Math.max(0.5, Math.round((R / 24) * 4) / 4) });
    if (!small) this.hfx.play("boom2", x, y, { scale: 0.5 });
    this.fx.play("sparkleRed", x, y, { scale: small ? 0.75 : 1.25 });
    for (const f of this.foes) if (Math.hypot(f.x - x, this.mid(f) - y) < R + radius(f)) this.hurtFoe(f, dmg, x, y, 90);
    if (this.sounds.pop <= 0) { this.c.sfx.pop(0.25); this.sounds.pop = 0.06; }
    if (!small && this.isGold("fireworks"))
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        this.rockets.push({ x0: x, y0: y, x1: x + Math.cos(a) * 40, y1: y + Math.sin(a) * 30, t: 0, dur: 0.3, small: true });
      }
  }

  /** B: the Beacon flash, popping everything near and pushing the rest back. */
  private flare(): void {
    if (this.flareCd > 0) return;
    const lv = this.run.ups.burst;
    this.flareCd = FLARE.cool - 1.6 * lv;
    this.flareR = (FLARE.r + 16 * lv) * this.area;
    this.flareT = 0;
    this.c.sfx.sample("htl_shine", 0.5);
    this.c.sfx.whoosh({ gain: 0.2 });
    this.fx.play("flare", this.x, this.y - 12, { scale: Math.max(1, Math.round((this.flareR / 50) * 2) / 2) });
    for (const f of this.foes) {
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      if (d < this.flareR) this.hurtFoe(f, 8 + 2 * lv, this.x, this.y, 200);
      else if (d < this.flareR * 1.6) { f.kx += ((f.x - this.x) / d) * 160; f.ky += ((f.y - this.y) / d) * 160; }
    }
    for (const s of this.shots) if (s.kind === "spark" && Math.hypot(s.x - this.x, s.y - this.y) < this.flareR) s.life = 0;
  }

  private updateShots(dt: number): void {
    const u = this.run.ups, P = this.power;
    const v = { x0: this.cam.x + 6, y0: this.cam.y + 10, x1: this.cam.x + VIEW.w - 6, y1: this.cam.y + VIEW.h - 6 };
    for (const s of this.shots) {
      s.life -= dt;
      if (s.kind === "note" && s.o) {
        s.o.r += 72 * dt;
        s.o.a += 1.5 * dt;
        s.x = s.o.x + Math.cos(s.o.a) * s.o.r;
        s.y = s.o.y + Math.sin(s.o.a) * s.o.r * 0.8;
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      if (s.kind === "star") {
        // bounces off the edges of the screen
        if ((s.x < v.x0 && s.vx < 0) || (s.x > v.x1 && s.vx > 0)) s.vx = -s.vx;
        if ((s.y < v.y0 && s.vy < 0) || (s.y > v.y1 && s.vy > 0)) s.vy = -s.vy;
      }
      if (s.life <= 0) continue;
      if (s.kind === "spark") {
        // trees, rocks and walls are cover
        if (this.map.hits(s.x, s.y + 12)) { s.life = 0; this.fx.play("hitBlue", s.x, s.y, { scale: 0.5 }); continue; }
        if (this.playing && this.invuln <= 0 && !this.helped && Math.hypot(s.x - this.x, s.y - (this.y - 12)) < 7) {
          s.life = 0;
          this.bump(s.x - s.vx, s.y - s.vy);
        }
        continue;
      }
      for (const f of this.foes) {
        if (f.dead || f.popAt >= 0) continue;
        const reach = radius(f) + (s.kind === "dart" ? 3 : 6);
        if (Math.abs(f.x - s.x) > reach || Math.abs(this.mid(f) - s.y) > reach || Math.hypot(f.x - s.x, this.mid(f) - s.y) >= reach) continue;
        if (s.kind === "dart") {
          if (s.hit?.has(f)) continue;
          this.hurtFoe(f, (1 + 0.2 * u.darts) * P, s.x - s.vx, s.y - s.vy, 50);
          // The sheet's splash is drawn for a hit travelling right; turn it to the dart's own flight.
          this.fx.play("hitBlue", s.x, s.y, { scale: 0.75, angle: Math.atan2(s.vy, s.vx) });
          if ((s.pierce ?? 0) > 0) { s.pierce!--; s.hit?.add(f); }
          else { s.life = 0; break; }
        } else if (s.kind === "note") {
          if (f.cd.note > 0) continue;
          f.cd.note = 0.5;
          this.hurtFoe(f, (1 + 0.2 * u.song) * P, s.o?.x ?? s.x, s.o?.y ?? s.y, 40);
          this.fx.play("popPink", f.x, this.mid(f), { scale: 0.6 });
        } else if (s.kind === "star") {
          if (f.cd.star > 0) continue;
          f.cd.star = 0.35;
          this.hurtFoe(f, (1.2 + 0.2 * u.star) * P, s.x - s.vx * 0.05, s.y - s.vy * 0.05, 60);
          this.fx.play("hitBlue", f.x, this.mid(f), { scale: 0.75, angle: Math.atan2(this.mid(f) - s.y, f.x - s.x) });
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /** Flames, zaps, frost rings and fireworks in flight. */
  private updateLights(dt: number): void {
    const gold = this.isGold("embers"), dmg = 0.6 * this.power * (gold ? 2 : 1);
    for (const e of this.embers) {
      e.t += dt;
      for (const f of this.foes) {
        if (f.cd.ember > 0 || f.popAt >= 0 || Math.abs(f.x - e.x) > e.r + 8 || Math.hypot(f.x - e.x, f.y - e.y) > e.r + radius(f) * 0.6) continue;
        f.cd.ember = 0.4;
        this.hurtFoe(f, dmg, e.x, e.y, 15);
      }
    }
    this.embers = this.embers.filter((e) => e.t < e.life);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter((b) => b.t < 0.28);
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < 0.45);
    for (const r of this.rockets) if ((r.t += dt) >= r.dur) this.burst(r.x1, r.y1, r.small);
    this.rockets = this.rockets.filter((r) => r.t < r.dur);
  }

  private updateMotes(dt: number): void {
    const reach = MOTE.reach + 14 * this.run.ups.magnet;
    for (const m of this.motes) {
      const heart = m.t < 0;
      if (!heart) m.t += dt;
      const dx = this.x - m.x, dy = this.y - 10 - m.y, d = Math.hypot(dx, dy) || 1;
      if (!m.pulled && (d < (heart ? reach * 0.6 : reach) || this.wonT >= 0)) m.pulled = true;
      if (m.pulled && this.lostT < 0) {
        const sp = MOTE.pull * (this.wonT >= 0 ? 1.6 : 1);
        m.x += (dx / d) * Math.min(d, sp * dt);
        m.y += (dy / d) * Math.min(d, sp * dt);
      }
      if (d < 7 && this.lostT < 0 && this.state === "playing") {
        m.t = heart ? -2 : 99;
        if (heart) {
          if (this.hearts < this.heartsMax) this.hearts++;
          else this.gain(3);
          this.cured();
          this.c.sfx.sample("htl_heart", 0.5);
        } else this.gain(m.big ? 4 : 1);
      }
    }
    this.motes = this.motes.filter((m) => m.t !== 99 && m.t !== -2 && m.t < MOTE.life);
  }

  private gain(n: number): void {
    if (this.sounds.mote <= 0) {
      this.c.sfx.sample(n > 1 ? "htl_mote2" : "htl_mote", 0.18);
      this.sounds.mote = 0.05;
    }
    this.run.xp += n;
    while (this.run.xp >= need(this.run.lvl)) {
      this.run.xp -= need(this.run.lvl);
      this.run.lvl++;
      this.run.pending++;
    }
  }

  // --- picking a power ---------------------------------------------------------------------------------------------

  private offer(): void {
    this.choice = { options: cardsFor(this.run), at: 1, t: 0 };
    if (this.choice.options.length < 3) this.choice.at = 0;
    this.c.sfx.sample("htl_levelup", 0.45);
  }

  private choose(dt: number, input: Input): void {
    const ch = this.choice!;
    ch.t += dt;
    this.fx.update(dt * 0.25);
    this.hfx.update(dt * 0.25);
    if (ch.t < 0.35) return;
    const n = ch.options.length;
    if (input.pressed("left")) { ch.at = (ch.at + n - 1) % n; this.c.sfx.pop(0.12); }
    if (input.pressed("right")) { ch.at = (ch.at + 1) % n; this.c.sfx.pop(0.12); }
    if (!input.pressed("a")) return;
    const card = ch.options[ch.at];
    takeCard(this.run, card);
    if (card.id === "cake") this.hearts = Math.min(this.heartsMax, this.hearts + 2);
    if (card.id === "heart") { this.heartsMax++; this.hearts = Math.min(this.heartsMax, this.hearts + 1); }
    if (card.id === "burst") this.flareCd = Math.min(this.flareCd, 1);
    if (card.id === "guard") this.guardT = 0;
    this.run.pending--;
    this.choice = null;
    this.invuln = Math.max(this.invuln, 0.8);
    if (!this.c.sfx.sample("htl_upgrade", 0.45)) this.c.sfx.chime(8, { gain: 0.2 });
    this.fx.play(card.gold ? "flare" : "sparkle", this.x, this.y - 14, { scale: card.gold ? 1 : 1 });
    this.hfx.play("power", 0, 0, { on: this });
    if (card.gold) this.bannerSay(EVOS[card.id as Weapon].name + "!");
  }

  // --- the family's help -------------------------------------------------------------------------------------------

  /** A picture comes to lie on the grass near him now and then; running over it calls that helper. */
  private helpers(dt: number): void {
    const item = this.helpItem;
    if (item) {
      item.t += dt;
      if (Math.hypot(item.x - this.x, item.y - 8 - (this.y - 8)) < 13) {
        this.helpItem = null;
        this.cutIn = { who: item.who, t: 0, done: false };
        this.c.sfx.sample(shoutOf(item.who), 1);
        this.invuln = Math.max(this.invuln, 2.2);
        this.c.sfx.sample("htl_levelup", 0.5);
      } else if (item.t > HELP.life) this.helpItem = null;
      return;
    }
    if (this.cutIn || (this.helpT -= dt) > 0 || (!this.endless && this.t > this.len - 12)) return;
    this.helpT = HELP.every;
    const who = pick(HELPER_LIST.filter((h) => h !== this.lastHelper));
    this.lastHelper = who;
    // somewhere he can see, not too close
    let x = 0, y = 0;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = rand(70, 140);
      ({ x, y } = this.map.freeSpot(this.x + Math.cos(a) * d, this.y + Math.sin(a) * d * 0.7));
      if (x > this.cam.x + 30 && x < this.cam.x + VIEW.w - 30 && y > this.cam.y + 40 && y < this.cam.y + VIEW.h - 30) break;
    }
    this.helpItem = { who, x, y, t: 0 };
    this.fx.play("sparkle", x, y - 10);
    this.c.sfx.chime(7, { gain: 0.2, length: 0.8 });
  }

  /** Snacks turn up here and there in the clearing: something to run for. */
  private treats(dt: number): void {
    if ((this.snackT -= dt) <= 0) {
      this.snackT = SNACK.every;
      const spot = this.map.open[Math.floor(Math.random() * this.map.open.length)], x = (spot % this.map.w) * TILE + 8, y = Math.floor(spot / this.map.w) * TILE + 10;
      if (this.snacks.length < SNACK.most && !this.map.stairs.has(spot)) this.snacks.push({ x, y, t: 0, img: Math.floor(Math.random() * SNACKS.length) });
    }
    for (const s of this.snacks) {
      s.t += dt;
      if (Math.hypot(s.x - this.x, s.y - this.y) > 15) continue;
      s.t = -1;
      if (this.hearts < this.heartsMax) this.hearts++;
      else this.gain(5);
      this.cured();
      this.c.sfx.sample("htl_heart", 0.5);
    }
    this.snacks = this.snacks.filter((s) => s.t >= 0);
  }

  /** A beacon stone lights when he comes near: for a while no critter can stay in its light. Then it rests. */
  private updateBeacons(dt: number): void {
    for (const b of this.beacons) {
      b.rest = Math.max(0, b.rest - dt);
      if (this.playing && !b.lit && !b.rest && Math.hypot(b.x - this.x, b.y - this.y) < BEACON.near) {
        b.lit = BEACON.life;
        this.hfx.play("swirl", b.x, b.y);
        this.hfx.play("fireburst", b.x, b.y - 34);
        this.waves.push({ x: b.x, y: b.y - 4, r: BEACON.r, t: 0, life: 0.6, col: "#ffd36a", w: 5 });
        this.c.sfx.sample("htl_shine", 0.5);
        this.c.sfx.chime(7, { gain: 0.2, length: 1 });
        this.flashScreen("#ffe2a0", 0.25);
      }
      if (!b.lit) continue;
      if ((b.lit = Math.max(0, b.lit - dt)) === 0) b.rest = BEACON.rest;
      const hit = (b.tick -= dt) <= 0;
      if (hit) b.tick = 0.5;
      for (const f of this.foes) {
        const dx = f.x - b.x, dy = f.y - b.y, d = Math.hypot(dx, dy / 0.8) || 1;
        if (d > BEACON.r || f.popAt >= 0) continue;
        const k = KINDS[f.kind].still ? 0 : KINDS[f.kind].boss || f.size > 1 ? 200 : 520;
        f.kx += (dx / d) * k * dt;
        f.ky += (dy / d) * k * dt;
        if (hit) this.hurtFoe(f, this.power, b.x, b.y, 0);
      }
      for (const s of this.shots) if (s.kind === "spark" && Math.hypot(s.x - b.x, s.y - b.y) < BEACON.r) s.life = 0;
    }
  }

  /** The critters he can see (the helpers' reach). */
  private onScreen(): Foe[] {
    const c = this.cam;
    return this.foes.filter((f) => f.popAt < 0 && !f.dead && f.x > c.x - 20 && f.x < c.x + VIEW.w + 20 && f.y > c.y - 20 && f.y < c.y + VIEW.h + 40);
  }

  /** While the family helps, nothing can hurt him: not the critters they fling about, nor a zapper's spark. */
  private get helped(): boolean {
    return !!this.cutIn || this.helpSafe > 0 || !!this.wind || this.stones.length > 0 || this.trucks.length > 0;
  }

  private help(who: Helper): void {
    const P = this.power, seen = this.onScreen(), c = this.cam;
    this.helpSafe = 3;
    this.flashScreen(HELPERS[who].colour, 0.55);
    switch (who) {
      case "mom": {
        // a blizzard roars across the clearing; every critter freezes solid in a burst of ice
        this.blizzard = 0;
        this.shake = Math.max(this.shake, 5);
        for (let i = 0; i < 2; i++) this.pulses.push({ x: this.x, y: this.y - 8, r: 420, t: -i * 0.2 });
        seen.forEach((f, i) => {
          const d = 0.25 + Math.hypot(f.x - this.x, f.y - this.y) / 500;
          f.frozen = Math.max(f.frozen, 4.5);
          f.hold = "ice";
          this.hurtFoe(f, 1 * P, this.x, this.y, 0);
          this.spray(f.x, f.y, 7, { col: ["#ffffff", "#bfe8ff", "#7cc4ff"], speed: [40, 110], up: [30, 90], g: 260, life: [0.5, 0.9], size: [2, 4], kind: "shard", delay: d, add: true });
          if (i < 24) this.fx.play("sparkle", f.x, this.mid(f), { delay: d, scale: 1.25 });
        });
        this.c.sfx.whoosh({ gain: 0.35, length: 2, from: 1400, to: 250 });
        this.c.sfx.chime(9, { gain: 0.2, length: 1.4, delay: 0.3 });
        this.c.sfx.chime(12, { gain: 0.16, length: 1.4, delay: 0.45 });
        break;
      }
      case "ryan": {
        // a shower of stones comes down out of the sky, one on every critter, and a big one on the thickest crowd
        seen.forEach((f, i) => this.stones.push({ x: f.x + rand(-4, 4), y: f.y + rand(-3, 3), t: -i * 0.04 - rand(0, 0.15), big: false, rot: rand(0, 6) }));
        for (let i = 0; i < 14; i++) this.stones.push({ x: c.x + rand(20, VIEW.w - 20), y: c.y + rand(50, VIEW.h - 20), t: -rand(0, 1.1), big: false, rot: rand(0, 6) });
        const crowd = seen.length ? seen.reduce((b, f) => (seen.filter((g) => Math.hypot(g.x - f.x, g.y - f.y) < 50).length > seen.filter((g) => Math.hypot(g.x - b.x, g.y - b.y) < 50).length ? f : b)) : null;
        const at = crowd ?? { x: this.x + 80, y: this.y };
        this.stones.push({ x: at.x, y: at.y, t: -1.25, big: true, rot: 0 });
        this.c.sfx.whoosh({ gain: 0.25, length: 1.2, from: 900, to: 200 });
        break;
      }
      case "dad":
        // a great wall of warm air rolls across the whole screen and tumbles the critters away
        this.wind = { t: 0, dir: seen.filter((f) => f.x > this.x).length >= seen.length / 2 ? 1 : -1, hit: new Set() };
        this.shake = Math.max(this.shake, 4);
        for (let i = 0; i < 5; i++) this.hfx.play("wind", c.x + VIEW.w * (this.wind.dir > 0 ? 0.1 + i * 0.2 : 0.9 - i * 0.2), c.y + VIEW.h * (i % 2 ? 0.3 : 0.7), { delay: i * 0.2 });
        this.c.sfx.whoosh({ gain: 0.45, length: 1.6, from: 150, to: 700 });
        break;
      case "kayla":
        // strands of glowing yarn lash out from her side and wind round every critter
        seen.forEach((f, i) => {
          this.strands.push({ f, x0: c.x - 10, y0: c.y + VIEW.h * rand(0.45, 0.95), t: -i * 0.03, col: i % 2 ? "#ffcf4a" : "#c77bff", seed: rand(0, 6) });
        });
        this.c.sfx.whoosh({ gain: 0.2, length: 0.7, from: 600, to: 1800 });
        this.c.sfx.chime(2, { gain: 0.22, length: 0.9, delay: 0.3 });
        break;
      case "gmom":
        // her song: golden rings roll out, notes fill the air, every heart comes back and the critters pop
        this.songT = 0;
        this.hearts = this.heartsMax;
        for (let i = 0; i < 4; i++) this.waves.push({ x: this.x, y: this.y - 10, r: 360, t: -i * 0.22, life: 1, col: "#ffd36a", w: 6 });
        this.fx.play("heart", this.x, this.y - 14, { scale: 1.5 });
        for (let i = 0; i < 10; i++) this.spray(this.x + rand(-14, 14), this.y, 1, { img: this.c.art.icons.heart, speed: [5, 20], up: [40, 70], g: -10, life: [1.2, 1.8], size: [0.35, 0.5], kind: "img", delay: i * 0.08 });
        seen.forEach((f, i) => {
          const d = 0.15 + Math.hypot(f.x - this.x, f.y - this.y) / 350;
          this.later(d, () => {
            this.hurtFoe(f, 4 * P, this.x, this.y, 120);
            this.spray(f.x, this.mid(f), 6, { col: ["#ffe9a0", "#ffd36a", "#ffffff"], speed: [30, 80], up: [10, 50], g: 120, life: [0.4, 0.7], size: [1, 3], add: true });
          });
          if (i < 12) this.fx.play("notes", f.x, this.mid(f) - 12, { scale: 0.75, delay: d });
        });
        this.c.sfx.sample("htl_heart", 0.6);
        [0, 4, 7, 12].forEach((n, i) => this.c.sfx.chime(n, { gain: 0.22, length: 1.8, delay: i * 0.18 }));
        break;
      case "logan": {
        // his big trucks come zooming through, honking, bowling critters over
        const rows = [this.y + 6, this.y - 80, this.y + 90];
        rows.forEach((y, i) => {
          const dir: 1 | -1 = i % 2 ? -1 : 1;
          this.trucks.push({ x: dir > 0 ? c.x - 90 : c.x + VIEW.w + 90, y: clamp(y, c.y + 40, c.y + VIEW.h - 8), dir, t: -i * 0.4 });
        });
        [0, 0.18].forEach((d) => this.c.sfx.chime(7, { gain: 0.25, length: 0.15, delay: d }));
        this.c.sfx.whoosh({ gain: 0.3, length: 1.2, from: 250, to: 600 });
        break;
      }
    }
  }

  /** A burst of little bits: ice, stones, sparks, dust, notes or hearts. They fly in art px, with height (z) above the ground. */
  private spray(x: number, y: number, n: number, o: { col?: string[]; speed: [number, number]; up?: [number, number]; g?: number; life: [number, number]; size: [number, number]; kind?: Part["kind"]; add?: boolean; img?: Img; delay?: number; dir?: number }): void {
    for (let i = 0; i < n && this.parts.length < 700; i++) {
      const a = o.dir !== undefined ? o.dir + rand(-0.5, 0.5) : rand(0, Math.PI * 2), sp = rand(...o.speed);
      this.parts.push({
        x, y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: o.up ? rand(...o.up) : 0, g: o.g ?? 0,
        t: -(o.delay ?? 0), life: rand(...o.life), size: rand(...o.size), col: o.col ? pick(o.col) : "#fff",
        kind: o.kind ?? "dot", add: !!o.add, img: o.img, rot: rand(0, 6), vr: rand(-10, 10),
      });
    }
  }

  private later(delay: number, run: () => void): void {
    this.timers.push({ t: delay, run });
  }

  private flashScreen(col: string, a: number): void {
    this.flash = { col, t: 0, life: 0.45, a };
  }

  private updateHelp(dt: number): void {
    const P = this.power, c = this.cam;
    this.shake = Math.max(0, this.shake - dt * 18);
    if (this.flash.t >= 0 && (this.flash.t += dt) > this.flash.life) this.flash.t = -1;
    if (this.blizzard >= 0) {
      if ((this.blizzard += dt) > 2.4) this.blizzard = -1;
      // snow driving through
      for (let i = 0; i < 4; i++) this.spray(c.x + rand(-20, VIEW.w), c.y + rand(-10, VIEW.h), 1, { col: ["#ffffff", "#e6f6ff"], speed: [140, 220], dir: 0.35, life: [0.5, 0.9], size: [1, 3], kind: "flake" });
    }
    if (this.songT >= 0 && (this.songT += dt) > 2.4) this.songT = -1;
    // golden notes bursting all over the screen while she sings
    if (this.songT >= 0 && this.songT < 1.6 && Math.floor(this.songT * 20) !== Math.floor((this.songT - dt) * 20))
      this.fx.play("notes", c.x + rand(30, VIEW.w - 30), c.y + rand(40, VIEW.h - 20), { scale: pick([0.75, 1, 1.25]) });
    for (const tm of this.timers) if ((tm.t -= dt) <= 0) tm.run();
    this.timers = this.timers.filter((tm) => tm.t > 0);
    // Uncle Ryan's stones: fall for 0.6 s, then land with a thump, a ring of dust and flying pebbles
    for (const s of this.stones) {
      const was = s.t;
      s.t += dt;
      s.rot += dt * 8;
      if (was < 0.6 && s.t >= 0.6) {
        const R = s.big ? 46 : 18;
        for (const f of this.foes) if (Math.hypot(f.x - s.x, f.y - s.y) < R + radius(f)) this.hurtFoe(f, (s.big ? 14 : 6) * P, s.x, s.y - 10, s.big ? 160 : 60);
        this.waves.push({ x: s.x, y: s.y, r: s.big ? 70 : 26, t: 0, life: s.big ? 0.7 : 0.45, col: "#c9b89a", w: s.big ? 5 : 3 });
        this.spray(s.x, s.y, s.big ? 26 : 8, { col: ["#8a7a6a", "#a89884", "#6a5d52", "#d8ccb8"], speed: [30, s.big ? 160 : 90], up: [40, s.big ? 200 : 120], g: 420, life: [0.6, 1.1], size: [1.5, s.big ? 4 : 3], kind: "pebble" });
        this.spray(s.x, s.y, s.big ? 14 : 5, { col: ["rgba(235,230,220,0.8)", "rgba(200,195,190,0.7)"], speed: [20, 60], up: [5, 25], g: 0, life: [0.5, 0.9], size: [5, s.big ? 14 : 8], kind: "puff" });
        this.fx.play("stomp", s.x, s.y - 6, { scale: s.big ? 2 : 1 });
        if (s.big) { this.hfx.play("spikes", s.x, s.y + 10); this.fx.play("smoke", s.x, s.y - 10, { scale: 2 }); this.flashScreen("#fff4dc", 0.4); }
        this.shake = Math.min(14, this.shake + (s.big ? 12 : 2.5));
        if (this.sounds.pop <= 0 || s.big) { this.c.sfx.thud(s.big ? 0.5 : 0.2); this.sounds.pop = 0.05; }
      }
    }
    this.stones = this.stones.filter((s) => s.t < 0.6);
    // Dad's wind: the wall of warm air sweeps across, tumbling whatever it passes
    if (this.wind) {
      const w = this.wind;
      w.t += dt;
      const edge = this.windEdge();
      for (const f of this.foes) {
        if (w.hit.has(f) || f.popAt >= 0) continue;
        if ((w.dir > 0 && f.x < edge) || (w.dir < 0 && f.x > edge)) {
          w.hit.add(f);
          f.kx += w.dir * 460;
          f.tumble = 0.9;
          this.hurtFoe(f, 3 * P, f.x - w.dir * 10, f.y, 0);
        }
      }
      for (let i = 0; i < 5; i++) this.spray(edge + rand(-20, 20), c.y + rand(0, VIEW.h), 1, { col: ["#ffd9a0", "#fff2d8", "#ffb070"], speed: [200, 320], dir: w.dir > 0 ? 0 : Math.PI, up: [5, 30], g: 30, life: [0.3, 0.6], size: [1, 2.5], kind: i % 2 ? "dot" : "leaf", add: i % 2 === 0 });
      if (w.t > 1.4) this.wind = null;
    }
    // Aunt Kayla's yarn: each strand reaches its critter, then ties it up
    for (const s of this.strands) {
      const was = s.t;
      s.t += dt;
      if (was < 0.35 && s.t >= 0.35 && !s.f.dead && s.f.popAt < 0) {
        s.f.frozen = Math.max(s.f.frozen, 5.5);
        s.f.hold = "yarn";
        this.hurtFoe(s.f, 2 * P, s.x0, s.y0, 0);
        this.spray(s.f.x, this.mid(s.f), 6, { col: [s.col, "#ffffff"], speed: [30, 70], up: [10, 40], g: 100, life: [0.3, 0.6], size: [1, 2.5], add: true });
      }
    }
    this.strands = this.strands.filter((s) => s.t < 0.8);
    // Logan's trucks
    for (const tr of this.trucks) {
      tr.t += dt;
      if (tr.t < 0) continue;
      tr.x += tr.dir * 360 * dt;
      const half = (this.c.art.truck.width * truckScale(this.c.art.truck)) / 2;
      this.spray(tr.x - tr.dir * (half - 2), tr.y, 1, { col: ["rgba(240,240,250,0.85)", "rgba(220,225,235,0.8)"], speed: [10, 30], dir: tr.dir > 0 ? Math.PI : 0, up: [5, 15], g: 0, life: [0.4, 0.7], size: [3, 7], kind: "puff" });
      // smoke from the big rig's stack
      if (half > 35 && Math.random() < 0.35) this.spray(tr.x + tr.dir * 11, tr.y - this.c.art.truck.height + 2, 1, { col: ["rgba(90,90,105,0.6)", "rgba(140,140,155,0.55)"], speed: [5, 15], dir: tr.dir > 0 ? Math.PI : 0, up: [25, 45], g: -20, life: [0.5, 0.8], size: [3, 6], kind: "puff" });
      for (const f of this.foes) {
        if (f.popAt >= 0 || Math.abs(f.x - tr.x) > half || Math.abs(f.y - tr.y) > 22) continue;
        f.kx += tr.dir * 320;
        f.tumble = 0.8;
        this.hurtFoe(f, 8 * P, tr.x - tr.dir * 10, f.y, 0);
        this.spray(f.x, this.mid(f), 5, { col: ["#ffe36a", "#ff9a3a", "#ffffff"], speed: [40, 100], dir: tr.dir > 0 ? -0.4 : Math.PI + 0.4, up: [40, 90], g: 300, life: [0.4, 0.7], size: [1.5, 3], kind: "star", add: true });
        this.shake = Math.min(8, this.shake + 1.2);
      }
    }
    this.trucks = this.trucks.filter((tr) => tr.t < 0 || (tr.dir > 0 ? tr.x < c.x + VIEW.w + 100 : tr.x > c.x - 100));
    for (const r of this.waves) r.t += dt;
    this.waves = this.waves.filter((r) => r.t < r.life);
    for (const p of this.parts) {
      if ((p.t += dt) < 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= p.g * dt;
      p.rot += p.vr * dt;
      if (p.kind === "note") p.x += Math.sin(p.t * 3 + p.rot) * 20 * dt, p.z += 60 * dt;
      if (p.g > 0 && p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.5; p.vy *= 0.5; }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
  }

  /** Where Dad's wind has got to across the screen. */
  private windEdge(): number {
    const w = this.wind!, k = Math.min(1, w.t / 1.2);
    return w.dir > 0 ? this.cam.x - 60 + k * (VIEW.w + 120) : this.cam.x + VIEW.w + 60 - k * (VIEW.w + 120);
  }

  /** Stones, yarn, trucks, rings and bits, in art px over the dark. */
  private drawHelp(g: CanvasRenderingContext2D): void {
    g.save();
    // rings of dust where stones land, and G-Mom's golden rings
    for (const r of this.waves) {
      if (r.t < 0) continue;
      const k = r.t / r.life, e = 1 - (1 - k) ** 2;
      g.globalAlpha = (1 - k) * 0.9;
      g.strokeStyle = r.col;
      g.lineWidth = r.w * (1 - k * 0.6);
      g.beginPath();
      g.ellipse(r.x, r.y, Math.max(1, r.r * e), Math.max(1, r.r * e * 0.6), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    // falling stones: a growing shadow, a streak of dust behind, the stone turning as it drops
    const rock = this.c.art.stone;
    for (const s of this.stones) {
      if (s.t < 0) continue;
      const k = s.t / 0.6, h = (1 - k * k) * 260, sx = s.x - h * 0.45, sy = s.y - 8 - h, sz = s.big ? 3.4 : 1.6;
      g.globalAlpha = 0.2 + 0.5 * k;
      g.fillStyle = "rgba(30,25,40,0.7)";
      g.beginPath();
      g.ellipse(s.x, s.y, (3 + 6 * k) * sz, (1.5 + 2.5 * k) * sz, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.6;
      const tail = g.createLinearGradient(sx, sy, sx - 30 * sz, sy - 60 * sz);
      tail.addColorStop(0, "rgba(255,200,140,0.9)");
      tail.addColorStop(1, "rgba(200,190,180,0)");
      g.strokeStyle = tail;
      g.lineWidth = 6 * sz;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx - 30 * sz, sy - 60 * sz);
      g.stroke();
      g.globalAlpha = 1;
      if (rock) {
        g.save();
        g.translate(sx, sy);
        g.rotate(s.rot);
        g.imageSmoothingEnabled = true;
        g.drawImage(rock, (-rock.width * sz) / 2, (-rock.height * sz) / 2, rock.width * sz, rock.height * sz);
        g.restore();
      }
    }
    // Aunt Kayla's yarn: a wavy glowing strand from the edge of the screen to each critter
    for (const s of this.strands) {
      if (s.t < 0) continue;
      const k = Math.min(1, s.t / 0.35), fade = s.t > 0.55 ? 1 - (s.t - 0.55) / 0.25 : 1;
      const tx = s.f.x, ty = this.mid(s.f);
      g.globalAlpha = fade;
      for (const [w, col] of [[4, "rgba(255,255,255,0.35)"], [2, s.col]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i <= 24 * k; i++) {
          const u = i / 24, x = s.x0 + (tx - s.x0) * u, y = s.y0 + (ty - s.y0) * u + Math.sin(u * 9 + s.seed + this.time * 6) * 10 * (1 - u);
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // Logan's trucks, big, bouncing on their wheels
    for (const tr of this.trucks) {
      if (tr.t < 0) continue;
      const img = this.c.art.truck, s = truckScale(img), w = img.width * s, bob = Math.round(Math.abs(Math.sin(tr.t * 22)) * 2);
      g.save();
      g.translate(Math.round(tr.x), Math.round(tr.y) - bob);
      if (tr.dir < 0) g.scale(-1, 1);
      g.imageSmoothingEnabled = false;
      g.fillStyle = "rgba(30,25,40,0.3)";
      g.fillRect(-w / 2, bob - 2, w, 4);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = "rgba(255,255,255,0.7)";
        g.fillRect(-w / 2 - 14 - i * 10, -8 - i * 7, 10 - i * 2, 1);
      }
      g.drawImage(img, -w / 2, -img.height * s, w, img.height * s);
      g.restore();
    }
    // the bits
    for (const p of this.parts) {
      if (p.t < 0) continue;
      const a = Math.min(1, (p.life - p.t) / (p.life * 0.4)), x = p.x, y = p.y - p.z;
      g.globalAlpha = a;
      g.globalCompositeOperation = p.add ? "lighter" : "source-over";
      g.fillStyle = p.col;
      switch (p.kind) {
        case "dot": g.fillRect(Math.round(x - p.size / 2), Math.round(y - p.size / 2), Math.ceil(p.size), Math.ceil(p.size)); break;
        case "flake": g.fillRect(Math.round(x), Math.round(y), Math.ceil(p.size), Math.ceil(p.size)); g.globalAlpha = a * 0.4; g.fillRect(Math.round(x - p.size * 4), Math.round(y - p.size * 1.4), Math.ceil(p.size * 4), 1); break;
        case "shard":
        case "pebble":
        case "leaf":
        case "star": {
          g.save();
          g.translate(x, y);
          g.rotate(p.rot);
          const s = p.size;
          g.beginPath();
          if (p.kind === "shard") { g.moveTo(0, -s * 1.8); g.lineTo(s * 0.7, 0); g.lineTo(0, s * 1.8); g.lineTo(-s * 0.7, 0); }
          else if (p.kind === "star") { for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.45 : s * 1.2, an = (i / 8) * Math.PI * 2; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } }
          else if (p.kind === "leaf") g.ellipse(0, 0, s * 1.4, s * 0.6, 0, 0, Math.PI * 2);
          else g.rect(-s / 2, -s / 2, s, s * 0.8);
          g.fill();
          g.restore();
          break;
        }
        case "puff": g.beginPath(); g.arc(x, y, p.size * (0.6 + p.t / p.life), 0, Math.PI * 2); g.globalAlpha = a * 0.6; g.fill(); break;
        case "img":
        case "note": if (p.img) { const w = p.img.width * p.size, h = p.img.height * p.size; g.drawImage(p.img, x - w / 2, y - h / 2, w, h); } break;
      }
    }
    g.globalCompositeOperation = "source-over";
    g.restore();
  }

  /** Screen-wide effects over everything: the flash when help lands, Mom's blizzard, Dad's wall of warm air, G-Mom's glow. */
  private drawHelpScreen(g: CanvasRenderingContext2D, cx: number): void {
    const W = VIEW.w * S, H = VIEW.h * S;
    g.save();
    if (this.blizzard >= 0) {
      const t = this.blizzard, a = Math.min(1, t / 0.25) * Math.min(1, (2.4 - t) / 0.6);
      // a cold blue wash and frost creeping in from the edges
      g.globalAlpha = a * 0.3;
      g.fillStyle = "#cfeaff";
      g.fillRect(0, 0, W, H);
      const frost = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      frost.addColorStop(0, "rgba(255,255,255,0)");
      frost.addColorStop(1, "rgba(235,248,255,0.95)");
      g.globalAlpha = a * Math.min(1, t / 0.8);
      g.fillStyle = frost;
      g.fillRect(0, 0, W, H);
      // big flakes and snow crystals swirling past
      g.globalAlpha = a;
      for (let i = 0; i < 220; i++) {
        const sp = 700 + (i % 9) * 120, x = ((i * 397 + t * sp) % (W + 300)) - 150, y = ((i * 211 + t * sp * 0.42 + Math.sin(t * 3 + i) * 40) % (H + 200)) - 100;
        const sz = 3 + (i % 5) * 3;
        g.fillStyle = "#ffffff";
        g.globalAlpha = a * 0.35;
        g.fillRect(x - sz * 4, y - sz * 1.6, sz * 4, Math.max(2, sz / 2));
        g.globalAlpha = a;
        if (i % 11 === 0) {
          // a snow crystal
          g.strokeStyle = "#ffffff";
          g.lineWidth = 3;
          g.beginPath();
          for (let k = 0; k < 3; k++) {
            const an = (k / 3) * Math.PI + t * 2;
            g.moveTo(x - Math.cos(an) * sz * 2, y - Math.sin(an) * sz * 2);
            g.lineTo(x + Math.cos(an) * sz * 2, y + Math.sin(an) * sz * 2);
          }
          g.stroke();
        } else g.fillRect(x, y, sz, sz);
      }
    }
    if (this.wind) {
      // the wall of warm air: a broad shimmering band with heat lines running through it
      const w = this.wind, X = (this.windEdge() - cx) * S, a = 1 - Math.max(0, (w.t - 1.1) / 0.3);
      const band = g.createLinearGradient(X - w.dir * 420, 0, X + w.dir * 60, 0);
      band.addColorStop(0, "rgba(255,200,130,0)");
      band.addColorStop(0.75, "rgba(255,214,160,0.45)");
      band.addColorStop(0.95, "rgba(255,250,235,0.75)");
      band.addColorStop(1, "rgba(255,250,235,0)");
      g.globalAlpha = a;
      g.fillStyle = band;
      g.fillRect(Math.min(X - w.dir * 420, X + w.dir * 60), 0, 480, H);
      g.strokeStyle = "rgba(255,255,255,0.6)";
      g.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const lx = X - w.dir * (30 + i * 55);
        g.beginPath();
        for (let y = 0; y <= H; y += 24) {
          const xx = lx + Math.sin(y * 0.02 + this.time * 14 + i) * 10;
          if (y) g.lineTo(xx, y);
          else g.moveTo(xx, y);
        }
        g.stroke();
      }
      for (let i = 0; i < 40; i++) {
        const y = ((i * 173) % H) + Math.sin(i + this.time * 5) * 8, len = 120 + ((i * 61) % 160), x = X - w.dir * ((i * 97) % 380);
        g.strokeStyle = i % 3 ? "rgba(255,245,230,0.85)" : "rgba(255,180,110,0.85)";
        g.lineWidth = i % 2 ? 5 : 3;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - w.dir * len, y);
        g.stroke();
      }
    }
    if (this.songT >= 0) {
      const t = this.songT, a = Math.min(1, t / 0.3) * Math.min(1, (2.4 - t) / 0.8);
      const X = (this.x - cx) * S, Y = (this.y - 14 - this.cam.y) * S;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = a * 0.3;
      const glow = g.createRadialGradient(X, Y, 20, X, Y, 900);
      glow.addColorStop(0, "rgba(255,220,140,0.9)");
      glow.addColorStop(1, "rgba(255,200,120,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "source-over";
    }
    if (this.flash.t >= 0) {
      g.globalAlpha = this.flash.a * (1 - this.flash.t / this.flash.life);
      g.fillStyle = this.flash.col;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  /** The picture on the grass, bobbing in a ring of light, blinking when it's about to go. */
  private drawHelpItem(g: CanvasRenderingContext2D): void {
    const it = this.helpItem;
    if (!it || (it.t > HELP.life - 4 && Math.floor(it.t * 6) % 2)) return;
    const icon = this.c.art.helpIcons[it.who], bob = Math.round(Math.sin(this.time * 4) * 2);
    g.save();
    g.strokeStyle = HELPERS[it.who].colour;
    g.globalAlpha = 0.5 + 0.3 * Math.sin(this.time * 5);
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(it.x, it.y, 13, 5, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.drawImage(icon, Math.round(it.x - icon.width / 2), Math.round(it.y - icon.height - 4) + bob);
    g.restore();
  }

  /** The helper sliding in from the left, with their line in a speech bubble. */
  private drawCutIn(g: CanvasRenderingContext2D): void {
    const c = this.cutIn;
    if (!c) return;
    const H = HELPERS[c.who], t = c.t;
    const inK = Math.min(1, t / 0.3), outK = Math.max(0, (t - (HELP.cut - 0.3)) / 0.3), k = 1 - (1 - inK) ** 3 - outK ** 2;
    g.save();
    // a soft band of the helper's colour across the bottom
    const grad = g.createLinearGradient(0, 520, 0, 1080);
    grad.addColorStop(0, "rgba(10,6,24,0)");
    grad.addColorStop(1, "rgba(10,6,24,0.7)");
    g.globalAlpha = Math.min(1, k * 1.5);
    g.fillStyle = grad;
    g.fillRect(0, 520, 1920, 560);
    const pic = this.c.art.family[c.who];
    let bubbleX = 560;
    if (pic) {
      // waist up, rising out of the bottom of the screen
      const logan = c.who === "logan", h = logan ? 540 : 620, w = Math.min(h, (pic.width / pic.height) * h), hh = (pic.height / pic.width) * w, x = -w + k * (w + 30);
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = true;
      g.drawImage(pic, x, 1080 - hh, w, hh);
      bubbleX = x + w * 0.9;
      if (logan) {
        // and his big truck rolls up beside him
        const img = this.c.art.truck, s = truckScale(img) * 4, tw = img.width * s, bob = Math.round(Math.abs(Math.sin(t * 20)) * 4);
        g.imageSmoothingEnabled = false;
        g.drawImage(img, x + w * 0.78, 1080 - img.height * s - 24 - bob, tw, img.height * s);
        bubbleX = x + w * 0.78 + tw * 0.85;
      }
    } else {
      // Logan's truck, big
      const img = this.c.art.truck, s = truckScale(img) * 5;
      g.imageSmoothingEnabled = false;
      g.globalAlpha = 1;
      const x = -img.width * s + k * (img.width * s + 60);
      g.drawImage(img, x, 1080 - img.height * s - 60, img.width * s, img.height * s);
      bubbleX = x + img.width * s + 20;
    }
    // the speech bubble
    g.globalAlpha = Math.max(0, Math.min(1, (t - 0.2) / 0.15)) * (1 - outK);
    g.font = `500 48px "Alegreya Variable", Georgia, serif`;
    const lineW = g.measureText(H.line).width, bw = Math.max(lineW, 300) + 80, by = 700;
    g.fillStyle = "rgba(255,250,238,0.97)";
    g.strokeStyle = H.colour;
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(bubbleX, by, bw, 170, 30);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(bubbleX + 10, by + 120);
    g.lineTo(bubbleX - 40, by + 160);
    g.lineTo(bubbleX + 40, by + 145);
    g.fill();
    g.fillStyle = "#6a4a1a";
    g.font = `700 38px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(H.name, bubbleX + 40, by + 48);
    g.fillStyle = "#2a1d14";
    g.font = `500 48px "Alegreya Variable", Georgia, serif`;
    g.fillText(H.line, bubbleX + 40, by + 112);
    g.restore();
  }

  /** An arrow at the edge of the screen pointing to a helper's picture he can't see. */
  private drawHelpArrow(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const it = this.helpItem;
    if (!it) return;
    const X = (it.x - cx) * S, Y = (it.y - 12 - cy) * S, m = 70;
    if (X > m && X < VIEW.w * S - m && Y > m && Y < VIEW.h * S - m) return;
    const px = clamp(X, m, VIEW.w * S - m), py = clamp(Y, m + 60, VIEW.h * S - m - 60), a = Math.atan2(Y - py, X - px);
    g.save();
    g.translate(px, py);
    g.globalAlpha = 0.6 + 0.4 * Math.sin(this.time * 6);
    g.drawImage(this.c.art.helpIcons[it.who], -32, -32, 64, 64);
    g.rotate(a);
    g.fillStyle = HELPERS[it.who].colour;
    g.beginPath();
    g.moveTo(58, 0);
    g.lineTo(38, -16);
    g.lineTo(38, 16);
    g.fill();
    g.restore();
  }

  // --- the ends ----------------------------------------------------------------------------------------------------

  /** The wave is held: every critter pops in a chain out from him, and the darkness pulls back. */
  private clearWave(): void {
    this.wonT = 0;
    this.shards = 1;
    const by = [...this.foes].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
    by.forEach((f, i) => (f.popAt = 0.15 + i * Math.max(0.012, 1.2 / Math.max(1, by.length))));
    this.shots = [];
    this.fx.play("flare", this.x, this.y - 12, { scale: 2 });
    this.flareT = 0;
    this.flareR = 200;
    this.c.sfx.fanfare();
    this.bannerSay(this.wave?.part === 3 ? "The light holds!" : "Wave held!");
    this.c.art.run.end = { level: this.c.level, state: copyRun(this.run) };
  }

  /** Endless: the hearts are gone, so the run ends, and the time is what counts. */
  private endRun(): void {
    this.wonT = 0;
    const secs = Math.floor(this.t);
    const record = secs > this.best;
    if (record) {
      this.best = secs;
      try { if (!sandbox.on) localStorage.setItem(BEST_KEY, String(secs)); } catch { /* private mode: the best just isn't kept */ }
    }
    this.bannerSay(record ? `New best: ${clock(secs)}!` : `You held it ${clock(secs)}`);
    this.c.sfx.chime(5, { gain: 0.25, length: 1.2 });
    this.c.art.run.end = null;
  }

  stars(): number {
    if (this.endless) return this.t >= 300 ? 3 : this.t >= 150 ? 2 : 1;
    return this.lostHearts === 0 ? 3 : this.lostHearts <= 2 ? 2 : 1;
  }

  private bannerSay(text: string): void {
    this.banner = { text, t: 0 };
  }

  private camFollow(dt: number): void {
    const tx = clamp(this.x - VIEW.w / 2, 0, this.map.W - VIEW.w), ty = clamp(this.y - 12 - VIEW.h / 2, 0, this.map.H - VIEW.h);
    const k = 1 - Math.exp(-8 * dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
  }

  // --- drawing -----------------------------------------------------------------------------------------------------

  draw(g: CanvasRenderingContext2D): void {
    const { forest } = this.place;
    const sh = this.shake > 0.3 ? this.shake : 0;
    // A shake stays on the ground, even in a corner: past its edge nothing is drawn and old pixels would show.
    const look = (at: number, most: number) => Math.round(clamp(at + rand(-sh, sh) / S, 0, most) * S) / S;
    const cx = look(this.cam.x, this.map.W - VIEW.w), cy = look(this.cam.y, this.map.H - VIEW.h);
    const art = () => g.setTransform(S, 0, 0, S, -cx * S, -cy * S);
    g.save();
    g.imageSmoothingEnabled = false;
    art();
    g.drawImage(forest.ground, cx, cy, VIEW.w, VIEW.h, cx, cy, VIEW.w, VIEW.h);
    this.drawMotes(g, true);
    this.drawShadows(g);
    this.drawEmbers(g);
    this.fx.draw(g, true);
    this.hfx.draw(g, true);
    this.drawBeamUnder(g);
    this.drawTreats(g);
    // trees, rocks, critters and the boy, back to front; the flyers are over them all
    const items: { y: number; draw: () => void }[] = [], over: Foe[] = [], boy = { x: this.x, y: this.y };
    const foes = this.foes.filter((f) => f.x > cx - 70 && f.x < cx + VIEW.w + 70 && f.y > cy - 40 && f.y < cy + VIEW.h + 80);
    for (const f of foes) {
      if (KINDS[f.kind].fly) over.push(f);
      else items.push({ y: f.y, draw: () => this.drawFoe(g, f) });
    }
    const flash = this.flareT >= 0 ? Math.sin(this.flareT * 45) * 3 * (1 - this.flareT / 0.6) : 0;
    for (const s of forest.stands) {
      const { fx, fy, img } = s.p, x0 = s.x - fx, y0 = s.y - fy;
      if (s.y < cy - 8 || y0 > cy + VIEW.h || x0 > cx + VIEW.w + 4 || x0 + img.width < cx - 4) continue;
      // see-through while he or a critter is behind it
      const hides = (p: { x: number; y: number }) => p.y < s.y && p.y - 4 > y0 && p.x > x0 + 1 && p.x < x0 + img.width - 1;
      const want = hides(boy) ? 0.35 : items.length && foes.some((f) => !KINDS[f.kind].fly && hides(f)) ? 0.55 : 1;
      s.alpha += clamp(want - s.alpha, -0.08, 0.08);
      items.push({ y: s.y, draw: () => drawStand(g, s, this.time, flash && Math.hypot(s.x - this.x, s.y - this.y) < this.flareR * 1.6 ? flash : 0) });
    }
    for (const b of this.beacons) items.push({ y: b.y, draw: () => this.drawBeacon(g, b) });
    items.push({ y: this.y, draw: () => this.drawBoy(g) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.draw();
    over.sort((p, q) => p.y - q.y);
    for (const f of over) this.drawFoe(g, f);
    this.drawMotes(g, false);
    this.drawHelpItem(g);
    // the storm and the dark, in screen px; then his lights and their glow, which the dark never dims
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawStorm(g, cx, cy);
    this.drawDark(g, cx, cy);
    art();
    this.drawLights(g);
    this.drawHelp(g);
    this.fx.draw(g);
    this.hfx.draw(g, false);
    this.drawBars(g);
    if (this.map.place.autumn) this.drawLeaves(g, cx, cy);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawGlows(g, cx, cy);
    this.drawHelpScreen(g, cx);
    this.drawBuild(g);
    this.drawHelpArrow(g, cx, cy);
    this.drawFlashMeter(g);
    this.drawXpBar(g);
    if (this.endless) this.drawTimer(g);
    this.drawBanner(g);
    this.drawCutIn(g);
    if (this.choice) this.drawChoice(g);
    g.restore();
  }

  private drawShadows(g: CanvasRenderingContext2D): void {
    g.fillStyle = "rgba(12,22,20,0.4)";
    const blob = (x: number, y: number, r: number) => {
      g.beginPath();
      g.ellipse(Math.round(x), Math.round(y), r, Math.max(1.5, r * 0.4), 0, 0, Math.PI * 2);
      g.fill();
    };
    for (const f of this.foes) if (f.popAt < 0 && this.seen(f, 30) && !(f.kind === "mud" && f.phase !== 1)) blob(f.x, f.y, radius(f) * (KINDS[f.kind].fly ? 0.7 : 1));
    blob(this.x, this.y, 7);
  }

  /** What a critter is doing now: the frames, and which one. */
  private pose(f: Foe): [FoeAnim, number] | null {
    const a = this.c.art.foes[f.kind];
    if (!a) return null;
    /** Round and round; or once through, from its own clock. */
    const loop = (an?: FoeAnim): [FoeAnim, number] | null => (an ? [an, Math.floor(f.t * an.fps) % an.frames.length] : null);
    const once = (an: FoeAnim | undefined, k: number): [FoeAnim, number] | null => (an ? [an, clamp(Math.floor(k * an.frames.length), 0, an.frames.length - 1)] : null);
    const played = (an: FoeAnim | undefined): [FoeAnim, number] | null => once(an, an ? (f.act * an.fps) / an.frames.length : 0);
    switch (f.kind) {
      case "rat": return loop(a.run);
      case "bat": case "flapper": return loop(a.fly);
      case "mite": case "biter": return loop(a.walk);
      case "slime": return f.phase ? once(a.jump, ((f.act % 1.3) - 0.5) / 0.8) : loop(a.idle);
      case "imp": return loop(f.phase === 2 ? a.blow : f.phase === 1 ? a.puff : a.idle);
      case "zapper": return f.phase > 0 ? once(a.zap, 1 - f.phase / 0.9) : loop(a.idle);
      case "pumpkin": return f.phase ? once(a.jump, ((f.act % 1.45) - 0.52) / 0.93) : loop(a.idle);
      case "skitter": return loop(f.phase ? a.idle : a.move);
      case "goo": return f.phase === 1 ? played(a.melt) : f.phase === 3 ? played(a.mend) : loop(f.phase ? a.bare : a.move);
      case "mud": return f.phase === 1 ? loop(a.move) : played(f.phase ? a.sink : a.rise);
      case "spirit": return f.phase ? played(f.phase === 1 ? a.out : a.in) : loop(a.idle);
      case "crab": return loop(a.move);
      case "nest": return f.phase ? played(a.hatch) : loop(a.idle);
      case "king": return f.phase ? played(a.jump) : loop(a.idle);
      case "mantis": return f.phase ? played(a.attack) : loop(a.move);
    }
  }

  private drawFoe(g: CanvasRenderingContext2D, f: Foe): void {
    if (f.popAt >= 0 && f.popAt < 0.05) return;
    const K = KINDS[f.kind], pose = this.pose(f), ghost = f.kind === "spirit";
    const bob = ghost ? 4 + Math.sin(f.t * 3) * 2 : K.fly ? 12 + Math.sin(f.t * 4) * 2 : 0;
    const x = Math.round(f.x), y = Math.round(f.y - bob);
    if (!pose) {
      g.fillStyle = f.flash > 0 ? "#fff" : f.frozen > 0 && f.hold === "ice" ? "#9fd8ff" : "#2a1d3a";
      g.beginPath();
      g.arc(x, y - K.r, K.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffe36a";
      g.fillRect(x - 3, y - K.r - 2, 2, 2);
      g.fillRect(x + 1, y - K.r - 2, 2, 2);
      return;
    }
    const [an, fr] = pose;
    // the imp's sheet is anchored on the back of its head (it hovers off a wall in the Climb): draw it by its middle
    const ax = f.kind === "imp" ? an.ax + 20 : an.ax;
    const ay = an.ay;
    g.save();
    g.translate(x, K.fly && !ghost ? y - 4 : y);
    if (f.tumble > 0) {
      g.translate(0, -K.r);
      g.rotate(f.tumble * 14 * (f.kx >= 0 ? 1 : -1));
      g.translate(0, K.r);
    }
    if (f.flip) g.scale(-1, 1);
    if (f.size > 1) g.scale(f.size, f.size);
    // frozen critters turn icy blue, flickering back to their own colours just before they thaw
    const icy = f.frozen > 0 && f.hold === "ice" && !(f.frozen < 0.4 && Math.floor(f.frozen * 20) % 2);
    if (ghost) g.globalAlpha = 0.85;
    g.drawImage(icy ? icyFrame(an.frames[fr]) : an.frames[fr], -ax, -ay);
    if (f.flash > 0) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.7;
      g.drawImage(an.frames[fr], -ax, -ay);
    }
    g.restore();
    if (f.frozen > 0 && f.hold === "yarn") this.drawYarn(g, x, y - (K.fly ? 4 : 0) - radius(f), radius(f), f.frozen);
  }

  /** Golden leaves blowing past, more of them where more trees have turned. */
  private drawLeaves(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const n = Math.round(4 + 16 * this.map.place.autumn), W = VIEW.w + 40, H = VIEW.h + 40;
    for (let i = 0; i < n; i++) {
      const v = 14 + (i % 5) * 4, x = i * 131 + this.time * v * 1.4 + Math.sin(this.time * 1.7 + i) * 9, y = i * 89 + this.time * v;
      const px = Math.round(cx + ((((x - cx) % W) + W) % W) - 20), py = Math.round(cy + ((((y - cy) % H) + H) % H) - 20), turn = Math.floor(this.time * 5 + i) % 3;
      g.fillStyle = ["#e0a030", "#c8702a", "#e8c050"][i % 3];
      g.fillRect(px, py, turn ? 2 : 3, turn === 1 ? 2 : 1);
      g.fillRect(px + 1, py + (turn === 1 ? -1 : 1), 1, 1);
    }
  }

  /** How much light the big ones can still take, over their heads. */
  private drawBars(g: CanvasRenderingContext2D): void {
    for (const f of this.foes) {
      if (!(f.size > 1 || KINDS[f.kind].boss) || f.popAt >= 0) continue;
      const w = 34, x = Math.round(f.x - w / 2), y = Math.round(f.y - (KINDS[f.kind].mid * 2 + (KINDS[f.kind].fly ? 14 : 8)) * f.size);
      g.fillStyle = "rgba(14,10,30,0.75)";
      g.fillRect(x - 1, y - 1, w + 2, 5);
      g.fillStyle = "#ffb04a";
      g.fillRect(x, y, Math.max(1, Math.round((w * f.hp) / f.full)), 3);
    }
  }

  /** A critter tied up in Aunt Kayla's yarn. */
  private drawYarn(g: CanvasRenderingContext2D, x: number, y: number, r: number, left: number): void {
    const s = Math.round(r * 1.5) + 3;
    g.save();
    g.globalAlpha = left < 0.4 && Math.floor(left * 20) % 2 ? 0.25 : 0.8;
    g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = i % 2 ? "#e0a93a" : "#9b4fd0";
      g.beginPath();
      g.ellipse(x, y + (i - 1.5) * (s / 3), s * 0.95, s * 0.35, (i - 1.5) * 0.35, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  private drawBoy(g: CanvasRenderingContext2D): void {
    const art = this.c.art.heroes[this.c.player];
    let anim: HeroAnim = "idle", frame = Math.floor(this.time * 8) % art.idle.length;
    if (this.hurtT >= 0) { anim = "hurt"; frame = Math.min(art.hurt.length - 1, Math.floor(this.hurtT * 14)); }
    else if (this.c.player === "tristan" && this.beam.t >= 0) { anim = "slash"; frame = Math.min(art.slash.length - 1, Math.floor((this.beam.t / 0.3) * art.slash.length)); }
    else if (this.moving) { anim = "run"; frame = Math.floor(this.runPhase) % art.run.length; }
    const blink = this.invuln > 0 && this.hurtT < 0 && !this.cutIn && Math.floor(this.time * 14) % 2 === 0;
    const facing: 1 | -1 = anim === "slash" ? (Math.cos(this.swing) >= 0 ? 1 : -1) : this.facing;
    drawHero(g, art[anim][frame], this.x, this.y, facing, { x: heroMid(art, anim), y: FEET.y }, blink ? 0.35 : 1);
  }

  /** The Cutter's sweep, the lantern's ring and the frost rings, on the ground under the critters. */
  private drawBeamUnder(g: CanvasRenderingContext2D): void {
    g.save();
    for (const p of this.pulses) {
      if (p.t <= 0) continue;
      const k = Math.min(1, p.t / 0.3);
      g.globalAlpha = 1 - p.t / 0.45;
      g.fillStyle = "rgba(120,200,255,0.25)";
      g.beginPath();
      g.ellipse(p.x, p.y, p.r * k, p.r * k * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(70,160,240,0.8)";
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = "#f0fbff";
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
    if (this.beam.t < 0) return;
    const R = this.reach, x = this.x, y = this.y - 10;
    g.save();
    if (this.c.player === "henry") {
      const k = Math.min(1, this.beam.t / 0.3);
      g.globalAlpha = 1 - k * 0.7;
      g.fillStyle = "rgba(255,220,140,0.18)";
      g.beginPath();
      g.ellipse(x, y, R * k, R * k * 0.85, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,190,90,0.6)";
      g.lineWidth = 6;
      g.stroke();
      g.strokeStyle = "#fff2c4";
      g.lineWidth = 2;
      g.stroke();
    } else {
      const k = Math.min(1, this.beam.t / 0.16), a = this.swing;
      g.globalAlpha = 1 - Math.max(0, (this.beam.t - 0.12) / 0.18);
      g.lineCap = "round";
      for (const [w, col, r] of [[8, "rgba(255,110,70,0.45)", R - 5], [3, "#fff4e0", R - 2]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.arc(x, y, r, a - 1.3, a - 1.3 + 2.6 * k);
        g.stroke();
      }
    }
    g.restore();
  }

  /** Warm Embers: little pixel flames flickering in the grass. */
  private drawEmbers(g: CanvasRenderingContext2D): void {
    for (const e of this.embers) {
      const fade = Math.min(1, (e.life - e.t) / 0.5), s = Math.max(1, Math.round((e.r / 7) * fade * 2) / 2);
      const x = Math.round(e.x), y = Math.round(e.y), f = Math.floor(this.time * 10 + e.x) % 3;
      g.globalAlpha = Math.min(1, fade + 0.3);
      g.fillStyle = "rgba(255,120,40,0.25)";
      g.beginPath();
      g.ellipse(x, y, e.r, e.r * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      const px = (dx: number, dy: number, w: number, h: number) => g.fillRect(x + Math.round(dx * s), y + Math.round(dy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
      g.fillStyle = "#d8401c";
      px(-3, -4, 6, 4); px(-2, -6 - f, 4, 2 + f);
      g.fillStyle = "#ff9a2a";
      px(-2, -4, 4, 3); px(-1, -6 - f, 2, 2 + f);
      g.fillStyle = "#fff0a0";
      px(-1, -3, 2, 2);
    }
    g.globalAlpha = 1;
  }

  /** His lights, drawn over the dark so they always shine: sparks, darts, notes, stars, zaps, fireworks, the shield. */
  private drawLights(g: CanvasRenderingContext2D): void {
    const icons = this.c.art.icons;
    // Circling Sparks: round orbs of light with a fading tail and twinkling rays (unlike the motes' crosses)
    const gold = this.isGold("orbit"), big = gold ? 1.5 : 1;
    for (const o of this.orbitSpots()) {
      const R = Math.hypot(o.x - this.x, (o.y - (this.y - 10)) / 0.8), dir = gold ? 3.2 : 2.6;
      for (let k = 4; k >= 1; k--) {
        const a = o.a - k * 0.09 * Math.sign(dir);
        g.globalAlpha = 0.55 - k * 0.11;
        g.fillStyle = "#ffcf5a";
        g.beginPath();
        g.arc(this.x + Math.cos(a) * R, this.y - 10 + Math.sin(a) * R * 0.8, (4.2 - k * 0.7) * big, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      const r = 4 * big, tw = this.time * 6 + o.a;
      g.strokeStyle = "rgba(255,250,220,0.9)";
      g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k < 2; k++) {
        const a = tw + (k * Math.PI) / 2, l = r + 3 + Math.sin(tw * 1.7) * 1.5;
        g.moveTo(o.x - Math.cos(a) * l, o.y - Math.sin(a) * l);
        g.lineTo(o.x + Math.cos(a) * l, o.y + Math.sin(a) * l);
      }
      g.stroke();
      g.fillStyle = "#ffb627";
      g.beginPath();
      g.arc(o.x, o.y, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff6d8";
      g.beginPath();
      g.arc(o.x, o.y, r * 0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    for (const s of this.shots) {
      const x = Math.round(s.x), y = Math.round(s.y);
      if (s.kind === "dart") {
        // a bolt of light with a long tail
        const d = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / d, uy = s.vy / d;
        g.lineCap = "round";
        g.strokeStyle = "rgba(120,200,255,0.55)";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x - ux * 14, y - uy * 14);
        g.lineTo(x, y);
        g.stroke();
        g.strokeStyle = "#e8f7ff";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x - ux * 9, y - uy * 9);
        g.lineTo(x, y);
        g.stroke();
        g.fillStyle = "#ffffff";
        g.fillRect(x - 2, y - 2, 4, 4);
      } else if (s.kind === "note" || s.kind === "star") {
        const icon = s.kind === "note" ? icons.song : icons.star, k = 0.5;
        const bob = s.kind === "note" ? Math.round(Math.sin(this.time * 8 + s.x) * 1.5) : 0;
        g.globalAlpha = Math.min(1, s.life / 0.3);
        g.drawImage(icon, Math.round(x - (icon.width * k) / 2), Math.round(y - (icon.height * k) / 2) + bob, icon.width * k, icon.height * k);
        g.globalAlpha = 1;
      } else {
        // a zapper's spark: his to dodge
        const p = Math.floor(this.time * 12) % 2;
        g.fillStyle = p ? "#ff7ad9" : "#b44dff";
        g.fillRect(x - 3, y - 3, 6, 6);
        g.fillStyle = "#ffe6fb";
        g.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    // Chain Zap: a crackling line, bright then gone
    for (const b of this.bolts) {
      g.globalAlpha = 1 - b.t / 0.28;
      g.lineJoin = "round";
      for (const [w, col] of [[5, "rgba(190,120,255,0.6)"], [2, "#fff8d0"]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        b.pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // Fireworks: a rising rocket with sparks trailing
    for (const r of this.rockets) {
      if (r.t < 0) continue;
      for (let k = 4; k >= 0; k--) {
        const t = Math.max(0, r.t / r.dur - k * 0.06), x = r.x0 + (r.x1 - r.x0) * t, y = r.y0 + (r.y1 - r.y0) * t - Math.sin(t * Math.PI) * (r.small ? 10 : 34);
        g.fillStyle = k ? `rgba(255,${150 + k * 20},90,${0.8 - k * 0.15})` : "#ffffff";
        const s = k ? 2 : 3;
        g.fillRect(Math.round(x) - 1, Math.round(y) - 1, s, s);
      }
    }
    // the Guard Shield, when it's up: a soft bubble round him
    if (this.run.ups.guard && this.guardT <= 0) {
      g.globalAlpha = 0.55 + 0.2 * Math.sin(this.time * 4);
      g.strokeStyle = "#9fe3ff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(this.x, this.y - 13, 13, 16, 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  /** Motes of light (little blue diamonds, big gold ones) and hearts; `under` is the ones lying on the ground. */
  private drawMotes(g: CanvasRenderingContext2D, under: boolean): void {
    for (const m of this.motes) {
      if (m.pulled === under) continue;
      const fade = m.t > MOTE.life - 3 && Math.floor(m.t * 8) % 2 ? 0.4 : 1;
      const x = Math.round(m.x), y = Math.round(m.y - 3 - (Math.sin(this.time * 4 + m.x) > 0.6 ? 1 : 0));
      g.globalAlpha = fade;
      const gems = this.c.art.gems, img = m.t < 0 ? gems.heart : m.big ? gems.gold : gems.small;
      if (img) {
        // gems spin, a beat apart
        const fr = m.t < 0 ? 0 : Math.floor(this.time * 12 + m.x * 0.7) % 7;
        g.drawImage(img as CanvasImageSource, fr * 16, 0, 16, 16, x - 8, y - 9, 16, 16);
      } else if (m.t < 0) {
        g.fillStyle = "#c81e3c";
        g.fillRect(x - 3, y - 2, 2, 2); g.fillRect(x + 1, y - 2, 2, 2);
        g.fillRect(x - 4, y - 1, 8, 2); g.fillRect(x - 3, y + 1, 6, 1); g.fillRect(x - 2, y + 2, 4, 1); g.fillRect(x - 1, y + 3, 2, 1);
        g.fillStyle = "#ff9aa8";
        g.fillRect(x - 3, y - 1, 1, 1);
      } else if (m.big) {
        g.fillStyle = "#b8741c";
        g.fillRect(x - 1, y - 4, 3, 9); g.fillRect(x - 3, y - 2, 7, 5);
        g.fillStyle = "#ffd36a";
        g.fillRect(x, y - 3, 1, 7); g.fillRect(x - 2, y - 1, 5, 3);
        g.fillStyle = "#fffbe8";
        g.fillRect(x - 1, y - 1, 1, 1);
      } else {
        g.fillStyle = "#3f8fd8";
        g.fillRect(x, y - 2, 1, 5); g.fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle = "#bfeaff";
        g.fillRect(x, y - 1, 1, 2);
      }
      g.globalAlpha = 1;
    }
  }

  /** Snacks bobbing in the grass, and the light round each lit beacon stone. */
  private drawTreats(g: CanvasRenderingContext2D): void {
    for (const b of this.beacons) {
      if (!b.lit) continue;
      const k = Math.min(1, b.lit / 0.6, (BEACON.life - b.lit) / 0.3), r = BEACON.r * k;
      g.fillStyle = "rgba(255,214,120,0.16)";
      g.strokeStyle = `rgba(255,226,150,${0.55 + 0.25 * Math.sin(this.time * 5)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(b.x, b.y - 2, r, r * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // where the Pumpkin King will come down
    for (const f of this.foes) if (f.kind === "king" && f.phase === 1 && f.ring) {
      g.strokeStyle = `rgba(255,110,70,${0.5 + 0.4 * Math.sin(this.time * 24)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(f.ring.x, f.ring.y, KING.r, KING.r * 0.7, 0, 0, Math.PI * 2);
      g.stroke();
    }
    for (const s of this.snacks) {
      const img = this.c.art.snacks[s.img], x = Math.round(s.x), y = Math.round(s.y - 2 - Math.abs(Math.sin(this.time * 3 + s.x)) * 3);
      g.strokeStyle = "rgba(255,170,190,0.8)";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(x, s.y, 9, 4, 0, 0, Math.PI * 2);
      g.stroke();
      if (img) g.drawImage(img, x - 8, y - 15);
      else { g.fillStyle = "#ff9ab0"; g.fillRect(x - 4, y - 9, 8, 8); }
    }
  }

  /** A beacon stone: an old standing stone with a rune, glowing when it's ready and burning bright when lit. */
  private drawBeacon(g: CanvasRenderingContext2D, b: Beacon): void {
    if (!this.seen(b, 60)) return;
    const x = Math.round(b.x), y = Math.round(b.y), ready = !b.lit && !b.rest;
    g.fillStyle = "#3a3f4c"; g.fillRect(x - 9, y - 5, 18, 6); g.fillRect(x - 7, y - 26, 14, 22);
    g.fillStyle = "#59606e"; g.fillRect(x - 8, y - 5, 15, 3); g.fillRect(x - 6, y - 28, 11, 25);
    g.fillStyle = "#78808c"; g.fillRect(x - 6, y - 28, 3, 23); g.fillRect(x - 6, y - 28, 11, 2); g.fillRect(x - 8, y - 5, 14, 1);
    // the rune: a little lantern shape
    g.fillStyle = b.lit ? "#fff2b8" : ready ? (Math.sin(this.time * 3 + b.x) > -0.2 ? "#ffd36a" : "#d9a640") : "#3c414d";
    g.fillRect(x - 1, y - 22, 2, 2); g.fillRect(x - 3, y - 19, 6, 1); g.fillRect(x - 3, y - 19, 1, 8); g.fillRect(x + 2, y - 19, 1, 8); g.fillRect(x - 3, y - 11, 6, 1); g.fillRect(x - 1, y - 16, 2, 3);
    if (b.lit) this.hfx.frame(g, "fire", this.time, x, y - 26, 1, Math.min(1, b.lit / 0.5));
  }

  /** Bedimurk's storm along the top of the woods, squinting out at all the light. */
  private drawStorm(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    if (this.storm <= 0) return;
    const top = (0 - cy) * S, bottom = (64 - cy) * S;
    if (bottom < 0) return;
    g.save();
    g.globalAlpha = this.storm;
    const grad = g.createLinearGradient(0, top, 0, bottom + 60);
    grad.addColorStop(0, "rgba(22,12,40,0.95)");
    grad.addColorStop(0.7, "rgba(40,22,66,0.75)");
    grad.addColorStop(1, "rgba(40,22,66,0)");
    g.fillStyle = grad;
    g.fillRect(0, top, VIEW.w * S, bottom + 60 - top);
    // rolling cloud puffs
    for (let i = Math.max(0, Math.floor(cx / 32) - 2), end = i + VIEW.w / 32 + 5; i < end; i++) {
      const wx = i * 32 + Math.sin(this.time * 0.6 + i) * 8, wy = 44 + Math.sin(this.time * 0.9 + i * 1.7) * 6 + (i % 3) * 5;
      const X = (wx - cx) * S, Y = (wy - cy) * S, r = (16 + (i % 4) * 5) * S;
      if (X < -r || X > VIEW.w * S + r) continue;
      g.drawImage(this.c.art.puff, X - r * 1.6, Y - r * 1.6, r * 3.2, r * 3.2);
    }
    // two narrowed eyes in the dark, blinking now and then
    const ex = ((VIEW.w + (this.map.W / 2 - cx - VIEW.w / 2) * 0.5) / 2) * S, ey = (26 - cy) * S;
    const open = (this.time % 5.2) > 0.15;
    if (open && ex > -200 && ex < VIEW.w * S + 200) {
      g.fillStyle = "#ffd84a";
      g.shadowColor = "#ffcc33";
      g.shadowBlur = 24;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(ex + side * 70, ey, 30, 7, side * 0.18, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  /** The dark closing in, worse each wave, with a hole of light round the boy that grows with Brighter Light. */
  private drawDark(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const amount = (0.12 + 0.055 * Math.min(this.stage, 5)) * (this.wonT >= 0 ? Math.max(0, 1 - this.wonT) : 1);
    if (amount <= 0.01) return;
    const d = this.dark, dg = d.getContext("2d")!, k = d.width / VIEW.w;
    dg.globalCompositeOperation = "source-over";
    dg.clearRect(0, 0, d.width, d.height);
    dg.fillStyle = `rgba(16,10,40,${amount})`;
    dg.fillRect(0, 0, d.width, d.height);
    dg.globalCompositeOperation = "destination-out";
    const hole = (x: number, y: number, r: number, a = 1) => {
      const grad = dg.createRadialGradient(x, y, r * 0.2, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${a})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = grad;
      dg.fillRect(x - r, y - r, r * 2, r * 2);
    };
    hole((this.x - cx) * k, (this.y - 12 - cy) * k, (90 + 10 * this.run.ups.bright) * k);
    if (this.flareT >= 0) hole((this.x - cx) * k, (this.y - 12 - cy) * k, this.flareR * 1.4 * k, 1 - this.flareT / 0.6);
    g.save();
    g.imageSmoothingEnabled = true;
    g.drawImage(d, 0, 0, VIEW.w * S, VIEW.h * S);
    g.restore();
  }

  private drawGlows(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    const a = this.c.art, X = (this.x - cx) * S, Y = (this.y - 14 - cy) * S;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.28;
    const r = 120;
    g.drawImage(a.warm, X - r, Y - r, r * 2, r * 2);
    if (this.flareT >= 0) {
      const k = this.flareT / 0.6, rr = this.flareR * S * (0.5 + k);
      g.globalAlpha = (1 - k) * 0.8;
      g.drawImage(a.warm, X - rr, Y - rr, rr * 2, rr * 2);
    }
    g.globalAlpha = 0.5;
    for (const m of this.motes) {
      const mx = (m.x - cx) * S, my = (m.y - 3 - cy) * S;
      if (mx < -20 || mx > VIEW.w * S + 20 || my < -20 || my > VIEW.h * S + 20) continue;
      const s = m.big ? 44 : 26;
      g.drawImage(m.big || m.t < 0 ? a.warm : a.cool, mx - s / 2, my - s / 2, s, s);
    }
    // fireflies drifting over the grass, each blinking in its own time
    for (let i = 0; i < 12; i++) {
      const wrap = (v: number, m: number) => ((v % m) + m) % m, t = this.time * 0.25 + i * 7.3;
      const px = wrap(i * 173 + Math.sin(t) * 60 - cx, VIEW.w + 40) - 20, py = wrap(i * 97 + Math.cos(t * 1.3) * 40 - cy, VIEW.h + 40) - 20;
      const lit = Math.max(0, Math.sin(this.time * 1.3 + i * 2.1));
      if (lit < 0.05) continue;
      g.globalAlpha = lit * 0.8;
      g.drawImage(a.warm, px * S - 20, py * S - 20, 40, 40);
      g.fillStyle = "#fff6b0";
      g.fillRect(Math.round(px) * S, Math.round(py) * S, S, S);
    }
    // a glow round every light he sends out
    const glow = (img: HTMLCanvasElement, x: number, y: number, size: number, alpha: number) => {
      const X2 = (x - cx) * S, Y2 = (y - cy) * S;
      if (X2 < -size || X2 > VIEW.w * S + size || Y2 < -size || Y2 > VIEW.h * S + size) return;
      g.globalAlpha = alpha;
      g.drawImage(img, X2 - size / 2, Y2 - size / 2, size, size);
    };
    for (const b of this.beacons) if (b.lit || !b.rest) glow(a.warm, b.x, b.y - (b.lit ? 34 : 16), b.lit ? 460 : 130, b.lit ? 0.6 * Math.min(1, b.lit) : 0.4 + 0.15 * Math.sin(this.time * 3 + b.x));
    for (const s of this.snacks) glow(a.pink, s.x, s.y - 8, 90, 0.5);
    const gold = this.isGold("orbit");
    for (const o of this.orbitSpots()) glow(a.warm, o.x, o.y, gold ? 110 : 80, 0.75);
    for (const s of this.shots) {
      if (s.kind === "dart") glow(a.cool, s.x, s.y, 70, 0.8);
      else if (s.kind === "note") glow(a.pink, s.x, s.y, 70, 0.6);
      else if (s.kind === "star") glow(a.warm, s.x, s.y, 90, 0.7);
      else glow(a.pink, s.x, s.y, 50, 0.6);
    }
    for (const e of this.embers) glow(a.fire, e.x, e.y - 3, e.r * S * 3, 0.45 * Math.min(1, (e.life - e.t) / 0.5));
    for (const r of this.rockets) if (r.t >= 0) {
      const t = r.t / r.dur;
      glow(a.warm, r.x0 + (r.x1 - r.x0) * t, r.y0 + (r.y1 - r.y0) * t - Math.sin(t * Math.PI) * (r.small ? 10 : 34), 60, 0.8);
    }
    for (const b of this.bolts) for (let i = 0; i < b.pts.length; i += 2) glow(a.pink, b.pts[i].x, b.pts[i].y, 60, 0.5 * (1 - b.t / 0.28));
    for (const p of this.pulses) if (p.t > 0) glow(a.cool, p.x, p.y, p.r * S * 2.4 * Math.min(1, p.t / 0.3), 0.4 * (1 - p.t / 0.45));
    g.restore();
  }

  /** His build, top left under the hearts: each light power and boost he carries, with its level. */
  private drawBuild(g: CanvasRenderingContext2D): void {
    const owned = UP_LIST.filter((u) => this.run.ups[u] > 0);
    if (!owned.length) return;
    const size = 64, step = 74;
    let x = 30;
    const y = 122;
    g.save();
    g.imageSmoothingEnabled = false;
    owned.forEach((u, i) => {
      if (i > 0 && isWeapon(owned[i - 1]) && !isWeapon(u)) x += 22;
      const gold = isWeapon(u) && this.isGold(u);
      g.fillStyle = gold ? "rgba(120,80,10,0.8)" : "rgba(14,10,30,0.6)";
      g.beginPath();
      g.roundRect(x - 4, y - 4, size + 8, size + 22, 12);
      g.fill();
      if (gold) { g.strokeStyle = "#ffd36a"; g.lineWidth = 3; g.stroke(); }
      g.drawImage(this.c.art.icons[u], x, y, size, size);
      // a pip for each level
      const L = this.run.ups[u], max = UPS[u].max, pw = (size - (max - 1) * 3) / max;
      for (let k = 0; k < max; k++) {
        g.fillStyle = k < L ? (gold ? "#ffe9a0" : "#ffd36a") : "rgba(255,255,255,0.18)";
        g.fillRect(x + k * (pw + 3), y + size + 6, pw, 7);
      }
      x += step;
    });
    g.restore();
  }

  /** The B flash, bottom left: a lantern that fills as it charges. */
  private drawFlashMeter(g: CanvasRenderingContext2D): void {
    const lv = this.run.ups.burst, total = FLARE.cool - 1.6 * lv, k = 1 - this.flareCd / total;
    const x = 90, y = 990, r = 46;
    g.save();
    g.fillStyle = "rgba(14,10,30,0.6)";
    g.beginPath();
    g.arc(x, y, r + 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = k >= 1 ? "#ffd36a" : "rgba(255,211,106,0.55)";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(k, 0, 1));
    g.stroke();
    g.fillStyle = k >= 1 ? "#fff4d0" : "rgba(255,244,208,0.5)";
    g.font = `700 44px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("B", x, y + 2);
    if (k >= 1) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.3 + 0.2 * Math.sin(this.time * 5);
      g.drawImage(this.c.art.warm, x - 90, y - 90, 180, 180);
    }
    g.restore();
  }

  /** Motes towards the next power, along the bottom. */
  private drawXpBar(g: CanvasRenderingContext2D): void {
    const k = clamp(this.run.xp / need(this.run.lvl), 0, 1);
    const x0 = 180, x1 = 1740, y = 1028, h = 22;
    g.save();
    g.fillStyle = "rgba(14,10,30,0.65)";
    g.beginPath();
    g.roundRect(x0 - 6, y - 6, x1 - x0 + 12, h + 12, 16);
    g.fill();
    const grad = g.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, "#5fb4ff");
    grad.addColorStop(1, "#ffe08a");
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(x0, y, Math.max(h, (x1 - x0) * k), h, 11);
    g.fill();
    g.fillStyle = "#fff4d0";
    g.font = `700 30px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(`Power ${this.run.lvl + 1}`, x1 + 2, y - 26);
    g.restore();
  }

  private drawTimer(g: CanvasRenderingContext2D): void {
    g.save();
    g.font = `700 54px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    g.lineWidth = 8;
    g.strokeStyle = "rgba(14,10,30,0.8)";
    const text = clock(Math.floor(this.t)) + (this.best ? `   ·   best ${clock(this.best)}` : "");
    g.strokeText(text, 960, 150);
    g.fillStyle = "#fff4d0";
    g.fillText(text, 960, 150);
    g.restore();
  }

  private drawBanner(g: CanvasRenderingContext2D): void {
    const t = this.banner.t;
    if (t < 0 || t > 2.6) return;
    const a = Math.min(1, t / 0.25) * Math.min(1, (2.6 - t) / 0.5);
    g.save();
    g.globalAlpha = a;
    g.font = `700 92px "Cinzel Variable", Georgia, serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 12;
    g.strokeStyle = "rgba(14,10,30,0.85)";
    const y = 330 - (1 - Math.min(1, t / 0.3)) * 30;
    g.strokeText(this.banner.text, 960, y);
    g.fillStyle = "#fff4d0";
    g.fillText(this.banner.text, 960, y);
    g.restore();
  }

  /** Three power cards, each a picture with its name and a line saying what it does. */
  private drawChoice(g: CanvasRenderingContext2D): void {
    const ch = this.choice!, a = this.c.art;
    const appear = Math.min(1, ch.t / 0.25);
    g.save();
    g.fillStyle = `rgba(10,6,24,${0.6 * appear})`;
    g.fillRect(0, 0, VIEW.w * S, VIEW.h * S);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 70px "Cinzel Variable", Georgia, serif`;
    g.fillStyle = "#fff4d0";
    g.globalAlpha = appear;
    g.fillText("Pick a new power!", 960, 150);
    const n = ch.options.length, w = 460, h = 600, gap = 50, x0 = 960 - (n * w + (n - 1) * gap) / 2;
    ch.options.forEach((card, i) => {
      const id = card.id, gold = !!card.gold;
      const on = i === ch.at;
      const x = x0 + i * (w + gap), y = 250 + (1 - appear) * 60 - (on ? 14 : 0);
      g.save();
      g.globalAlpha = appear;
      g.fillStyle = gold ? (on ? "rgba(120,82,16,0.97)" : "rgba(84,58,14,0.94)") : on ? "rgba(58,40,22,0.96)" : "rgba(30,22,40,0.92)";
      g.strokeStyle = on || gold ? "#ffd36a" : "rgba(255,230,180,0.35)";
      g.lineWidth = on ? 8 : 3;
      if (on) { g.shadowColor = "rgba(255,200,90,0.8)"; g.shadowBlur = 40; }
      g.beginPath();
      g.roundRect(x, y, w, h, 28);
      g.fill();
      g.shadowBlur = 0;
      g.stroke();
      // the picture, with a glow
      const icon = a.icons[id], s = 210, ix = x + w / 2, iy = y + 160;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = appear * (on ? 0.6 : 0.3);
      g.drawImage(gold ? a.warm : id !== "cake" && isWeapon(id) ? a.cool : a.warm, ix - 170, iy - 170, 340, 340);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = appear;
      const pixel = icon.width <= 64;
      g.imageSmoothingEnabled = !pixel;
      const k = s / Math.max(icon.width, icon.height) * (pixel ? 0.8 : 1);
      g.drawImage(icon, ix - (icon.width * k) / 2, iy - (icon.height * k) / 2 + (on ? Math.sin(this.time * 4) * 6 : 0), icon.width * k, icon.height * k);
      // name, what kind it is, and words
      const name = id === "cake" ? CAKE.name : gold ? EVOS[id as Weapon].name : UPS[id].name;
      g.fillStyle = on || gold ? "#ffe9a8" : "#f4e6c8";
      g.font = `700 ${name.length > 14 ? 40 : 46}px "Cinzel Variable", Georgia, serif`;
      g.fillText(name, ix, y + 335);
      g.font = `600 30px "Alegreya Variable", Georgia, serif`;
      g.fillStyle = gold ? "#ffd36a" : "rgba(255,230,180,0.7)";
      const lv = id === "cake" ? 0 : this.run.ups[id];
      const kind = id === "cake" ? "A treat" : gold ? "Gold power!" : isWeapon(id) ? "Light power" : "Boost";
      g.fillText(id === "cake" || gold ? kind : lv ? `${kind} · level ${lv + 1}` : `${kind} · new!`, ix, y + 385);
      g.font = `500 34px "Alegreya Variable", Georgia, serif`;
      g.fillStyle = "#fff8ec";
      const words = id === "cake" ? CAKE.text : gold ? EVOS[id as Weapon].text : (lv === 0 && UPS[id].first) || UPS[id].text;
      wrap(g, words, w - 60).forEach((line, k2) => g.fillText(line, ix, y + 440 + k2 * 42));
      // a light power says which boost turns it gold, so a build can be planned
      if (id !== "cake" && !gold && isWeapon(id)) {
        g.font = `italic 500 28px "Alegreya Variable", Georgia, serif`;
        g.fillStyle = "rgba(255,211,106,0.85)";
        g.fillText(`Turns gold with ${UPS[EVOS[id].needs].name}`, ix, y + h - 34);
      }
      g.restore();
    });
    g.globalAlpha = appear;
    g.font = `600 36px "Alegreya Variable", Georgia, serif`;
    g.fillStyle = "rgba(255,244,208,0.85)";
    g.fillText("◀ ▶ choose     A take it", 960, 950);
    g.restore();
  }
}

// --- helpers -------------------------------------------------------------------------------------------------------

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The place for a night, grown now unless it's the one already there. */
function placeFor(art: Art, i: number): Place {
  if (art.place?.i === i) return art.place;
  const map = new HoldMap(PLACES[i]), forest = growForest(map, art.forest), g = forest.ground.getContext("2d")!, { x: cx, y: cy } = map.start;
  // the old rune circle where he starts
  g.fillStyle = "#c9b77c";
  for (let a = 0; a < Math.PI * 2; a += 0.012) {
    g.fillRect(Math.round(cx + Math.cos(a) * 46), Math.round(cy + Math.sin(a) * 26), 1, 1);
    g.fillRect(Math.round(cx + Math.cos(a) * 38), Math.round(cy + Math.sin(a) * 21), 1, 1);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 42), y = Math.round(cy + Math.sin(a) * 23.5);
    g.fillRect(x - 1, y - 1, 3, 1);
    g.fillRect(x, y - 2, 1, 3);
  }
  return (art.place = { i, map, flow: new Flow(map), forest });
}

/** One frame of a pixel effect sheet, for a power's picture. */
function frameOf(sheet: Img | undefined, name: "gem" | FxName, f = 0): HTMLCanvasElement {
  const c = canvas(32, 32);
  if (!sheet) return c;
  if (name === "gem") { c.getContext("2d")!.drawImage(sheet as CanvasImageSource, 0, 0); return c; }
  const { w, h } = FX[name as FxName];
  const out = canvas(w, h);
  out.getContext("2d")!.drawImage(sheet as CanvasImageSource, f * w, 0, w, h, 0, 0, w, h);
  return out;
}

/** A critter's frame recoloured icy blue (kept, so each frame is made once). */
const ICY = new WeakMap<Img, HTMLCanvasElement>();
function icyFrame(img: Img): HTMLCanvasElement {
  let c = ICY.get(img);
  if (c) return c;
  c = canvas(img.width, img.height);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img as CanvasImageSource, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    // keep the light and dark, swap the colour for a frosty blue ramp
    const l = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255, k = 0.35 + l * 0.65;
    px[i] = Math.round(30 + 225 * k * k);
    px[i + 1] = Math.round(80 + 175 * k);
    px[i + 2] = Math.round(150 + 105 * k);
  }
  g.putImageData(d, 0, 0);
  ICY.set(img, c);
  return c;
}

/** A family picture from the top of the head to the waist, fading out at the bottom, so the face shows big. */
function bust(img: Img, part = 0.5): HTMLCanvasElement {
  const W = img.width, H = img.height, k = 4;
  // find the figure from a quarter-size copy
  const small = canvas(Math.ceil(W / k), Math.ceil(H / k)), sg = small.getContext("2d", { willReadFrequently: true })!;
  sg.drawImage(img as CanvasImageSource, 0, 0, small.width, small.height);
  const px = sg.getImageData(0, 0, small.width, small.height).data;
  let top = small.height, bottom = 0;
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++)
      if (px[(y * small.width + x) * 4 + 3] > 40) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  if (bottom <= top) return img as HTMLCanvasElement;
  const y0 = Math.max(0, top * k - 20), y1 = Math.min(H, Math.round((top + (bottom - top) * part) * k));
  let x0 = small.width, x1 = 0;
  for (let y = Math.floor(y0 / k); y < y1 / k; y++)
    for (let x = 0; x < small.width; x++)
      if (px[(y * small.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const cx0 = Math.max(0, x0 * k - 20), cx1 = Math.min(W, x1 * k + 20);
  const out = canvas(cx1 - cx0, y1 - y0), og = out.getContext("2d")!;
  og.drawImage(img as CanvasImageSource, cx0, y0, out.width, out.height, 0, 0, out.width, out.height);
  og.globalCompositeOperation = "destination-out";
  const fade = og.createLinearGradient(0, out.height * 0.78, 0, out.height);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  og.fillStyle = fade;
  og.fillRect(0, out.height * 0.78, out.width, out.height * 0.22);
  return out;
}

/** Ryan's truck is drawn 1:1 like the other pixel art; the little stand-in truck (20 px) three times as big. */
const truckScale = (img: Img) => (img.width < 40 ? 3 : 1);

/** A smaller copy of a picture for an icon: smoothed down, then made crisp again, in a square canvas. */
function shrink(img: Img, size: number): HTMLCanvasElement {
  const c = canvas(size, size), g = c.getContext("2d", { willReadFrequently: true })!, h = Math.round((img.height * size) / img.width);
  g.imageSmoothingQuality = "high";
  g.drawImage(img as CanvasImageSource, 0, Math.round((size - h) / 2), size, h);
  return outlined(c, [20, 20, 30]);
}

/** Logan's toy dump truck, in pixels (20 x 13): stands in when Ryan's truck picture is missing. */
function toyTruck(): HTMLCanvasElement {
  const c = canvas(20, 13), g = c.getContext("2d")!;
  const r = (col: string, x: number, y: number, w: number, h: number) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  r("#c9851c", 1, 2, 11, 6); // the dump bed
  r("#f2b632", 2, 3, 9, 4);
  r("#d23b2a", 12, 1, 6, 7); // the cab
  r("#ff6a4a", 13, 2, 4, 2);
  r("#bfe6ff", 14, 2, 3, 2); // window
  r("#7a2a1e", 0, 8, 20, 2); // chassis
  for (const x of [3, 14]) { r("#2a2430", x, 9, 4, 4); r("#a8a2b0", x + 1, 10, 2, 2); }
  r("#fff3a0", 18, 5, 2, 2); // headlight
  return c;
}

/** Uncle Ryan's picture: a leafy oak in the item icons' style, drawn pixel by pixel (the icon set has no such tree). */
function oakTree(): HTMLCanvasElement {
  const W = 32, c = canvas(W, W), g = c.getContext("2d", { willReadFrequently: true })!;
  const px = (col: string, x: number, y: number) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  // the trunk, flaring at the roots
  for (let y = 17; y < 30; y++) {
    const w = y < 26 ? 2 : y < 28 ? 3 : 4;
    for (let x = 16 - w; x < 16 + w; x++) px(x === 16 - w || x === 15 + w ? "#4a2e1c" : x === 17 - w ? "#96663a" : "#764c2a", x, y);
  }
  for (let x = 11; x < 22; x++) px("#4a2e1c", x, 30);
  // leafy clumps, back to front, each lit from the upper left with a dark rim
  const clumps = [[12, 8, 5.5], [20, 8, 5.5], [16, 10, 6], [8.5, 15, 5.5], [23.5, 15, 5.5], [16, 16, 6.5]];
  for (const [cx, cy, r] of clumps) {
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      if (d > r) continue;
      const e = Math.hypot(dx + r * 0.4, dy + r * 0.45) / r;
      px(d > r - 1 ? "#2e6828" : e < 0.35 ? "#b2de6e" : e < 0.75 ? "#7abe46" : e < 1.15 ? "#4c9634" : "#2e6828", x, y);
    }
  }
  return outlined(c, [28, 40, 24]);
}

/** Pixel art made solid (no soft edges, no stray single pixels) with a 1 px dark outline, like the item icons. */
function outlined(c: HTMLCanvasElement, [r, gr, b]: [number, number, number]): HTMLCanvasElement {
  const W = c.width, H = c.height, g = c.getContext("2d")!, img = g.getImageData(0, 0, W, H), a = img.data;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 90;
  const keep = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    keep[y * W + x] = on(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1)) ? 1 : 0;
  }
  const kept = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && keep[y * W + x] === 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (kept(x, y)) a[i + 3] = 255;
    else if (kept(x + 1, y) || kept(x - 1, y) || kept(x, y + 1) || kept(x, y - 1)) { a[i] = r; a[i + 1] = gr; a[i + 2] = b; a[i + 3] = 255; }
    else a[i + 3] = 0;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** A little clock face for the HUD. */
function clockIcon(): string {
  const c = canvas(80, 80), g = c.getContext("2d")!;
  g.fillStyle = "#fff4d0";
  g.strokeStyle = "#8a6a2a";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(40, 40, 30, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(40, 40);
  g.lineTo(40, 20);
  g.moveTo(40, 40);
  g.lineTo(54, 46);
  g.stroke();
  return c.toDataURL();
}

export const holdLight: MinigameDef<Art> = {
  id: "hold_light",
  title: "Hold the Light",
  place: "The Skybridge · Bedimurk",
  levels: WAVES.length + 1,
  storyLevels: STORY_WAVES,
  touchPad: "stick",
  levelName: (i) => (i < WAVES.length ? `Wave ${i + 1}` : "Endless"),
  goal: (i) => WAVES[i]?.goal ?? "How long can you hold the light? The shadows never stop coming. Beat your best time!",
  hint: () => "Keep moving and run round the critters, not through them. When they crowd in, press B for a big flash! When a glowing picture shows up on the grass, run over it: the family comes to help. Run past a beacon stone to light it!",
  controls: () => [
    ["◀ ▶ ▲ ▼", "run (your light shines by itself)"],
    ["B", "Beacon flash, when it's charged"],
    ["◀ ▶ + A", "pick a new power"],
  ],
  doneText: "The shadows are gone. The light holds!",
  music: ["bedimurk", "game_hold_light_2", "game_vine_blaster_2"],
  sounds: ["htl_mote", "htl_mote2", "htl_levelup", "htl_pop", "htl_upgrade", "htl_bump", "htl_wave", "htl_heart", "htl_shine", "htl_swing", ...HELPER_LIST.map(shoutOf)],

  async load(image) {
    const [heroes, fx, hfx, foes, forest, pickups, iconSheet, bigTruck, small, gold, heart, snacks, ...faces] = await Promise.all([
      loadHeroes(image),
      loadFx(image),
      loadHoldFx(image),
      loadHoldFoes(image),
      loadForest(image),
      loadPickups(image),
      image("minigames/fx/pixel_icons"),
      image("minigames/hold_light/pixel_truck"),
      image("minigames/hold_light/pixel_gem_small"),
      image("minigames/hold_light/pixel_gem_gold"),
      image("minigames/hold_light/pixel_heart"),
      Promise.all(SNACKS.map((n) => image(`minigames/hold_light/pixel_snack_${n}`))),
      ...HELPER_LIST.map((h) => (HELPERS[h].sprite ? image(HELPERS[h].sprite!) : Promise.resolve(null))),
    ]);
    const family: Art["family"] = {};
    // Logan is a toddler, with a bigger head for his height: a little more of him reaches his waist
    HELPER_LIST.forEach((h, i) => { if (faces[i]) family[h] = bust(faces[i]!, h === "logan" ? 0.62 : 0.5); });
    // each power's picture from the 32 px item icon set; without the sheet, the shared pickup pictures stand in
    const cell = ([col, row]: [number, number]): Img => {
      const c = canvas(32, 32);
      c.getContext("2d")!.drawImage(iconSheet as CanvasImageSource, col * 32, row * 32, 32, 32, 0, 0, 32, 32);
      return c;
    };
    const stand: Img[] = [pickups.ward, pickups.quickfire, pickups.twin, pickups.flare_shard, pickups.featherleaf, pickups.beacon_ward].filter(Boolean);
    const icons = Object.fromEntries(
      [...UP_LIST.map((u, i) => [u, iconSheet ? cell(UPS[u].icon) : stand[i % stand.length] ?? frameOf(fx.gem, "gem")]), ["cake", iconSheet ? cell(CAKE.icon) : frameOf(fx.heart, "heart", 12)]],
    ) as Record<UpId | "cake", Img>;
    const helpIcons = Object.fromEntries(
      HELPER_LIST.map((h) => {
        const ic = HELPERS[h].icon;
        if (ic === "truck") return [h, bigTruck ? shrink(bigTruck, 32) : toyTruck()];
        if (ic === "oak") return [h, oakTree()];
        if (ic === "notes") {
          // two beamed notes and a treble clef, from one frame of the Crystal Song's notes effect
          const c = canvas(32, 32), g = c.getContext("2d")!;
          if (fx.notes) g.drawImage(fx.notes as CanvasImageSource, 8 * 64 + 16, 2, 28, 30, 2, 1, 28, 30);
          return [h, outlined(c, [74, 38, 16])];
        }
        return [h, iconSheet ? cell(ic) : frameOf(fx.gem, "gem")];
      }),
    ) as Record<Helper, Img>;
    let stone: HTMLCanvasElement | null = null;
    if (iconSheet) {
      stone = canvas(16, 16);
      const sg = stone.getContext("2d")!;
      sg.imageSmoothingQuality = "high";
      sg.drawImage(cell([1, 19]) as CanvasImageSource, 0, 0, 16, 16);
    }
    return {
      heroes,
      fx,
      hfx,
      foes,
      forest,
      place: null,
      gems: { small, gold, heart },
      snacks: snacks.filter((i): i is Img => !!i),
      pickups,
      icons,
      warm: softLight("rgba(255,200,120,0.85)", 128),
      cool: softLight("rgba(170,215,255,0.85)", 128),
      pink: softLight("rgba(230,150,255,0.85)", 128),
      fire: softLight("rgba(255,140,60,0.85)", 128),
      puff: softLight("rgba(30,16,54,0.9)", 128),
      clock: clockIcon(),
      family,
      helpIcons,
      truck: bigTruck ?? toyTruck(),
      stone,
      run: { start: null, end: null },
    };
  },

  level: (context) => new HoldLight(context),
};

/** The tables the power lab page (htl-lab.html) lays out; the game itself doesn't use this. */
export const holdLightLab = { ENDLESS, WEAPONS, BOOSTS, UPS, EVOS, CAKE, HELPERS, HELPER_LIST, KIND_LIST, freshRun, copyRun };
