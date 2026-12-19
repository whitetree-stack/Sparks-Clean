// Preview stage for every story figure (npm run dev, then open /figure-preview.html; `npm run build:figures` for the
// web). Needs each character's cut sheets in assets/images/creatures (drops/creatures, then npm run creatures).
//
// One character at a time, or everyone in a row at their cast heights. Faces and stances can be picked apart, the
// mouth can chatter as if a voice were playing, and a stand-in listener shows the lowered-eyes heads.
//
// The web copy can carry its pictures packed and shrunk: images/atlas.json lists, per set (`<who>_heads`, ...), one
// picture images/atlas/<set>.webp, how much it was shrunk (`k`) and where each piece sits in it. The measurements are
// shrunk to match (`shrink`), so the rig draws the same figure from smaller pictures.
import { FigureRig, type Emotion, type FigureDef, type Vec } from "./figure";
import { figureDefs, loadFigure } from "./figureDef";
import type { Img } from "./spider";
import cast from "virtual:story-cast";

const W = 1920, H = 1080;
const canvas = document.getElementById("stage") as HTMLCanvasElement;
const g = canvas.getContext("2d")!;
let view = { s: 1, x: 0, y: 0 };
function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  const s = Math.min(canvas.width / W, canvas.height / H);
  view = { s, x: (canvas.width - W * s) / 2, y: (canvas.height - H * s) / 2 };
}
addEventListener("resize", fit); fit();

// --- pictures --------------------------------------------------------------------------------------------------------

type Atlas = Record<string, { k: number; cells: Record<string, [number, number, number, number]> }>;
let atlas: Atlas | null = null;
const sheets = new Map<string, Promise<HTMLImageElement | null>>();
const picture = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
});

/** A cut piece, `creatures/<set>/<part>`: from the packed sheet when there is one, else its own picture. */
async function image(name: string): Promise<Img | null> {
  const [, set, part] = name.split("/");
  const cell = atlas?.[set]?.cells[part];
  if (!atlas) return picture(`images/${name}.png`);
  if (!cell) return null;
  if (!sheets.has(set)) sheets.set(set, picture(`images/atlas/${set}.webp`));
  const sheet = await sheets.get(set)!;
  if (!sheet) return null;
  const c = document.createElement("canvas");
  [c.width, c.height] = [cell[2], cell[3]];
  c.getContext("2d")!.drawImage(sheet, cell[0], cell[1], cell[2], cell[3], 0, 0, cell[2], cell[3]);
  return c;
}

/** The measurements for pictures shrunk by `kb` (bodies), `kh` (heads) and `kd` (lowered heads). */
function shrink(def: FigureDef, kb: number, kh: number, kd: number): FigureDef {
  const p = (v: Vec, k: number) => ({ x: v.x * k, y: v.y * k });
  return {
    ...def,
    bodies: Object.fromEntries(Object.entries(def.bodies).map(([s, b]) => [s, {
      ...b!, foot: p(b!.foot, kb), neck: p(b!.neck, kb), scale: (b!.scale ?? 1) / kb, front: b!.front?.map((v) => p(v, kb)),
    }])),
    head: { scale: def.head.scale / kh, neck: p(def.head.neck, kh), eyes: p(def.head.eyes, kh) },
    hair: def.hair && { ...def.hair, behind: def.hair.behind.map((v) => p(v, kh)), behindDown: def.hair.behindDown?.map((v) => p(v, kd)) },
    headDown: def.headDown ? { scale: def.headDown.scale / kd, neck: p(def.headDown.neck, kd) } : kd !== kh ? { scale: def.head.scale / kd, neck: p(def.head.neck, kd) } : undefined,
  };
}

// --- the cast --------------------------------------------------------------------------------------------------------

/** Everyone with a figure, in the order of the picker, and the outfit shown. */
const PEOPLE: [string, string][] = [["tristan", "armor"], ["henry", "armor"], ["pipwick", "everyday"], ["mom", "everyday"],
  ["dad", "everyday"], ["gmom", "everyday"], ["kayla", "everyday"], ["ryan", "everyday"], ["logan", "everyday"], ["bedimurk", "robe"]];
const people = cast;
const heightOf = (who: string) => people[who]?.height ?? 1;
type Person = { who: string; name: string; rig: FigureRig; def: FigureDef; mouth: { open: boolean; next: number; pause: number } };
const everyone: Person[] = [];

/** Stand-in listeners for one character alone: whose eyes he looks at, by cast height. */
const LISTENERS = ["", "tristan", "henry", "logan", "dad"];
const state = { auto: false, slow: false, autoAt: 0, autoIdx: 0, listener: "", pick: "all", flip: false, talk: false, hold: true, bones: false, face: "neutral" as Emotion, pose: -1 };

