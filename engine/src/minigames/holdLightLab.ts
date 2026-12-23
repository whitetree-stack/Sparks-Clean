// The Hold the Light power lab (htl-lab.html, `npm run build:htl-lab`): the real game on a quiet sandbox wave, with a
// panel to turn every light power, boost and gold power up and down, call each family helper, send critters and flip
// through every card, so they can all be seen without playing a run.

import "@fontsource-variable/alegreya/wght.css";
import "@fontsource-variable/cinzel/wght.css";
import mediaManifest from "virtual:media-manifest";
import { MediaLibrary } from "../engine/media";
import { assetUrl, initAssets } from "../shell/assets";
import { loadImage, type Img } from "./framework/draw";
import { Input } from "./framework/input";
import { Sfx } from "./framework/sfx";
import { holdLight, holdLightLab as T } from "./games/holdLight";

type Who = "tristan" | "henry";
type Card = { id: string; gold?: boolean };
// The level's own fields, reached from outside: the lab steers the real game rather than a copy of it.
type Lab = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const SPEEDS = { pause: 0, slow: 0.25, half: 0.5, normal: 1 } as const;
const CRITTERS = { none: 0, some: 1, lots: 3 } as const;
const KIND_NAMES: Record<string, string> = { rat: "Rat", bat: "Bat", mite: "Mite", slime: "Spiked slime", flapper: "Flapper", biter: "Bush biter", zapper: "Zapper", imp: "Gust imp", pumpkin: "Pumpkin", skitter: "Skitter", goo: "Skull goo", mud: "Mudman", spirit: "Spirit", crab: "Crab", nest: "Nest", king: "Pumpkin King", mantis: "Mantis" };
/** Every card, in the order the card menu pages through them. */
const CARDS: Card[] = [...T.WEAPONS.map((id) => ({ id })), ...T.WEAPONS.map((id) => ({ id, gold: true })), ...T.BOOSTS.map((id) => ({ id })), { id: "cake" }];

const opts = {
  who: "tristan" as Who,
  wave: 0,
  speed: "normal" as keyof typeof SPEEDS,
  critters: "some" as keyof typeof CRITTERS,
  safe: true,
  pictures: false,
  sound: false,
};
let art: Lab;
let lv: Lab;
let run: Lab = T.freshRun();
let page = 0;
const input = new Input();
const sfx = new Sfx(() => (opts.sound ? 0.8 : 0));
const canvasEl = document.getElementById("game") as HTMLCanvasElement;
const g = canvasEl.getContext("2d")!;
let pointer: { x: number; y: number } | null = null;
canvasEl.addEventListener("pointerdown", (e) => { pointer = { x: e.clientX, y: e.clientY }; canvasEl.setPointerCapture(e.pointerId); });
canvasEl.addEventListener("pointermove", (e) => { if (pointer) pointer = { x: e.clientX, y: e.clientY }; });
for (const end of ["pointerup", "pointercancel"]) canvasEl.addEventListener(end, () => (pointer = null));
const panel = document.getElementById("panel")!;

// --- the level -------------------------------------------------------------------------------------------------------

/** A fresh sandbox wave with the current powers: no clock, no level-up cards, and helpers only when called. */
function makeLevel(): void {
  if (lv?.choice) closeCards(null);
  art.run.start = { level: opts.wave, state: T.copyRun(run) };
  lv = holdLight.level({ art, level: opts.wave, levels: 4, easy: false, player: opts.who, sfx, cleared: opts.wave });
  run = lv.run;
  lv.len = Infinity;
  lv.banner.t = -1;
  lv.helpT = opts.pictures ? 4 : Infinity;
  lv.offer = () => {};
  const spawn = lv.spawn.bind(lv);
  lv.spawn = (dt: number) => spawn(dt * CRITTERS[opts.critters]);
  fitHearts();
}

/** Hearts follow the Warm Heart boost, as they would in a run. */
function fitHearts(): void {
  lv.heartsMax = 6 + run.ups.heart;
  lv.hearts = lv.heartsMax;
}

function setLevel(id: string, n: number): void {
  const max = T.UPS[id as keyof typeof T.UPS].max;
  run.ups[id as keyof typeof run.ups] = Math.max(0, Math.min(max, n));
  if (n <= 0) run.gold = run.gold.filter((w: string) => w !== id);
  if (id === "heart") fitHearts();
  if (id === "guard") lv.guardT = 0;
  if (id === "burst") lv.flareCd = 0;
}

