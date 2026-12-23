// Power-ups and nerfs shared by The Climb and Vine Blaster: what each one is, its picture (Ryan's art from the
// `minigame_pickups` sheet when it is cut, else a painted stand-in), timed effects, and the small badges and
// call-outs that show them.

import { canvas, softLight, trimmed, type Img } from "../framework/draw";

export type PickupId = "ward" | "featherleaf" | "sap" | "gloom" | "twin" | "quickfire" | "beacon_ward" | "flare_shard";

interface PickupInfo {
  name: string;
  good: boolean;
  /** Glow colour, "r,g,b". */
  glow: string;
}

export const PICKUPS: Record<PickupId, PickupInfo> = {
  ward: { name: "Warding Rune", good: true, glow: "255,214,120" },
  featherleaf: { name: "Featherleaf", good: true, glow: "170,255,170" },
  sap: { name: "Sticky Sap", good: false, glow: "230,140,40" },
  gloom: { name: "Gloom", good: false, glow: "150,80,220" },
  twin: { name: "Twin Spark", good: true, glow: "170,215,255" },
  quickfire: { name: "Quickfire", good: true, glow: "255,240,170" },
  beacon_ward: { name: "Beacon Ward", good: true, glow: "255,200,110" },
  flare_shard: { name: "Flare Shard", good: true, glow: "255,170,90" },
};

export type PickupArt = Record<PickupId, Img> & { halo: Record<PickupId, HTMLCanvasElement> };

/** Pictures for the pickups: assets/images/minigames/shared/pickup_<id> if it exists, else a painted stand-in. */
export async function loadPickups(image: (name: string) => Promise<Img | null>): Promise<PickupArt> {
  const ids = Object.keys(PICKUPS) as PickupId[];
  const pics = await Promise.all(ids.map((id) => image(`minigames/shared/pickup_${id}`)));
  const art = { halo: {} } as PickupArt;
  ids.forEach((id, i) => {
    const pic = pics[i];
    art[id] = pic ? trimmed(pic) : standIn(id); // cut sheet cells share one size: trim each to its item
    art.halo[id] = softLight(`rgba(${PICKUPS[id].glow},0.9)`, 128);
  });
  return art;
}

/** Draws a pickup bobbing in place, with its glow. `t` drives the bob and the pulse. */
export function drawPickup(g: CanvasRenderingContext2D, art: PickupArt, id: PickupId, x: number, y: number, size: number, t: number, alpha = 1): void {
  const bob = Math.sin(t * 3) * size * 0.06, pulse = 1 + Math.sin(t * 5) * 0.08;
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = "lighter";
  const h = size * 2.1 * pulse;
  g.drawImage(art.halo[id], x - h / 2, y + bob - h / 2, h, h);
  g.globalCompositeOperation = "source-over";
  const img = art[id], k = size / Math.max(img.width, img.height);
  g.drawImage(img, x - (img.width * k) / 2, y + bob - (img.height * k) / 2, img.width * k, img.height * k);
  g.restore();
}

// --- timed effects -----------------------------------------------------------------------------------------------------

export class Effects {
  private on = new Map<PickupId, { left: number; total: number }>();

  /** Starts an effect for `secs`, or tops it back up. A charge-style effect (one use) passes Infinity. */
  add(id: PickupId, secs: number): void {
    this.on.set(id, { left: secs, total: secs });
  }
  has(id: PickupId): boolean { return this.on.has(id); }
  /** Ends an effect early (a ward that was used up). */
  end(id: PickupId): void { this.on.delete(id); }
  tick(dt: number): void {
    for (const [id, e] of this.on) {
      e.left -= dt;
      if (e.left <= 0) this.on.delete(id);
    }
  }
  list(): { id: PickupId; k: number }[] {
    return [...this.on].map(([id, e]) => ({ id, k: Number.isFinite(e.total) ? e.left / e.total : 1 }));
  }
}

