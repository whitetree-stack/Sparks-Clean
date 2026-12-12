// Preview stage for the story rigs (npm run dev, then open /figure-preview.html). Needs the parts:
// drops/creatures/tristan_heads.png and tristan_armor_stances_1/_2.png, then npm run drops.
import { EMOTIONS, FigureRig, type Emotion } from "./figure";
import { loadFigure } from "./figureDef";
import type { Img } from "./spider";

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

const image = (name: string) => new Promise<Img | null>((ok) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `images/${name}.png`;
});

/** A warm stone hall behind him, so the art is judged against something like a room. */
function makeRoom() {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const r = c.getContext("2d")!;
  const sky = r.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2a2230"); sky.addColorStop(0.62, "#4a3a36"); sky.addColorStop(0.63, "#3a2e2a"); sky.addColorStop(1, "#1d1716");
  r.fillStyle = sky; r.fillRect(0, 0, W, H);
  const glow = r.createRadialGradient(W * 0.62, H * 0.3, 40, W * 0.62, H * 0.3, 900);
  glow.addColorStop(0, "rgba(255,190,120,0.35)"); glow.addColorStop(1, "rgba(255,190,120,0)");
  r.fillStyle = glow; r.fillRect(0, 0, W, H);
  r.strokeStyle = "rgba(0,0,0,0.18)"; r.lineWidth = 3;
  for (let y = 40; y < H * 0.62; y += 70) for (let x = (y / 70) % 2 ? -60 : 0; x < W; x += 140) r.strokeRect(x, y, 140, 70);
  return c;
}
const room = makeRoom();

const state = { auto: false, slow: false, autoAt: 0, autoIdx: 0, listener: "" };
/** Stand-in listeners, by cast height (story/cast.json), to show where he looks. */
const LISTENERS: Record<string, number> = { Henry: 0.82, Pipwick: 0.62, Dad: 1.2 };
let rig: FigureRig | null = null;

const bar = document.getElementById("feelings")!;
const buttons = new Map<Emotion, HTMLButtonElement>();
for (const e of EMOTIONS) {
  const b = document.createElement("button");
  b.textContent = e;
  b.onclick = () => { state.auto = false; sync(); feel(e); };
  bar.append(b); buttons.set(e, b);
}
function feel(e: Emotion) {
  rig?.feel(e);
  for (const [k, b] of buttons) b.classList.toggle("on", k === e);
}
const toolButtons = document.querySelectorAll<HTMLButtonElement>(".tools button");
function sync() {
  for (const b of toolButtons) {
    const c = b.dataset.cmd!;
    b.classList.toggle("on", c === "auto" ? state.auto : c === "slow" ? state.slow : c === "talk" ? !!rig?.talking : c === "flip" ? !!rig?.flip : c === "look" ? !!state.listener : !!rig?.bones);
  }
}
for (const b of toolButtons) b.onclick = () => {
  const c = b.dataset.cmd!;
  if (!rig) return;
  if (c === "auto") { state.auto = !state.auto; state.autoAt = 0; }
  if (c === "slow") state.slow = !state.slow;
  if (c === "talk") rig.talking = !rig.talking;
  if (c === "flip") rig.flip = !rig.flip;
  if (c === "bones") rig.bones = !rig.bones;
  if (c === "look") { const names = ["", ...Object.keys(LISTENERS)]; state.listener = names[(names.indexOf(state.listener) + 1) % names.length]; b.textContent = state.listener ? `Look: ${state.listener}` : "Look: level"; }
  sync();
};

let last = performance.now();
function frame(now: number) {
  let dt = (now - last) / 1000; last = now;
  if (state.slow) dt *= 0.25;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#000"; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(view.s, 0, 0, view.s, view.x, view.y);
  g.drawImage(room, 0, 0);
  if (rig) {
    if (state.auto) {
      state.autoAt -= dt;
      if (state.autoAt <= 0) {
        state.autoAt = 3.2;
        state.autoIdx = (state.autoIdx + 1) % EMOTIONS.length;
        feel(EMOTIONS[state.autoIdx]);
        rig.talking = state.autoIdx % 2 === 0; sync();
      }
    }
    const h = LISTENERS[state.listener];
    if (h) {
      // The listener's eyes: as far below the floor line as their height says, a stage width away.
      const mine = rig.at.y - rig.eyes.y;
      const at = { x: W * 0.8, y: rig.at.y - mine * h };
      rig.lookAt = at;
      g.fillStyle = "rgba(255,230,180,0.18)"; g.beginPath(); g.arc(at.x, at.y, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,230,180,0.85)"; g.beginPath(); g.arc(at.x, at.y, 6, 0, Math.PI * 2); g.fill();
      g.font = "26px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(`${state.listener}'s eyes`, at.x, at.y - 40);
    } else rig.lookAt = null;
    rig.update(dt);
    // a soft contact shadow under the boots
    const sh = g.createRadialGradient(rig.at.x, rig.at.y, 4, rig.at.x, rig.at.y, 150);
    sh.addColorStop(0, "rgba(0,0,0,0.45)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    g.save(); g.translate(rig.at.x, rig.at.y); g.scale(1, 0.16); g.translate(-rig.at.x, -rig.at.y);
    g.fillStyle = sh; g.beginPath(); g.arc(rig.at.x, rig.at.y, 150, 0, Math.PI * 2); g.fill(); g.restore();
    rig.draw(g);
  }
  requestAnimationFrame(frame);
}

loadFigure(image, "tristan", "armor").then((made) => {
  const loading = document.getElementById("loading")!;
  if (!made) { loading.textContent = "Tristan's parts are missing: the stance sheets are not in yet."; return; }
  rig = new FigureRig(made.art, made.def);
  // As tall as a story sprite: spriteSize 0.68 of the screen, feet near the bottom.
  const b = made.def.bodies[made.def.fallback]!;
  const tall = (b.foot.y - b.neck.y) * (b.scale ?? 1) + made.def.head.neck.y * made.def.head.scale;
  rig.scale = (H * 0.66) / tall;
  rig.at = { x: W * 0.46, y: H * 0.8 };
  document.body.classList.add("ready");
  feel("neutral"); sync();
});
requestAnimationFrame(frame);