/** Gold needs the power at its top level and its partner boost, as in a run, so turning it on sets both. */
function setGold(w: string, on: boolean): void {
  run.gold = run.gold.filter((x: string) => x !== w);
  if (!on) return;
  const evo = T.EVOS[w as keyof typeof T.EVOS];
  run.ups[w as keyof typeof run.ups] = T.UPS[w as keyof typeof T.UPS].max;
  if (!run.ups[evo.needs]) setLevel(evo.needs, 1);
  run.gold.push(w);
  lv.bannerSay(evo.name + "!");
  lv.fx.play("flare", lv.x, lv.y - 14);
}

function callHelper(who: string): void {
  if (lv.cutIn || lv.choice) return;
  lv.helpItem = null;
  lv.cutIn = { who, t: 0, done: false };
  lv.invuln = Math.max(lv.invuln, 2.2);
}

/** A ring of one kind of critter closes in from all round. */
function sendCritters(kind?: string): void {
  const n = kind ? 10 : 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
    const k = kind ?? T.KIND_LIST[Math.floor(Math.random() * T.KIND_LIST.length)];
    lv.add(k, { x: lv.x + Math.cos(a) * 200, y: lv.y + Math.sin(a) * 135 });
  }
}

/** The card menu, paging through every card. The cards read a copy of the build with nothing at its top level, so
 *  each shows its level-up text rather than "level 6"; a card taken goes into the real build. */
function showCards(p: number): void {
  page = (p + Math.ceil(CARDS.length / 3)) % Math.ceil(CARDS.length / 3);
  const options = CARDS.slice(page * 3, page * 3 + 3);
  const shown = T.copyRun(run);
  for (const u of Object.keys(shown.ups) as (keyof typeof shown.ups)[]) shown.ups[u] = Math.min(shown.ups[u], T.UPS[u].max - 1);
  lv.run = shown;
  lv.choice = { options, at: options.length > 1 ? 1 : 0, t: lv.choice ? 1 : 0 };
}

function closeCards(took: Card | null): void {
  lv.choice = null;
  lv.run = run;
  if (!took || took.id === "cake") return;
  if (took.gold) setGold(took.id, true);
  else setLevel(took.id, run.ups[took.id] + 1);
}

// --- the loop --------------------------------------------------------------------------------------------------------

let last = performance.now();
let tick = 0;
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.poll();
  const was = lv.choice;
  if (pointer) {
    // dragging on the picture walks him towards the finger (he stays near the middle of the view)
    const r = canvasEl.getBoundingClientRect(), dx = pointer.x - (r.left + r.width / 2), dy = pointer.y - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy), k = m < r.width * 0.03 ? 0 : 1 / m;
    input.x = dx * k;
    input.y = dy * k;
  }
  if (SPEEDS[opts.speed] > 0 || lv.choice) lv.update(lv.choice ? dt : dt * SPEEDS[opts.speed], input);
  if (was && !lv.choice) {
    closeCards(was.options[was.at]);
    fitHearts();
    refresh();
  }
  if (opts.safe) {
    lv.hearts = lv.heartsMax;
    lv.lostT = -1;
    lv.state = "playing";
  }
  run.pending = 0;
  lv.draw(g, dt);
  if ((tick = (tick + 1) % 15) === 0) refresh();
  requestAnimationFrame(frame);
}

// --- the panel -------------------------------------------------------------------------------------------------------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function icon(img: Img | undefined): HTMLCanvasElement {
  const c = el("canvas", "icon");
  c.width = c.height = 32;
  if (img) c.getContext("2d")!.drawImage(img as CanvasImageSource, 0, 0, 32, 32);
  return c;
}

function button(text: string, onClick: () => void, cls = ""): HTMLButtonElement {
  const b = el("button", cls, text);
  b.addEventListener("click", () => {
    onClick();
    refresh();
    b.blur();
  });
  return b;
}

/** A row of buttons where one is chosen. */
function choices<K extends string>(label: string, values: Record<K, string>, get: () => K, set: (v: K) => void): HTMLElement {
  const row = el("div", "choices");
  row.append(el("span", "label", label));
  for (const k of Object.keys(values) as K[]) {
    const b = button(values[k], () => set(k));
    updaters.push(() => b.classList.toggle("on", get() === k));
    row.append(b);
  }
  return row;
}

const updaters: (() => void)[] = [];
function refresh(): void {
  for (const u of updaters) u();
}

