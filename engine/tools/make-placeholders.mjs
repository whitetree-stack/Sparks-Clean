// Draws the placeholder pictures the story uses until real art is dropped in, as small SVG files, so the game runs before any real art
// exists: npm run placeholders. A real picture dropped in under the same name (a .webp from "npm run drops") is used
// instead of its placeholder; delete the placeholders when the real ones are all in.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CANVAS } from "../src/engine/sprites.mjs";

const IMAGES = resolve(import.meta.dirname, "..", "assets", "images");
const write = (name, svg) => {
  const path = join(IMAGES, `${name}.svg`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, svg.replace(/\n\s+/g, "\n").trim() + "\n");
  console.log(`  ${name}.svg`);
};

// --- rooms and full pictures: 1920 x 1080 ---------------------------------------------------------------------
const scene = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">${body}</svg>`;
const label = (text) => `<text x="40" y="1050" font-family="sans-serif" font-size="30" fill="#00000055">placeholder: ${text}</text>`;

const title = (text, y = 560, size = 96, fill = "#ffffff") =>
  `<text x="960" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="${size}" fill="${fill}">${text}</text>`;
// A room: a sky gradient, far hills and its name, so you can tell where you are.
const room = (name, top, bottom, hills) => scene(`
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
  <rect width="1920" height="1080" fill="url(#sky)"/>
  <path d="M0 820 Q480 700 960 800 T1920 760 V1080 H0Z" fill="${hills}"/>
  ${title(name.replace(/_/g, " "), 300, 72, "#ffffffaa")}${label(`rooms/${name}`)}`);

write("rooms/bedroom_night", room("bedroom_night", "#1d2147", "#3a3f74", "#2a2a40"));
write("rooms/realm_vista", room("realm_vista", "#6a4fb3", "#e39ad0", "#4b3a86"));
write("rooms/realm_closeup", room("realm_closeup", "#7b5cc4", "#f0b3d8", "#5a4596"));
write("rooms/realm_cliff", room("realm_cliff", "#3f3a8f", "#f2b880", "#3a3470"));
write("rooms/library_outside", room("library_outside", "#8fc6ef", "#f6e7b8", "#8a7bb8"));
write("rooms/library_inside", room("library_inside", "#5a3d2b", "#c99a5b", "#3f2a1d"));
write("rooms/valley", room("valley", "#2b3340", "#6f8296", "#3d4a3a"));
write("rooms/valley_canopy_dark", room("valley_canopy_dark", "#14181f", "#333c47", "#2c3136"));
write("rooms/valley_canopy", room("valley_canopy", "#1f2633", "#55667a", "#59636e"));
write("rooms/conservatory_outside_dark", room("conservatory_outside_dark", "#4a5560", "#8a949c", "#5f6870"));
write("rooms/conservatory_outside", room("conservatory_outside", "#bfe8f5", "#eefaff", "#9fd0e6"));
write("rooms/conservatory_inside_dark", room("conservatory_inside_dark", "#3d454d", "#7c868e", "#555d65"));
write("rooms/conservatory_inside", room("conservatory_inside", "#a8d8f0", "#f3e8ff", "#c7a8e8"));
write("rooms/clocktower_outside", room("clocktower_outside", "#1e1a33", "#4a3f6b", "#2e2640"));
write("rooms/clocktower_inside", room("clocktower_inside", "#4a3420", "#b8893f", "#3a2a1a"));
write("rooms/clocktower_hall", room("clocktower_hall", "#3d2c1e", "#9a7440", "#30231a"));
write("rooms/skybridge_outside", room("skybridge_outside", "#1c2148", "#e8c879", "#3a3f74"));
write("rooms/skybridge", room("skybridge", "#262a5c", "#f2d48a", "#4a4f8a"));
write("rooms/living_room", room("living_room", "#f2d6a8", "#fff1d6", "#b08a5a"));

write("pictures/lantern_light", scene(`
  <defs><radialGradient id="glow"><stop offset="0" stop-color="#fffbe6"/><stop offset="0.5" stop-color="#ffd36b"/><stop offset="1" stop-color="#f29f3a"/></radialGradient></defs>
  <rect width="1920" height="1080" fill="url(#glow)"/>${label("pictures/lantern_light")}`));

