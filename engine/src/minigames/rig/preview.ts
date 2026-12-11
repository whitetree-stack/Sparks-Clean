// Preview stage for the spider rig (npm run dev, then open /rig-preview.html): a dark stone floor, a lantern you move,
// and a spider that hunts around it. Needs the parts: drops/creatures/spider.png, then npm run drops.
import { SpiderRig, type SpiderArt, type Img } from "./spider";
import { spiderDef } from "./spiderDef";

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

const load = (n: string) => new Promise<Img>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = `images/creatures/spider/${n}.png`; });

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

// ---------- state ----------
const ui = {
  auto: true, slow: false, bones: false,
  hits: 0, flash: 0, shake: 0, lastInput: 0,
  lantern: { x: W * 0.5, y: H * 0.72 },
};
const dust: { x: number; y: number; vx: number; vy: number; life: number; r: number }[] = [];
let spider: SpiderRig;
let respawnAt = 0;
let aiTimer = 1.2;

function setHint(t: string) { (document.getElementById("hint") as HTMLElement).textContent = t; }
function pips() { document.querySelectorAll<HTMLElement>(".pip").forEach((p, i) => p.classList.toggle("on", i < ui.hits)); }

function flashLantern() {
  if (ui.flash > 0.4 || spider.defeated) return;
  ui.flash = 1;
  const c = spider.center;
  if (Math.hypot(c.x - ui.lantern.x, c.y - ui.lantern.y) < 330) {
    ui.hits++; pips();
    if (ui.hits >= 3) { spider.defeat(ui.lantern.x, ui.lantern.y); respawnAt = performance.now() + 4200; setHint("Defeated! It comes back in a moment."); }
    else spider.flinch(ui.lantern.x, ui.lantern.y);
  }
}

function respawn() {
  ui.hits = 0; pips();
  const side = Math.floor(Math.random() * 4);
  const p = [{ x: -250, y: Math.random() * H }, { x: W + 250, y: Math.random() * H }, { x: Math.random() * W, y: -250 }, { x: Math.random() * W, y: H + 250 }][side];
  const inside = { x: W * (0.3 + Math.random() * 0.4), y: H * (0.3 + Math.random() * 0.4) };
  spider.spawn(p.x, p.y, Math.atan2(inside.y - p.y, inside.x - p.x));
  spider.moveTo(inside.x, inside.y, { style: "skitter" });
  setHint("Move the lantern. Click, tap, Space or (A) to flash it. Three flashes in range defeat the spider.");
}

function randomPoint(margin = 220) { return { x: margin + Math.random() * (W - 2 * margin), y: margin + Math.random() * (H - 2 * margin) }; }

/** Demo behaviour: wander in bursts, stalk the lantern, and now and then attack it. */
function think(dt: number) {
  if (!ui.auto || spider.defeated || spider.busy || spider.moving) return;
  aiTimer -= dt; if (aiTimer > 0) return;
  aiTimer = 0.5 + Math.random() * 1.6;
  const c = spider.center, L = ui.lantern;
  const d = Math.hypot(L.x - c.x, L.y - c.y);
  const r = Math.random();
  if (d < 520 && r < 0.3) spider.lunge(L.x, L.y);
  else if (d < 650 && r < 0.42) spider.rear(L.x, L.y);
  else if (r < 0.62) { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "skitter" }); }
  else if (r < 0.8) {
    // stalk to a point near the lantern
    const a = Math.random() * Math.PI * 2, rr = 330 + Math.random() * 120;
    const x = Math.max(200, Math.min(W - 200, L.x + Math.cos(a) * rr)), y = Math.max(200, Math.min(H - 200, L.y + Math.sin(a) * rr));
    spider.moveTo(x, y, { style: "stalk" });
  } else spider.face(L.x, L.y);
}

