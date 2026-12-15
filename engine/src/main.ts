// Start-up: size the stage, put the interface on it, start the game.

import "@fontsource-variable/alegreya/wght.css";
import "@fontsource-variable/alegreya/wght-italic.css";
import "@fontsource-variable/cinzel/wght.css";
import "@fontsource/cinzel-decorative/700.css";
import "./ui/theme.css";
import { mount } from "svelte";
import { createGame, fail } from "./game";
import App from "./ui/App.svelte";
import { startSite } from "./shell/site";

// The stage is laid out once at a fixed size and scaled to the window.
const LANDSCAPE = { w: 1920, h: 1080 };
const PORTRAIT = { w: 1080, h: 1920 }; // phones held upright: video on top, choices below

const stage = document.getElementById("stage")!;

/** Scale the fixed-size stage to the window and centre it. */
function fitStage(): void {
  // clientWidth/Height, not innerWidth/Height: on phones the latter can grow
  // to include the unscaled stage and feed back into the scale.
  const viewW = document.documentElement.clientWidth;
  const viewH = document.documentElement.clientHeight;
  const portrait = viewH > viewW;
  const { w, h } = portrait ? PORTRAIT : LANDSCAPE;
  const scale = Math.min(viewW / w, viewH / h);
  const x = (viewW - w * scale) / 2;
  const y = (viewH - h * scale) / 2;
  stage.classList.toggle("portrait", portrait);
  stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

startSite(); // only in the hosted web build (Xbox)
fitStage();
window.addEventListener("resize", fitStage);

const game = createGame();
mount(App, { target: document.getElementById("ui")!, props: { actions: game.actions, games: game.minigameHost } });
game.boot().catch(fail);