function powerRow(id: string, weapon: boolean): HTMLElement {
  const up = T.UPS[id as keyof typeof T.UPS];
  const row = el("div", "power");
  const text = el("div", "text");
  const name = el("b", "", up.name), desc = el("small");
  text.append(name, desc);
  const lvl = el("span", "lvl");
  const steps = el("div", "steps");
  steps.append(button("−", () => setLevel(id, run.ups[id] - 1)), lvl, button("+", () => setLevel(id, run.ups[id] + 1)));
  row.append(icon(art.icons[id]), text, steps);
  let gold: HTMLButtonElement | null = null;
  if (weapon) {
    const evo = T.EVOS[id as keyof typeof T.EVOS];
    gold = button("Gold", () => setGold(id, !run.gold.includes(id)), "gold");
    gold.title = `${evo.name}: needs ${T.UPS[evo.needs].name}`;
    row.append(gold);
  }
  updaters.push(() => {
    const n = run.ups[id], isGold = run.gold.includes(id);
    lvl.textContent = `${n}/${up.max}`;
    row.classList.toggle("owned", n > 0);
    row.classList.toggle("golden", isGold);
    gold?.classList.toggle("on", isGold);
    if (weapon) {
      const evo = T.EVOS[id as keyof typeof T.EVOS];
      name.textContent = isGold ? `${evo.name} (gold ${up.name})` : up.name;
      desc.textContent = isGold ? evo.text : `${up.first ?? up.text} Gold with ${T.UPS[evo.needs].name}: ${evo.name}.`;
    } else desc.textContent = up.text;
  });
  return row;
}

function section(title: string, ...kids: (HTMLElement | string)[]): HTMLElement {
  const s = el("section");
  s.append(el("h2", "", title), ...kids);
  panel.append(s);
  return s;
}

function buildPanel(): void {
  panel.append(el("h1", "", "Hold the Light"), el("p", "intro", "The power lab. Turn any power up or down and watch it on the snow. Move with the arrow keys, WASD, a gamepad, or by holding down on the picture; K or B is the flash."));

  section(
    "Who",
    choices("", { tristan: "Tristan (Cutter)", henry: "Henry (lantern)" }, () => opts.who, (v) => { opts.who = v; makeLevel(); }),
    choices("Wave", { 0: "1", 1: "2", 2: "3", 3: "4", [T.ENDLESS]: "Endless" } as Record<string, string>, () => String(opts.wave), (v) => { opts.wave = Number(v); makeLevel(); }),
  );

  const all = el("div", "choices");
  all.append(
    button("Everything gold", () => {
      for (const b of T.BOOSTS) setLevel(b, T.UPS[b].max);
      for (const w of T.WEAPONS) setGold(w, true);
      lv.banner.t = -1;
    }),
    button("Every power at 1", () => { for (const u of [...T.WEAPONS, ...T.BOOSTS]) setLevel(u, 1); run.gold = []; }),
    button("Clear all", () => { for (const u of [...T.WEAPONS, ...T.BOOSTS]) setLevel(u, 0); run.gold = []; }),
  );
  section("Light powers", el("p", "note", "A run holds 4 light powers and 5 boosts; here you can have them all. Gold needs the power at 5 and its partner boost, so Gold sets both."), all, ...T.WEAPONS.map((w) => powerRow(w, true)));
  section("Boosts", ...T.BOOSTS.map((b) => powerRow(b, false)));

  const fam = el("div", "family");
  for (const who of T.HELPER_LIST) {
    const h = T.HELPERS[who];
    const b = button("", () => callHelper(who), "helper");
    b.append(icon(art.helpIcons[who]), el("span", "", h.name));
    b.title = `“${h.line}”`;
    fam.append(b);
  }
  const pics = el("label", "check");
  const box = el("input");
  box.type = "checkbox";
  box.addEventListener("change", () => { opts.pictures = box.checked; lv.helpT = opts.pictures ? 2 : Infinity; });
  pics.append(box, " Drop their pictures on the snow too (one every 38 s, as in a run)");
  section("Family helpers", el("p", "note", "Each button calls that helper straight away."), fam, pics);

  const kinds = el("div", "choices");
  for (const k of T.KIND_LIST) kinds.append(button(KIND_NAMES[k] ?? k, () => sendCritters(k)));
  section(
    "Critters",
    choices("Coming in", { none: "None", some: "Some", lots: "Lots" }, () => opts.critters, (v) => (opts.critters = v)),
    kinds,
    button("Send a crowd of all kinds", () => sendCritters(), "wide"),
    button("Clear the critters", () => { lv.foes.length = 0; }, "wide"),
  );

  const cards = el("div", "choices");
  const pageLabel = el("span", "label");
  updaters.push(() => (pageLabel.textContent = lv.choice ? `${page + 1} of ${Math.ceil(CARDS.length / 3)}` : ""));
  cards.append(
    button("Show the cards", () => showCards(lv.choice ? page : 0)),
    button("◀", () => showCards(page - 1)),
    button("▶", () => showCards(page + 1)),
    button("Close", () => { if (lv.choice) closeCards(null); }),
    pageLabel,
  );
  section("Cards", el("p", "note", "Pages through every card: light powers, gold powers, boosts and Carrot Cake. Left/right picks one, A (space) takes it into the build."), cards);

  const safe = el("label", "check");
  const sbox = el("input");
  sbox.type = "checkbox";
  sbox.checked = opts.safe;
  sbox.addEventListener("change", () => (opts.safe = sbox.checked));
  safe.append(sbox, " Hearts never run out");
  const snd = el("label", "check");
  const nbox = el("input");
  nbox.type = "checkbox";
  nbox.addEventListener("change", () => (opts.sound = nbox.checked));
  snd.append(nbox, " Sound (the simple stand-in chimes)");
  section(
    "Play",
    choices("Speed", { pause: "Pause", slow: "¼", half: "½", normal: "Normal" }, () => opts.speed, (v) => (opts.speed = v)),
    button("Flash (B)", () => { lv.flareCd = 0; lv.flare(); }, "wide"),
    safe,
    snd,
  );
}

