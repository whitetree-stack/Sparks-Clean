// Preview stage for the creature rigs (npm run dev, then open /rig-preview.html): a dark stone room, a lantern you
// move and flash, and the spider, vine and Pipwick to switch between. Needs the parts: drops/creatures/<name>.png,
// then npm run drops.
import { SpiderRig, type SpiderArt, type Img } from "./spider";
import { spiderDef } from "./spiderDef";
import { VineRig, type VineArt } from "./vine";
import { vineDef } from "./vineDef";
import { PipwickRig, type PipwickArt } from "./pipwick";
import { pipwickDef } from "./pipwickDef";

const W = 1920, H = 1080;
const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
let view = { s: 1, x: 0, y: 0 };

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  const s = Math.min(canvas.width / W, canvas.height / H);
  view = { s, x: (canvas.width - W * s) / 2, y: (canvas.height - H * s) / 2 };
}
addEventListener("resize", fit); fit();

const SPIDER_DIR = "images/creatures/spider", VINE_DIR = "images/creatures/vine", PIPWICK_DIR = "images/creatures/pipwick";
const MISSING = "Creature parts missing: put the sheets in drops/creatures/ and run npm run drops.";
const load = (n: string, dir: string) => new Promise<Img>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = `${dir}/${n}.png`; });