// A minigame not rebuilt yet: a card saying which one goes here.
const minigame = (name, about) => scene(`
  <rect width="1920" height="1080" fill="#2a2150"/>
  ${title("Minigame: " + name, 480, 80, "#ffd36b")}${title(about, 580, 44, "#ffffffcc")}${title("(not built yet)", 660, 40, "#ffffff88")}
  ${label(`pictures/minigame_${name.replace(/ /g, "_")}`)}`);
write("pictures/minigame_rune_decode", minigame("rune decode", "Decode the glowing runes to restore the books"));
write("pictures/minigame_valley_climb", minigame("valley climb", "Climb the metal trees and fend off the spiders"));
write("pictures/minigame_vine_blaster", minigame("vine blaster", "Blast the vines away from the Beacon, together"));
write("pictures/minigame_crystal_match", minigame("crystal match", "Swap the crystals into rows of three to re-tune them"));
write("pictures/minigame_crystal_memory", minigame("crystal memory", "Play the crystals' song back, one note longer each time"));
write("pictures/minigame_falling_gears", minigame("falling gears", "Turn and fit the falling gear pieces into full rows"));
write("pictures/minigame_steam_pipes", minigame("steam pipes", "Lay pipes from the steam source to the clockwork"));
write("pictures/minigame_shard_quest", minigame("shard quest", "Cross the floating bridge and gather three beacon shards"));
write("pictures/minigame_bedimurk_showdown", minigame("bedimurk showdown", "Push your light through Bedimurk's darkness, together"));

write("pictures/title", scene(`
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241a52"/><stop offset="1" stop-color="#d98ab8"/></linearGradient></defs>
  <rect width="1920" height="1080" fill="url(#sky)"/><circle cx="1500" cy="240" r="140" fill="#fff3c4"/>
  <path d="M900 900 L960 380 L1020 900Z" fill="#2a2150"/><circle cx="960" cy="360" r="46" fill="#ffd36b"/>
  <path d="M0 880 Q480 780 960 860 T1920 820 V1080 H0Z" fill="#2a2150"/>${label("pictures/title")}`));

// --- sprites: on the sprite canvas (src/engine/sprites.mjs), drawn at 1800 x 3000 and centred -------------------
// A plain figure in the character's colour, with their name and outfit written on it. Only the neutral face is
// drawn; every other face falls back to it until the real sprites are in.
// The drawing runs from 90 (top of the head) to 2910 (feet) around x 900; the view box puts those on the canvas lines.
const UNIT = (2910 - 90) / (CANVAS.feet - CANVAS.top);
const VIEW = [900 - (CANVAS.width * UNIT) / 2, 90 - CANVAS.top * UNIT, CANVAS.width * UNIT, CANVAS.height * UNIT].map((n) => +n.toFixed(2)).join(" ");
const sprite = (who, outfit, colour) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW}" width="${CANVAS.width}" height="${CANVAS.height}">
  <circle cx="900" cy="560" r="470" fill="${colour}"/>
  <rect x="380" y="1060" width="1040" height="1850" rx="300" fill="${colour}"/>
  <g fill="#3b2a2a"><circle cx="720" cy="520" r="42"/><circle cx="1080" cy="520" r="42"/></g>
  <path d="M780 700q120 70 240 0" fill="none" stroke="#3b2a2a" stroke-width="28" stroke-linecap="round"/>
  <text x="900" y="1700" text-anchor="middle" font-family="sans-serif" font-size="190" fill="#ffffff">${who}</text>
  <text x="900" y="1950" text-anchor="middle" font-family="sans-serif" font-size="130" fill="#ffffffbb">${outfit}</text></svg>`;

const cast = JSON.parse(readFileSync(resolve(import.meta.dirname, "..", "..", "story", "cast.json"), "utf8"));
// The outfits each character wears in the story so far, besides "everyday" (which every character needs).
const OUTFITS = { tristan: ["pajamas", "armor"], henry: ["pajamas", "armor"], bedimurk: ["robe"] };
for (const [who, entry] of Object.entries(cast)) {
  for (const outfit of ["everyday", ...(OUTFITS[who] ?? [])]) write(`sprites/${who}_${outfit}_neutral`, sprite(entry.name, outfit, entry.colour ?? "#888888"));
}