/** The active effects as a row of small icons from `x` rightwards, each with a ring that drains as its time runs out. */
export function drawBadges(g: CanvasRenderingContext2D, art: PickupArt, fx: Effects, x: number, y: number, size = 54): void {
  const list = fx.list();
  let bx = x + size / 2 + 6; // left-aligned from x
  for (const { id, k } of list) {
    const info = PICKUPS[id];
    g.save();
    g.fillStyle = "rgba(20,14,8,0.6)";
    g.beginPath();
    g.arc(bx, y, size / 2 + 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = info.good ? "rgba(255,214,120,0.95)" : "rgba(190,110,255,0.95)";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(bx, y, size / 2 + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.stroke();
    const img = art[id], s = (size * 0.8) / Math.max(img.width, img.height);
    g.drawImage(img, bx - (img.width * s) / 2, y - (img.height * s) / 2, img.width * s, img.height * s);
    g.restore();
    bx += size + 12;
  }
}

// --- call-outs: the name of a pickup rising from where it was taken ---------------------------------------------------

export class Callouts {
  private items: { text: string; x: number; y: number; t: number; good: boolean }[] = [];
  add(text: string, x: number, y: number, good: boolean): void { this.items.push({ text, x, y, t: 0, good }); }
  update(dt: number): void {
    for (const c of this.items) c.t += dt;
    this.items = this.items.filter((c) => c.t < 1.6);
  }
  draw(g: CanvasRenderingContext2D): void {
    g.save();
    g.textAlign = "center";
    g.font = "700 46px Cinzel Variable, Georgia, serif";
    for (const c of this.items) {
      const a = c.t < 0.15 ? c.t / 0.15 : c.t > 1.1 ? Math.max(0, 1 - (c.t - 1.1) / 0.5) : 1;
      g.globalAlpha = a;
      const y = c.y - c.t * 60;
      g.lineWidth = 8;
      g.strokeStyle = "rgba(20,12,6,0.85)";
      g.strokeText(c.text, c.x, y);
      g.fillStyle = c.good ? "#ffe3a0" : "#d9b4ff";
      g.fillText(c.text, c.x, y);
    }
    g.restore();
  }
}

// --- painted stand-ins until the sheet is cut --------------------------------------------------------------------------

function standIn(id: PickupId): HTMLCanvasElement {
  const c = canvas(160, 160), g = c.getContext("2d")!;
  const info = PICKUPS[id];
  g.translate(80, 80);
  // a disc of metal and glass for the good ones, a dark smudge for the bad ones
  const disc = g.createRadialGradient(-18, -22, 6, 0, 0, 62);
  if (info.good) {
    disc.addColorStop(0, "#fff5d8");
    disc.addColorStop(0.45, `rgba(${info.glow},1)`);
    disc.addColorStop(1, "#5a3a12");
  } else {
    disc.addColorStop(0, `rgba(${info.glow},1)`);
    disc.addColorStop(0.6, "#2b1838");
    disc.addColorStop(1, "#120a18");
  }
  g.fillStyle = disc;
  g.beginPath();
  if (id === "sap") {
    // a drip of amber
    g.moveTo(0, -60);
    g.bezierCurveTo(40, -10, 56, 20, 46, 40);
    g.bezierCurveTo(30, 70, -30, 70, -46, 40);
    g.bezierCurveTo(-56, 20, -40, -10, 0, -60);
  } else if (id === "gloom") {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.moveTo(Math.cos(a) * 30 + 26, Math.sin(a) * 30);
      g.arc(Math.cos(a) * 30, Math.sin(a) * 30, 26, 0, Math.PI * 2);
    }
    g.arc(0, 0, 36, 0, Math.PI * 2);
  } else g.arc(0, 0, 60, 0, Math.PI * 2);
  g.fill();
  if (info.good) {
    g.strokeStyle = "rgba(255,230,170,0.9)";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, 60, 0, Math.PI * 2);
    g.stroke();
  }
  // the mark
  g.strokeStyle = info.good ? "#3a2408" : `rgba(${info.glow},0.95)`;
  g.fillStyle = g.strokeStyle;
  g.lineWidth = 8;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  switch (id) {
    case "ward": // a rune: a ring crossed by a stave
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.moveTo(0, -40); g.lineTo(0, 40);
      g.moveTo(-18, -10); g.lineTo(0, -28); g.lineTo(18, -10);
      break;
    case "featherleaf": // a leaf with its vein
      g.moveTo(-30, 30); g.quadraticCurveTo(-30, -30, 32, -32); g.quadraticCurveTo(30, 30, -30, 30);
      g.moveTo(-30, 30); g.lineTo(18, -18);
      break;
    case "sap":
      g.arc(-12, 18, 8, 0, Math.PI * 2);
      break;
    case "gloom":
      g.arc(-12, -4, 5, 0, Math.PI * 2); g.moveTo(17, -4); g.arc(12, -4, 5, 0, Math.PI * 2);
      break;
    case "twin": // two sparks
      for (const dx of [-18, 18]) { g.moveTo(dx, -26); g.lineTo(dx, 26); g.moveTo(dx - 22, 0); g.lineTo(dx + 22, 0); }
      break;
    case "quickfire": // a bolt
      g.moveTo(8, -38); g.lineTo(-14, 2); g.lineTo(8, 2); g.lineTo(-8, 38);
      break;
    case "beacon_ward": // the Beacon under an arch
      g.moveTo(0, -30); g.lineTo(14, 0); g.lineTo(8, 30); g.lineTo(-8, 30); g.lineTo(-14, 0); g.closePath();
      g.moveTo(-36, 34); g.arc(0, 34, 36, Math.PI, 0);
      break;
    case "flare_shard": // a crystal
      g.moveTo(0, -40); g.lineTo(20, -6); g.lineTo(8, 38); g.lineTo(-8, 38); g.lineTo(-20, -6); g.closePath();
      g.moveTo(-20, -6); g.lineTo(20, -6);
      break;
  }
  g.stroke();
  return c;
}
