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
  // The page's own box, not innerWidth/Height: on phones those can grow to
  // include the unscaled stage and feed back into the scale. Not clientWidth
  // either: it is rounded, and on a screen 731.4 wide it left a line uncovered.
  const { width: viewW, height: viewH } = document.documentElement.getBoundingClientRect();
  const portrait = viewH > viewW;
  const { w, h } = portrait ? PORTRAIT : LANDSCAPE;
  const fit = Math.min(viewW / w, viewH / h), fill = Math.max(viewW / w, viewH / h);
  // A screen of (almost) the stage's own shape is filled, a hair over the edge rather than a hair short of it.
  const scale = fill / fit < 1.005 ? fill : fit;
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
