// The minigames on their own page (minigames.html): the web preview, and a quick way to try a game without playing
// the story up to it. Stars and easy mode are kept in this browser.

import "@fontsource-variable/alegreya/wght.css";
import "@fontsource-variable/cinzel/wght.css";
import "../ui/theme.css";
import { mount } from "svelte";
import mediaManifest from "virtual:media-manifest";
import { config } from "../config";
import { MediaLibrary } from "../engine/media";
import { Sound } from "../engine/sound";
import { assetUrl, initAssets } from "../shell/assets";
import Arcade from "./framework/Arcade.svelte";
import { readMemory } from "./framework/records";
import { GAMES } from "./registry";

const KEY = "sparks-minigames";
const stage = document.getElementById("stage")!;

function fit(): void {
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
  const s = Math.min(w / 1920, h / 1080);
  stage.style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
}
fit();
addEventListener("resize", fit);

async function start(): Promise<void> {
  await initAssets();
  const media = new MediaLibrary(mediaManifest, true);
  const imageUrl = (name: string) => {
    const path = media.image(name);
    return path ? assetUrl(path) : null;
  };
  const sound = new Sound((kind, name) => {
    const path = media.sound(kind, name);
    return path ? assetUrl(path) : null;
  });
  // The page's own music, and each game's while it plays (sound starts at the first press).
  sound.play("music", config.arcadeMusic);
  let stored: unknown = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    // a damaged copy starts fresh
  }
  const memory = readMemory(stored);
  memory.reached = []; // everything is open here

  mount(Arcade, {
    target: document.getElementById("ui")!,
    props: {
      games: GAMES,
      memory,
      saveMemory: () => localStorage.setItem(KEY, JSON.stringify(memory)),
      imageUrl,
      volume: () => 1,
      soundUrl: (name: string) => {
        const path = name.startsWith("voice/") ? media.sound("voice", name.slice(6)) : media.sound("sfx", name);
        return path ? assetUrl(path) : null;
      },
      music: (name: string | null) => {
        if (name === null) sound.play("music", config.arcadeMusic, 1);
        else if (name) sound.play("music", name, 1);
      },
      backdrop: imageUrl("minigames/book_catch/backdrop"),
    },
  });
}

void start();