// --- start -----------------------------------------------------------------------------------------------------------

async function start(): Promise<void> {
  await initAssets();
  const media = new MediaLibrary(mediaManifest, true);
  const url = (name: string) => {
    const p = media.image(name);
    return p ? assetUrl(p) : null;
  };
  art = await holdLight.load((n) => loadImage(url(n)));
  await document.fonts.ready;
  // a sandbox start: a few powers on so there is something to see straight away
  run.ups.orbit = 2;
  run.ups.darts = 1;
  makeLevel();
  buildPanel();
  refresh();
  document.getElementById("loading")!.remove();
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
}

const style = document.createElement("style");
style.textContent = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0b0a18; color: #efe6cf; font: 16px/1.35 "Alegreya Variable", Georgia, serif; }
  #lab { display: grid; grid-template-columns: minmax(0, 1fr) 420px; height: 100vh; }
  #view { position: relative; display: flex; align-items: center; justify-content: center; background: #000; min-width: 0; }
  #game { width: 100%; touch-action: none; max-height: 100vh; aspect-ratio: 16 / 9; object-fit: contain; display: block; }
  #loading { position: absolute; font: 600 22px "Cinzel Variable", serif; color: #fff4d0; }
  #panel { overflow-y: auto; padding: 18px 16px 40px; background: linear-gradient(#17142c, #100e20); border-left: 1px solid #3a3360; }
  h1 { font: 700 28px "Cinzel Variable", serif; color: #ffd98a; margin: 0 0 4px; }
  h2 { font: 700 17px "Cinzel Variable", serif; color: #ffd98a; margin: 0 0 8px; letter-spacing: .03em; }
  .intro, .note { margin: 0 0 10px; color: #b9b0d6; font-size: 15px; }
  section { margin-top: 18px; padding-top: 14px; border-top: 1px solid #2c2650; }
  button { font: 600 15px "Alegreya Variable", Georgia, serif; color: #efe6cf; background: #2a2450; border: 1px solid #4a4180; border-radius: 6px; padding: 5px 10px; cursor: pointer; }
  button:hover { background: #3a3270; }
  button.on { background: #ffd98a; color: #20183a; border-color: #ffd98a; }
  button.wide { display: block; width: 100%; margin-top: 6px; }
  .choices { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
  .label { color: #b9b0d6; margin-right: 4px; min-width: 0; }
  .power { display: grid; grid-template-columns: 36px 1fr auto auto; gap: 8px; align-items: center; padding: 6px; border-radius: 8px; margin-bottom: 4px; opacity: .72; }
  .power.owned { opacity: 1; background: #211c40; }
  .power.golden { background: linear-gradient(90deg, #4a3a12, #2a2140); box-shadow: inset 0 0 0 1px #ffd98a; }
  .icon { width: 36px; height: 36px; image-rendering: pixelated; }
  .text b { display: block; font-size: 16px; }
  .text small { display: block; color: #b9b0d6; font-size: 13.5px; }
  .steps { display: flex; align-items: center; gap: 4px; }
  .steps button { width: 28px; padding: 3px 0; }
  .lvl { min-width: 30px; text-align: center; font-variant-numeric: tabular-nums; }
  button.gold { padding: 4px 8px; }
  button.gold.on { background: #ffcf4a; border-color: #ffcf4a; }
  .family { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
  .helper { display: flex; align-items: center; gap: 8px; text-align: left; }
  .helper .icon { width: 30px; height: 30px; }
  .check { display: block; margin-top: 8px; color: #d8cfee; cursor: pointer; }
  @media (max-width: 900px) { #lab { grid-template-columns: 1fr; height: auto; } #view { position: sticky; top: 0; z-index: 1; } #panel { border-left: 0; } }
`;
document.head.append(style);
void start();