function command(name: string) {
  const L = ui.lantern;
  if (name === "reset") { spider.spawn(W / 2, H / 2, -Math.PI / 2); ui.hits = 0; pips(); respawnAt = 0; return; }
  if (spider.defeated && name !== "defeat") { respawn(); return; }
  switch (name) {
    case "skitter": { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "skitter" }); break; }
    case "stalk": { const p = randomPoint(); spider.moveTo(p.x, p.y, { style: "stalk" }); break; }
    case "lunge": spider.lunge(L.x, L.y); break;
    case "rear": spider.rear(L.x, L.y); break;
    case "flinch": spider.flinch(L.x, L.y); break;
    case "defeat": spider.defeat(L.x, L.y); respawnAt = performance.now() + 4200; break;
    case "auto": ui.auto = !ui.auto; break;
    case "slow": ui.slow = !ui.slow; break;
    case "bones": ui.bones = !ui.bones; spider.showBones = ui.bones; break;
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
canvas.addEventListener("pointermove", (e) => { const p = toStage(e); ui.lantern = p; ui.lastInput = performance.now(); });
canvas.addEventListener("pointerdown", (e) => { const p = toStage(e); ui.lantern = p; flashLantern(); });
document.getElementById("parts")!.addEventListener("click", () => command("parts"));
document.querySelectorAll<HTMLElement>("[data-cmd]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); command(b.dataset.cmd!); }));
addEventListener("keydown", (e) => {
  const map: Record<string, string> = { "1": "skitter", "2": "stalk", "3": "lunge", "4": "rear", "5": "flinch", "6": "defeat", s: "slow", b: "bones", a: "auto", r: "reset", p: "parts" };
  if (e.key === " ") { e.preventDefault(); flashLantern(); } else if (map[e.key.toLowerCase()]) command(map[e.key.toLowerCase()]);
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
  if (press(1)) command("lunge");
  if (press(2)) command("rear");
  if (press(3)) command("skitter");
  if (press(4)) command("slow");
  if (press(5)) command("bones");
  if (press(9)) command("auto");
  if (press(8)) command("reset");
}

// ---------- drawing ----------
let floor: HTMLCanvasElement;
const dark = document.createElement("canvas"); dark.width = W / 2; dark.height = H / 2;
const dctx = dark.getContext("2d")!;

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
  // warm light
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 300 + f * 300);
  lg.addColorStop(0, `rgba(255,200,110,${0.22 + f * 0.5})`); lg.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  // the lantern itself
  ctx.fillStyle = "rgba(255,230,170,0.95)"; ctx.beginPath(); ctx.arc(L.x, L.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

let last = performance.now();
function frame(now: number) {
  const real = Math.min((now - last) / 1000, 0.1); last = now;
  const dt = real * (ui.slow ? 0.25 : 1);
  pollPad(real);
  think(dt);
  if (respawnAt && now > respawnAt) { respawnAt = 0; respawn(); }
  spider.update(dt);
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
  spider.drawShadows(ctx);
  spider.draw(ctx);
  for (const p of dust) { ctx.fillStyle = `rgba(150,140,130,${Math.max(0, p.life) * 0.35})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  drawDarkness();
  spider.drawGlow(ctx);
  ctx.restore();
  requestAnimationFrame(frame);
}

(async () => {
  const names = ["head", "fang_l", "fang_r", "abdomen", "abdomen_glow", "upper", "lower", "curled"] as const;
  let pictures: Img[];
  try { pictures = await Promise.all(names.map(load)); }
  catch { document.querySelector(".loading")!.textContent = "No spider parts yet: put the sheet in drops/creatures/spider.png and run npm run drops."; return; }
  const [head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled] = pictures;
  const art: SpiderArt = { head, fangL, fangR, abdomen, abdomenGlow, upper, lower, curled };
  floor = makeFloor();
  spider = new SpiderRig(art, spiderDef, { x: W / 2, y: H / 2, heading: -Math.PI / 2, scale: 0.85 });
  spider.onEvent = (e, at) => {
    if (e === "impact") {
      ui.shake = Math.max(ui.shake, 0.6);
      for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220; dust.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, r: 6 + Math.random() * 8 }); }
    }
  };
  Object.assign(window, { spider, ui }); // handy from the console
  document.body.classList.add("ready");
  syncToggles(); pips();
  requestAnimationFrame((t) => { last = t; frame(t); });
})();