/** The people on stage now. */
const shown = () => (state.pick === "all" ? everyone : everyone.filter((p) => p.who === state.pick));

/** The tallest cast height on stage, so the row fits under the buttons. */
const TALLEST = Math.max(...PEOPLE.map(([who]) => heightOf(who)));

/** One alone stands left of the middle at a set size; everyone stands in a row at their cast heights, facing right. */
function layout() {
  const on = shown(), row = on.length > 1;
  for (const [i, p] of on.entries()) {
    p.rig.scale = (H * (row ? (0.56 * heightOf(p.who)) / TALLEST : 0.6)) / p.rig.tall;
    p.rig.at = { x: row ? W * (0.06 + (0.78 * i) / (on.length - 1)) : W * 0.42, y: H * 0.74 };
    p.rig.flip = state.flip;
    p.rig.talking = state.talk; p.rig.bones = state.bones; p.rig.hold = state.hold;
  }
}

// --- controls --------------------------------------------------------------------------------------------------------

const $ = (id: string) => document.getElementById(id)!;
function buttons(bar: HTMLElement, items: [string, string][], click: (key: string) => void) {
  bar.replaceChildren(...items.map(([key, label]) => {
    const b = document.createElement("button");
    b.dataset.key = key; b.textContent = label;
    b.onclick = () => click(key);
    return b;
  }));
}
const mark = (bar: HTMLElement, key: string) => bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.key === key));

/** The faces and stances of whoever is picked (everyone: the grown-ups' faces, and stances by number). */
function fillBars() {
  const one = everyone.find((p) => p.who === state.pick);
  const kit = (one ?? everyone.find((p) => p.who === "mom") ?? everyone[0]).def.kit;
  buttons($("faces"), kit.faces.map((f) => [f, f]), (f) => { state.auto = false; feel(f); sync(); });
  const stances = one ? one.def.kit.stances.filter((s) => one.def.bodies[s]) : ["1", "2", "3", "4", "5", "6"];
  buttons($("poses"), [["-1", "Pose: with the face"], ...stances.map((s, i) => [String(i), one ? s : `Pose ${s}`] as [string, string])], (k) => { pose(Number(k)); sync(); });
  mark($("faces"), state.face); mark($("poses"), String(state.pose));
}
function feel(f: Emotion) {
  state.face = f;
  for (const p of shown()) p.rig.feel(f);
  mark($("faces"), f);
}
function pose(i: number) {
  state.pose = i;
  for (const p of shown()) p.rig.pose(i < 0 ? null : p.def.kit.stances[i] ?? null);
  mark($("poses"), String(i));
}

const toolButtons = document.querySelectorAll<HTMLButtonElement>(".tools button");
function sync() {
  for (const b of toolButtons) {
    const c = b.dataset.cmd!;
    if (c === "look") {
      b.textContent = state.listener ? `Look at ${people[state.listener]?.name ?? state.listener}` : "Look: level";
      b.disabled = state.pick === "all";
    }
    b.classList.toggle("on", c === "auto" ? state.auto : c === "slow" ? state.slow : c === "talk" ? state.talk : c === "flip" ? state.flip
      : c === "hold" ? state.hold : c === "look" ? !!state.listener && state.pick !== "all" : c === "bones" ? state.bones : false);
  }
  mark($("people"), state.pick);
}
for (const b of toolButtons) b.onclick = () => {
  const c = b.dataset.cmd!;
  if (c === "auto") { state.auto = !state.auto; state.autoAt = 0; }
  if (c === "slow") state.slow = !state.slow;
  if (c === "talk") state.talk = !state.talk;
  if (c === "flip") state.flip = !state.flip;
  if (c === "hold") state.hold = !state.hold;
  if (c === "bones") state.bones = !state.bones;
  if (c === "look") state.listener = LISTENERS[(LISTENERS.indexOf(state.listener) + 1) % LISTENERS.length];
  layout(); sync();
};

function pick(who: string) {
  state.pick = who;
  if (who === "all") state.listener = "";
  for (const p of shown()) { p.rig.set(state.face); p.rig.lookAt = null; }
  fillBars(); pose(state.pose); layout(); sync();
}

// --- the stage -------------------------------------------------------------------------------------------------------

/** A warm stone hall behind them, so the art is judged against something like a room. */
function makeRoom() {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const r = c.getContext("2d")!;
  const sky = r.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2a2230"); sky.addColorStop(0.62, "#4a3a36"); sky.addColorStop(0.63, "#3a2e2a"); sky.addColorStop(1, "#1d1716");
  r.fillStyle = sky; r.fillRect(0, 0, W, H);
  const glow = r.createRadialGradient(W * 0.55, H * 0.3, 40, W * 0.55, H * 0.3, 900);
  glow.addColorStop(0, "rgba(255,190,120,0.35)"); glow.addColorStop(1, "rgba(255,190,120,0)");
  r.fillStyle = glow; r.fillRect(0, 0, W, H);
  r.strokeStyle = "rgba(0,0,0,0.18)"; r.lineWidth = 3;
  for (let y = 40; y < H * 0.62; y += 70) for (let x = (y / 70) % 2 ? -60 : 0; x < W; x += 140) r.strokeRect(x, y, 140, 70);
  return c;
}
const room = makeRoom();