// ---------- floor ----------
function makeFloor() {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#17161b"; g.fillRect(0, 0, W, H);
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const size = 150;
  for (let row = -1; row < H / size + 1; row++) {
    const off = (row % 2) * size * 0.5;
    for (let col = -1; col < W / size + 1; col++) {
      const x = col * size + off + rnd(-6, 6), y = row * size * 0.8 + rnd(-6, 6);
      const w = size - rnd(6, 12), h = size * 0.8 - rnd(6, 12);
      const l = rnd(26, 40);
      const grad = g.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `hsl(${rnd(230, 260)},8%,${l}%)`); grad.addColorStop(1, `hsl(${rnd(230, 260)},8%,${l - 9}%)`);
      g.fillStyle = grad;
      g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
      // speckle and a few cracks
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${rnd(0.03, 0.09)})`; g.fillRect(x + rnd(0, w), y + rnd(0, h), rnd(1, 4), rnd(1, 4)); }
      if (Math.random() < 0.3) {
        g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 1.5; g.beginPath();
        let px = x + rnd(0, w), py = y + rnd(0, h); g.moveTo(px, py);
        for (let i = 0; i < 5; i++) { px += rnd(-25, 25); py += rnd(-25, 25); g.lineTo(px, py); }
        g.stroke();
      }
    }
  }
  // cobwebs in two corners
  const web = (cx: number, cy: number, dx: number, dy: number) => {
    g.strokeStyle = "rgba(220,220,235,0.16)"; g.lineWidth = 1.2;
    const spokes = 7, r = 260;
    const pts: [number, number][] = [];
    for (let i = 0; i < spokes; i++) { const a = (i / (spokes - 1)) * Math.PI / 2; pts.push([Math.cos(a) * dx, Math.sin(a) * dy]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + pts[i][0] * r, cy + pts[i][1] * r); g.stroke(); }
    for (let k = 1; k <= 6; k++) {
      const rr = (k / 6) * r * rnd(0.9, 1);
      g.beginPath();
      for (let i = 0; i < spokes; i++) { const [px, py] = pts[i]; const sag = i ? 0.92 : 1; const X = cx + px * rr, Y = cy + py * rr; if (!i) g.moveTo(X, Y); else g.quadraticCurveTo(cx + (pts[i - 1][0] + px) / 2 * rr * sag, cy + (pts[i - 1][1] + py) / 2 * rr * sag, X, Y); }
      g.stroke();
    }
  };
  web(0, 0, 1, 1); web(W, H, -1, -1);
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)");
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  return c;
}

// ---------- creatures ----------
type P = { x: number; y: number };
/** One creature on the stage: what the buttons do, how it reacts to the lantern, how the demo drives it. */
interface Actor {
  name: string; hint: string;
  actions: [string, () => void][]; // label, what it does (keys 1..n)
  update(dt: number): void; drawShadows(c: CanvasRenderingContext2D): void; draw(c: CanvasRenderingContext2D): void; drawGlow(c: CanvasRenderingContext2D): void;
  center: () => P; defeated: () => boolean; reset(): void; respawn(): void; hit(L: P, last: boolean): void; think(dt: number): void;
  setBones(on: boolean): void; scenery: "floor" | "wall";
  /** Flashes don't count towards a defeat (friends). */
  friendly?: boolean;
}

const ui = {
  auto: true, slow: false, bones: false,
  hits: 0, flash: 0, shake: 0,
  lantern: { x: W * 0.5, y: H * 0.72 },
};
const dust: { x: number; y: number; vx: number; vy: number; life: number; r: number }[] = [];
const actors: Actor[] = [];
let actor: Actor;
let respawnAt = 0;

function setHint(t: string) { (document.getElementById("hint") as HTMLElement).textContent = t; }
function pips() { document.querySelectorAll<HTMLElement>(".pip").forEach((p, i) => p.classList.toggle("on", i < ui.hits)); }
function impact(at: P, strength = 0.6) {
  ui.shake = Math.max(ui.shake, strength);
  for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220; dust.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, r: 6 + Math.random() * 8 }); }
}
function randomPoint(margin = 220) { return { x: margin + Math.random() * (W - 2 * margin), y: margin + Math.random() * (H - 2 * margin) }; }

function flashLantern() {
  if (ui.flash > 0.4 || actor.defeated()) return;
  ui.flash = 1;
  const c = actor.center();
  if (Math.hypot(c.x - ui.lantern.x, c.y - ui.lantern.y) < 330) {
    if (actor.friendly) { actor.hit(ui.lantern, false); return; }
    ui.hits++; pips();
    const last = ui.hits >= 3;
    actor.hit(ui.lantern, last);
    if (last) { respawnAt = performance.now() + 4200; setHint("Defeated! It comes back in a moment."); }
  }
}

function spiderActor(spider: SpiderRig): Actor {
  let aiTimer = 1.2;
  const L = () => ui.lantern;
  spider.onEvent = (e, at) => { if (e === "impact") impact(at); };
  return {
    name: "Spider", scenery: "floor", hint: "Move the lantern. Click, tap, Space or (A) to flash it. Three flashes in range defeat the spider.",
    actions: [
      ["Skitter", () => { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "skitter" }); }],
      ["Stalk", () => { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "stalk" }); }],
      ["Lunge", () => spider.lunge(L().x, L().y)],
      ["Rear & strike", () => spider.rear(L().x, L().y)],
      ["Flinch", () => spider.flinch(L().x, L().y)],
      ["Defeat", () => { spider.defeat(L().x, L().y); respawnAt = performance.now() + 4200; }],
    ],
    update: (dt) => spider.update(dt), drawShadows: (c) => spider.drawShadows(c), draw: (c) => spider.draw(c), drawGlow: (c) => spider.drawGlow(c),
    center: () => spider.center, defeated: () => spider.defeated, setBones: (on) => { spider.showBones = on; },
    reset: () => spider.spawn(W / 2, H / 2, -Math.PI / 2),
    respawn: () => {
      const side = Math.floor(Math.random() * 4);
      const p = [{ x: -250, y: Math.random() * H }, { x: W + 250, y: Math.random() * H }, { x: Math.random() * W, y: -250 }, { x: Math.random() * W, y: H + 250 }][side];
      const inside = { x: W * (0.3 + Math.random() * 0.4), y: H * (0.3 + Math.random() * 0.4) };
      spider.spawn(p.x, p.y, Math.atan2(inside.y - p.y, inside.x - p.x));
      spider.moveTo(inside.x, inside.y, { style: "skitter" });
    },
    hit: (l, last) => (last ? spider.defeat(l.x, l.y) : spider.flinch(l.x, l.y)),
    think: (dt) => {
      // wander in bursts, stalk the lantern, and now and then attack it
      if (spider.defeated || spider.busy || spider.moving) return;
      aiTimer -= dt; if (aiTimer > 0) return;
      aiTimer = 0.5 + Math.random() * 1.6;
      const c = spider.center, l = L(), d = Math.hypot(l.x - c.x, l.y - c.y), r = Math.random();
      if (d < 520 && r < 0.3) spider.lunge(l.x, l.y);
      else if (d < 650 && r < 0.42) spider.rear(l.x, l.y);
      else if (r < 0.62) { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "skitter" }); }
      else if (r < 0.8) {
        const a = Math.random() * Math.PI * 2, rr = 330 + Math.random() * 120;
        spider.moveTo(Math.max(200, Math.min(W - 200, l.x + Math.cos(a) * rr)), Math.max(200, Math.min(H - 200, l.y + Math.sin(a) * rr)), { style: "stalk" });
      } else spider.face(l.x, l.y);
    },
  };
}

function vineActor(vine: VineRig): Actor {
  let aiTimer = 2;
  const L = () => ui.lantern;
  vine.onEvent = (e, at) => { if (e === "impact") impact(at, 0.4); };
  return {
    name: "Vine", scenery: "wall", hint: "Move the lantern near the vine and it watches, coils and strikes. Flash it three times when the pod is close to make it wither.",
    actions: [
      ["Strike", () => vine.strike(L().x, L().y)],
      ["Coil", () => vine.coil()],
      ["Recoil", () => vine.recoil(L().x, L().y)],
      ["Wither", () => { vine.defeat(); respawnAt = performance.now() + 4200; }],
      ["Regrow", () => { vine.regrow(); respawnAt = 0; ui.hits = 0; pips(); }],
    ],
    update: (dt) => { vine.look = L(); vine.update(dt); }, drawShadows: (c) => vine.drawShadows(c), draw: (c) => vine.draw(c), drawGlow: (c) => vine.drawGlow(c),
    center: () => vine.center, defeated: () => vine.withered, setBones: (on) => { vine.showBones = on; },
    reset: () => vine.regrow(), respawn: () => vine.regrow(),
    hit: (l, last) => (last ? vine.defeat() : vine.recoil(l.x, l.y)),
    think: (dt) => {
      if (vine.withered || vine.busy) return;
      aiTimer -= dt; if (aiTimer > 0) return;
      aiTimer = 1.2 + Math.random() * 2;
      const l = L(), d = Math.hypot(l.x - vine.base.x, l.y - vine.base.y), r = Math.random();
      if (d < vine.length * 1.05 && r < 0.5) vine.strike(l.x, l.y);
      else if (r < 0.7) vine.coil();
    },
  };
}

function pipwickActor(pip: PipwickRig): Actor {
  let aiTimer = 1.5;
  const L = () => ui.lantern;
  const home = { x: W * 0.5, y: H - 150 };
  pip.onEvent = (e, at) => { if (e === "stomp") impact(at, 0.35); };
  const wander = () => pip.walkTo(260 + Math.random() * (W - 520));
  return {
    name: "Pipwick", scenery: "wall", friendly: true,
    hint: "Pipwick keeps an eye on your light. Flash it near him and he shades his eyes. Try the buttons for his walk, his temper and his grin.",
    actions: [
      ["Walk", wander],
      ["Turn", () => pip.turn()],
      ["Temper", () => pip.temper()],
      ["Grin", () => pip.grin()],
      ["Lantern up", () => pip.raiseLantern()],
      ["Stomp", () => pip.stomp()],
    ],
    update: (dt) => { pip.look = L(); pip.update(dt); }, drawShadows: (c) => pip.drawShadows(c), draw: (c) => pip.draw(c), drawGlow: (c) => pip.drawGlow(c),
    center: () => pip.center, defeated: () => false, setBones: (on) => { pip.showBones = on; },
    reset: () => { pip.stop(); pip.x = home.x; pip.turn(1); },
    respawn: () => {},
    hit: (l) => pip.shield(l),
    think: (dt) => {
      if (pip.busy || pip.moving) return;
      aiTimer -= dt; if (aiTimer > 0) return;
      aiTimer = 1 + Math.random() * 2.2;
      const r = Math.random(), l = L();
      if (r < 0.45) wander();
      else if (r < 0.55) pip.temper();
      else if (r < 0.62) pip.grin();
      else if (r < 0.72) pip.raiseLantern();
      else if (r < 0.8) pip.stomp();
      else pip.faceToward(l.x);
    },
  };
}

function choose(a: Actor) {
  actor = a; ui.hits = 0; respawnAt = 0; pips(); setHint(a.hint); a.reset(); a.setBones(ui.bones);
  (document.querySelector(".pips") as HTMLElement).style.visibility = a.friendly ? "hidden" : "";
  document.getElementById("who")!.innerHTML = actors.map((x, i) => `<button data-who="${i}" class="${x === a ? "on" : ""}">${x.name}</button>`).join("");
  document.getElementById("acts")!.innerHTML = a.actions.map(([label], i) => `<button data-act="${i}">${label}<kbd>${i + 1}</kbd></button>`).join("");
  document.querySelectorAll<HTMLElement>("[data-who]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); choose(actors[+b.dataset.who!]); }));
  document.querySelectorAll<HTMLElement>("[data-act]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); act(+b.dataset.act!); }));
  if (a.scenery === "wall") ui.lantern = { x: W * 0.68, y: H * 0.42 };
}
function act(i: number) {
  if (!actor.actions[i]) return;
  if (actor.defeated() && actor.actions[i][0] !== "Defeat" && actor.actions[i][0] !== "Wither") { ui.hits = 0; pips(); respawnAt = 0; actor.respawn(); setHint(actor.hint); return; }
  actor.actions[i][1]();
}

function command(name: string) {
  switch (name) {
    case "reset": actor.reset(); ui.hits = 0; pips(); respawnAt = 0; setHint(actor.hint); break;
    case "auto": ui.auto = !ui.auto; break;
    case "slow": ui.slow = !ui.slow; break;
    case "bones": ui.bones = !ui.bones; actor.setBones(ui.bones); break;
    case "parts": document.getElementById("parts")!.classList.toggle("open"); break;
  }
  syncToggles();
}
function syncToggles() {
  for (const [k, v] of [["auto", ui.auto], ["slow", ui.slow], ["bones", ui.bones]] as const) document.querySelector(`[data-cmd=${k}]`)?.classList.toggle("on", v);
}

// ---------- input ----------
function toStage(e: PointerEvent) {
  const r = canvas.getBoundingClientRect(); const dpr = canvas.width / r.width;
  return { x: ((e.clientX - r.left) * dpr - view.x) / view.s, y: ((e.clientY - r.top) * dpr - view.y) / view.s };
}
canvas.addEventListener("pointermove", (e) => { ui.lantern = toStage(e); });
canvas.addEventListener("pointerdown", (e) => { ui.lantern = toStage(e); flashLantern(); });
document.getElementById("parts")!.addEventListener("click", () => command("parts"));
document.querySelectorAll<HTMLElement>("[data-cmd]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); command(b.dataset.cmd!); }));
addEventListener("keydown", (e) => {
  const map: Record<string, string> = { s: "slow", b: "bones", a: "auto", r: "reset", p: "parts" };
  const k = e.key.toLowerCase();
  if (e.key === " ") { e.preventDefault(); flashLantern(); }
  else if (/^[1-9]$/.test(k)) act(+k - 1);
  else if (k === "tab") { e.preventDefault(); choose(actors[(actors.indexOf(actor) + 1) % actors.length]); }
  else if (map[k]) command(map[k]);
});
const padPrev: boolean[] = [];
function pollPad(dt: number) {
  const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean); if (!pad) return;
  const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
  const x = dz(pad.axes[0] ?? 0) + (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
  const y = dz(pad.axes[1] ?? 0) + (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
  ui.lantern.x = Math.max(0, Math.min(W, ui.lantern.x + x * 900 * dt));
  ui.lantern.y = Math.max(0, Math.min(H, ui.lantern.y + y * 900 * dt));
  const press = (i: number) => { const now = !!pad.buttons[i]?.pressed; const was = padPrev[i]; padPrev[i] = now; return now && !was; };
  if (press(0)) flashLantern();
  if (press(1)) act(0);
  if (press(2)) act(1);
  if (press(3)) act(2);
  if (press(4)) command("slow");
  if (press(5)) command("bones");
  if (press(6)) choose(actors[(actors.indexOf(actor) + actors.length - 1) % actors.length]);
  if (press(7)) choose(actors[(actors.indexOf(actor) + 1) % actors.length]);
  if (press(9)) command("auto");
  if (press(8)) command("reset");
}

// ---------- drawing ----------
let floor: HTMLCanvasElement;
const dark = document.createElement("canvas"); dark.width = W / 2; dark.height = H / 2;
const dctx = dark.getContext("2d")!;

function drawGround() {
  // a dark earth ledge the vine grows from, for the side-on scenes
  const g = ctx.createLinearGradient(0, H - 230, 0, H);
  g.addColorStop(0, "rgba(20,16,14,0)"); g.addColorStop(0.35, "rgba(24,19,15,0.92)"); g.addColorStop(1, "#0d0a08");
  ctx.fillStyle = g; ctx.fillRect(0, H - 230, W, 230);
}

function drawDarkness() {
  const L = ui.lantern; const f = ui.flash;
  dctx.globalCompositeOperation = "source-over"; dctx.clearRect(0, 0, dark.width, dark.height);
  dctx.fillStyle = "rgba(4,3,10,0.55)"; dctx.fillRect(0, 0, dark.width, dark.height);
  dctx.globalCompositeOperation = "destination-out";
  const r = (380 + f * 260) / 2, flick = 1 + Math.sin(performance.now() / 70) * 0.012;
  const g = dctx.createRadialGradient(L.x / 2, L.y / 2, 0, L.x / 2, L.y / 2, r * flick);
  g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.55, "rgba(0,0,0,0.8)"); g.addColorStop(1, "rgba(0,0,0,0)");
  dctx.fillStyle = g; dctx.fillRect(0, 0, dark.width, dark.height);
  ctx.drawImage(dark, 0, 0, W, H);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 300 + f * 300);
  lg.addColorStop(0, `rgba(255,200,110,${0.22 + f * 0.5})`); lg.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,230,170,0.95)"; ctx.beginPath(); ctx.arc(L.x, L.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

let last = performance.now();
function frame(now: number) {
  const real = Math.min((now - last) / 1000, 0.1); last = now;
  const dt = real * (ui.slow ? 0.25 : 1);
  pollPad(real);
  if (ui.auto) actor.think(dt);
  if (respawnAt && now > respawnAt) { respawnAt = 0; ui.hits = 0; pips(); actor.respawn(); setHint(actor.hint); }
  actor.update(dt);
  ui.flash = Math.max(0, ui.flash - real * 2.2);
  ui.shake = Math.max(0, ui.shake - real * 3);
  for (const p of dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-4 * dt); p.vy *= Math.exp(-4 * dt); p.life -= dt; p.r += 30 * dt; }
  for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sh = ui.shake * 10;
  ctx.setTransform(view.s, 0, 0, view.s, view.x + (Math.random() - 0.5) * sh * view.s, view.y + (Math.random() - 0.5) * sh * view.s);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.drawImage(floor, 0, 0);
  if (actor.scenery === "wall") drawGround();
  actor.drawShadows(ctx);
  actor.draw(ctx);
  for (const p of dust) { ctx.fillStyle = `rgba(150,140,130,${Math.max(0, p.life) * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  drawDarkness();
  actor.drawGlow(ctx);
  ctx.restore();
  requestAnimationFrame(frame);
}

(async () => {
  let pictures: Img[];
  try {
    pictures = await Promise.all([
      ...(["head", "fang_l", "fang_r", "abdomen", "abdomen_glow", "upper", "lower", "curled"] as const).map((n) => load(n, SPIDER_DIR)),
      ...(["seg_thick", "seg_mid", "seg_thin", "pod", "pod_open", "pod_withered", "pod_glow_halo", "leaf", "thorn", "tendril", "root"] as const).map((n) => load(n, VINE_DIR)),
      ...(["head", "head_grin", "head_fury", "head_blink", "torso", "upper_arm", "forearm", "forearm_grip", "leg", "satchel", "lantern", "lantern_glow"] as const).map((n) => load(n, PIPWICK_DIR)),
    ]);
  } catch { document.querySelector(".loading")!.textContent = MISSING; return; }
  const [head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled, segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root, ...pip] = pictures;
  const art: SpiderArt = { head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled };
  const vineArt: VineArt = { segThick, segMid, segThin, pod, podOpen, podWithered, podHalo, leaf, thorn, tendril, root };
  const [pHead, headGrin, headFury, headBlink, torso, upperArm, forearm, forearmGrip, leg, satchel, lantern, lanternGlow] = pip;
  const pipArt: PipwickArt = { head: pHead, headGrin, headFury, headBlink, torso, upperArm, forearm, forearmGrip, leg, satchel, lantern, lanternGlow };
  floor = makeFloor();
  const spider = new SpiderRig(art, spiderDef, { x: W / 2, y: H / 2, heading: -Math.PI / 2, scale: 0.85 });
  const vine = new VineRig(vineArt, vineDef, { x: W * 0.5, y: H - 175, scale: 1.35 });
  const pipwick = new PipwickRig(pipArt, pipwickDef, { x: W * 0.5, y: H - 150, scale: 1.5 });
  actors.push(spiderActor(spider), vineActor(vine), pipwickActor(pipwick));
  Object.assign(window, { spider, vine, pipwick, ui }); // handy from the console
  choose(actors[0]);
  document.body.classList.add("ready");
  syncToggles(); pips();
  requestAnimationFrame((t) => { last = t; frame(t); });
})();