/** Talking without a voice: syllables of 70-170 ms with short gaps, and a breath every couple of seconds. */
function chatter(p: Person, now: number) {
  const m = p.mouth;
  if (!state.talk) { p.rig.mouth = false; return; }
  if (now >= m.next) {
    m.pause -= 1;
    if (m.open || m.pause > 0) { m.open = !m.open; m.next = now + (m.open ? 0.07 + Math.random() * 0.1 : 0.05 + Math.random() * 0.08); }
    else { m.open = false; m.next = now + 0.35 + Math.random() * 0.3; m.pause = 8 + Math.floor(Math.random() * 10); }
  }
  p.rig.mouth = m.open;
}

let last = performance.now(), clock = 0;
function frame(now: number) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.slow) dt *= 0.25;
  clock += dt;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#000"; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(view.s, 0, 0, view.s, view.x, view.y);
  g.drawImage(room, 0, 0);
  const on = shown();
  if (state.auto && on.length) {
    state.autoAt -= dt;
    if (state.autoAt <= 0) {
      state.autoAt = 3.2;
      const kit = on[0].def.kit;
      state.autoIdx = (state.autoIdx + 1) % kit.faces.length;
      feel(kit.faces[state.autoIdx]);
    }
  }
  for (const p of on) {
    const r = p.rig;
    if (on.length === 1 && state.listener) {
      // The listener's eyes, a stage width away: as high as their cast height says, against his own eye height.
      const mine = r.at.y - r.eyes.y;
      const at = { x: r.at.x + W * 0.36 * (state.flip ? -1 : 1), y: r.at.y - (mine * heightOf(state.listener)) / heightOf(p.who) };
      r.lookAt = at;
      g.fillStyle = "rgba(255,230,180,0.18)"; g.beginPath(); g.arc(at.x, at.y, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,230,180,0.85)"; g.beginPath(); g.arc(at.x, at.y, 6, 0, Math.PI * 2); g.fill();
      g.font = "26px system-ui, sans-serif"; g.textAlign = "center";
      g.fillText(`${people[state.listener]?.name ?? state.listener}'s eyes`, at.x, at.y - 40);
    } else r.lookAt = null;
    chatter(p, clock);
    r.update(dt);
    // a soft contact shadow under the feet
    const sh = g.createRadialGradient(r.at.x, r.at.y, 4, r.at.x, r.at.y, 150);
    sh.addColorStop(0, "rgba(0,0,0,0.45)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    g.save(); g.translate(r.at.x, r.at.y); g.scale(1, 0.16); g.translate(-r.at.x, -r.at.y);
    g.fillStyle = sh; g.beginPath(); g.arc(r.at.x, r.at.y, 150, 0, Math.PI * 2); g.fill(); g.restore();
    r.draw(g);
    if (on.length > 1) {
      g.font = "600 22px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = "rgba(239,230,214,0.85)";
      g.fillText(p.name, r.at.x, r.at.y + 34);
    }
  }
  requestAnimationFrame(frame);
}

(async () => {
  atlas = await fetch("images/atlas.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const loaded = await Promise.all(PEOPLE.map(async ([who, outfit]) => {
    const def = figureDefs[`${who}_${outfit}`];
    if (!def) return null;
    const k = (set: string) => atlas?.[set]?.k ?? 1;
    const kb = k(`${who}_${outfit}_stances_1`), kh = k(`${who}_heads`), kd = atlas?.[`${who}_heads_down`] ? k(`${who}_heads_down`) : kh;
    const sized = shrink(def, kb, kh, kd);
    figureDefs[`${who}_${outfit}`] = sized;
    const made = await loadFigure(image, who, outfit);
    if (!made) return null;
    return { who, name: people[who]?.name ?? who, rig: new FigureRig(made.art, made.def), def: made.def, mouth: { open: false, next: 0, pause: 10 } };
  }));
  everyone.push(...loaded.filter((p): p is Person => !!p));
  if (!everyone.length) { $("loading").textContent = "No figures yet: their sheets are not cut."; return; }
  buttons($("people"), [["all", "Everyone"], ...everyone.map((p) => [p.who, p.name] as [string, string])], pick);
  document.body.classList.add("ready");
  pick("all");
  requestAnimationFrame(frame);
})();
