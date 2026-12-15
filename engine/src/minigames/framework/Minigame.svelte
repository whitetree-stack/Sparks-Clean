<!--
  A minigame on the stage: the canvas the game draws on, and over it, in the Codex look, the bar across the top, the
  cards between levels and the pause menu. On a touch screen a pad of buttons appears as well.
-->
<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { fade, fly, scale } from "svelte/transition";
  import { Host, type Records } from "./host.svelte";
  import type { Button } from "./input";
  import { PLAYERS, type GameResult, type MinigameDef } from "./types";
  import { ink } from "../../ui/ink";

  let {
    def,
    mode,
    from = 0,
    imageUrl,
    records,
    volume,
    soundUrl = () => null,
    voiceVolume = () => 1,
    music = () => {},
    touchButtons = () => true,
    onDone,
  }: {
    def: MinigameDef<unknown>;
    mode: "story" | "arcade";
    from?: number;
    imageUrl: (name: string) => string | null;
    records: Records;
    volume: () => number;
    /** A recorded sound by name, as a URL, or null. */
    soundUrl?: (name: string) => string | null;
    /** Voices volume, 0 to 1. */
    voiceVolume?: () => number;
    /** Hand the music to the game's own track; null gives it back. */
    music?: (name: string | null, next?: boolean) => void;
    /** Whether a touch screen gets the on-screen pad (the game's Settings; previews keep it). */
    touchButtons?: () => boolean;
    onDone: (result: GameResult) => void;
  } = $props();

  let canvas: HTMLCanvasElement;
  let host = $state<Host | null>(null);
  const touch = typeof window !== "undefined" && (matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);

  onMount(() => {
    host = new Host({ def, canvas, imageUrl, records, from, mode, volume, soundUrl, voiceVolume, music, onDone });
  });
  onDestroy(() => host?.dispose());

  const ui = $derived(host?.ui);
  const who = $derived(ui ? PLAYERS[ui.player] : PLAYERS.tristan);
  const hearts = $derived(ui ? Array.from({ length: ui.hud.heartsMax }, (_, i) => i < ui.hud.hearts) : []);
  const menuLine = (line: string) => (line === "Easy mode" ? `Easy mode: ${ui?.easy ? "on" : "off"}` : line);

  // --- the touch pad ---------------------------------------------------------------------------------------------
  let knob = $state({ x: 0, y: 0, on: false });
  let stickEl = $state<HTMLDivElement>();
  function stick(event: PointerEvent, end = false): void {
    if (!host) return;
    if (end) {
      knob = { x: 0, y: 0, on: false };
      host.input.touch.x = host.input.touch.y = 0;
      return;
    }
    if (!stickEl) return;
    const box = stickEl.getBoundingClientRect();
    let x = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
    let y = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
    const m = Math.hypot(x, y);
    if (m > 1) [x, y] = [x / m, y / m];
    knob = { x, y, on: true };
    host.input.touch.x = x;
    host.input.touch.y = y;
  }
  function hold(button: Button, on: boolean): void {
    if (!host) return;
    host.input.touchDown(button, on);
  }
  const pad = (button: Button) => ({
    onpointerdown: (e: PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); hold(button, true); },
    onpointerup: () => hold(button, false),
    onpointercancel: () => hold(button, false),
  });
</script>

{#snippet glyph(button: string)}<span class="glyph" class:wide={button.length > 1}>{button}</span>{/snippet}

<div class="minigame">
  <canvas bind:this={canvas}></canvas>

  {#if ui}
    {#if ui.phase === "play" || ui.phase === "won" || ui.phase === "lost"}
      <!-- The bar across the top -->
      <div class="bar" transition:fade={{ duration: 200 }}>
        <div class="plate player">
          <span class="ribbon" style:background={ink(who.colour) ?? who.colour}>{who.name}</span>
          {#if ui.hud.heartsMax > 0}
            <span class="hearts">
              {#each hearts as full, i (i)}
                <svg viewBox="0 0 24 22" class:empty={!full}><path d="M12 21 2.6 11.4A5.6 5.6 0 0 1 12 4.3a5.6 5.6 0 0 1 9.4 7.1Z" /></svg>
              {/each}
            </span>
          {/if}
          {#if ui.easy}<span class="easy">Easy</span>{/if}
        </div>
        {#if ui.hud.goal > 0}
          <div class="plate count">
            {#each ui.hud.icons as icon, i (i)}
              <img src={icon} alt="" class:active={ui.hud.active === -1 || ui.hud.active === i} />
            {/each}
            <span class="num">{Math.min(ui.hud.progress, ui.hud.goal)}<small> / {ui.hud.goal}</small></span>
            {#if ui.hud.note}<span class="note">{ui.hud.note}</span>{/if}
          </div>
        {/if}
        <div class="plate where">
          <span class="level">{ui.levelName}<small>&nbsp;of {ui.levels}</small></span>
          <span class="pause">{@render glyph("Start")} Pause</span>
        </div>
      </div>
    {/if}

    {#if ui.error}
      <div class="card sheet" role="alert"><h2>The game could not start</h2><p>{ui.error}</p></div>
    {:else if ui.phase === "loading"}
      <p class="loading">Loading…</p>
    {:else if ui.phase === "turn" && !ui.paused}
      <div class="shade" transition:fade={{ duration: 180 }}></div>
      <div class="card sheet turn" in:fly={{ y: 30, duration: 260 }} out:fade={{ duration: 140 }}>
        <p class="kicker">{ui.title} · {ui.levelName} of {ui.levels}</p>
        <h2><span class="ribbon big" style:background={ink(who.colour) ?? who.colour}>{who.name}'s turn!</span></h2>
        <p class="goal">{ui.goal}</p>
        {#if ui.tries >= 2}<p class="hint"><strong>Hint:</strong> {ui.hint}</p>{/if}
        <ul class="controls">
          {#each ui.controls as [button, does] (button + does)}<li>{@render glyph(button)} {does}</li>{/each}
        </ul>
        {#if ui.best > 0}<p class="best">Best: {"★".repeat(ui.best)}{"☆".repeat(3 - ui.best)}</p>{/if}
        <div class="actions">
          <button class="pill go" onclick={() => host?.press("a")}>{@render glyph("A")} Ready!</button>
          <button class="pill" class:on={ui.easy} onclick={() => host?.press("y")}>{@render glyph("Y")} Easy mode: {ui.easy ? "on" : "off"}</button>
          <button class="pill" onclick={() => host?.press("x")}>{@render glyph("X")} Switch player</button>
          {#if mode === "arcade"}<button class="pill" onclick={() => host?.press("b")}>{@render glyph("B")} Back</button>{/if}
        </div>
      </div>
    {:else if ui.phase === "won" && !ui.paused}
      <div class="shade" transition:fade={{ duration: 300 }}></div>
      <div class="card sheet result" in:scale={{ start: 0.9, duration: 320 }} out:fade={{ duration: 140 }}>
        <p class="kicker">{ui.levelName} cleared!</p>
        <div class="stars">
          {#each [0, 1, 2] as i (i)}
            <svg viewBox="-12 -12 24 24" class:lit={i < ui.stars} style:animation-delay="{250 + i * 260}ms"><path d="M0-11 3.2-3.6 11-3.4 4.8 1.6 7 9.4 0 4.9-7 9.4-4.8 1.6-11-3.4-3.2-3.6Z" /></svg>
          {/each}
        </div>
        <p class="goal">{["", "Well done!", "Great work!", "Perfect!"][ui.stars]} {who.name} earned {ui.stars} {ui.stars === 1 ? "star" : "stars"}.</p>
        <div class="actions">
          <button class="pill go" onclick={() => host?.press("a")}>{@render glyph("A")} {ui.level + 1 < ui.levels ? "Next" : "Finish"}</button>
          <button class="pill" onclick={() => host?.press("x")}>{@render glyph("X")} Play it again</button>
        </div>
      </div>
    {:else if ui.phase === "lost" && !ui.paused}
      <div class="shade" transition:fade={{ duration: 300 }}></div>
      <div class="card sheet result" in:fly={{ y: 30, duration: 260 }} out:fade={{ duration: 140 }}>
        <p class="kicker">So close!</p>
        <p class="goal">Let's try {ui.levelName.toLowerCase()} again.</p>
        {#if ui.tries >= 2}<p class="hint"><strong>Hint:</strong> {ui.hint}</p>{/if}
        <div class="actions"><button class="pill go" onclick={() => host?.press("a")}>{@render glyph("A")} Try again</button></div>
      </div>
    {:else if ui.phase === "done" && !ui.paused}
      <div class="shade" transition:fade={{ duration: 300 }}></div>
      <div class="card sheet result" in:scale={{ start: 0.9, duration: 320 }}>
        <p class="kicker">{ui.title}</p>
        <h2>{ui.doneText}</h2>
        <p class="goal">{ui.totalStars} of {ui.levels * 3} stars{ui.shards ? ` · ${ui.shards} light ${ui.shards === 1 ? "shard" : "shards"} found` : ""}</p>
        <div class="actions"><button class="pill go" onclick={() => host?.press("a")}>{@render glyph("A")} {mode === "story" ? "Continue the story" : "Back to the list"}</button></div>
      </div>
    {/if}

    {#if ui.paused}
      <div class="shade" transition:fade={{ duration: 150 }}></div>
      <div class="card sheet pausemenu" in:fly={{ y: 20, duration: 200 }}>
        <h2>Paused</h2>
        {#each ui.menuItems as line, i (line)}
          <button class="line" class:at={ui.menu === i} onclick={() => host?.choose(i)} onpointerenter={() => ui && (ui.menu = i)}>{menuLine(line)}</button>
        {/each}
      </div>
    {/if}

    {#if touch && touchButtons() && ui.phase === "play" && !ui.paused}
      <div class="touch" aria-hidden="true">
        {#if def.touchPad !== "faces"}
          <div class="stick" role="slider" aria-valuenow={0} tabindex="-1" bind:this={stickEl}
            onpointerdown={(e) => { stickEl?.setPointerCapture(e.pointerId); stick(e); }}
            onpointermove={(e) => knob.on && stick(e)} onpointerup={(e) => stick(e, true)} onpointercancel={(e) => stick(e, true)}>
            <span class="knob" style:transform="translate({knob.x * 70}px, {knob.y * 70}px)"></span>
          </div>
        {/if}
        {#if def.touchPad === "faces" || def.touchPad === "stickFaces"}
          <!-- the four face buttons where they sit on the pad, for games that use all four -->
          {#if def.touchPad === "faces"}<button class="tb r1" {...pad("r1")}>R1</button>{/if}
          <button class="tb face fy" {...pad("y")}>Y</button>
          <button class="tb face fx" {...pad("x")}>X</button>
          <button class="tb face fb" {...pad("b")}>B</button>
          <button class="tb face fa" {...pad("a")}>A</button>
        {:else}
          <button class="tb l1" {...pad("l1")}>L1</button>
          <button class="tb r1" {...pad("r1")}>R1</button>
          <button class="tb r2" {...pad("r2")}>R2</button>
          <button class="tb b" {...pad("b")}>B</button>
          <button class="tb a" {...pad("a")}>A</button>
        {/if}
        <button class="tb start" onclick={() => host?.press("start")}>II</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .minigame {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    z-index: 5;
    background: #000;
    font-family: var(--body);
    color: var(--cocoa);
    pointer-events: auto;
  }

  /* Upright phones: the landscape stage sits across the middle. */
  :global(#stage.portrait) .minigame {
    transform: translateY(656px) scale(0.5625);
    transform-origin: 0 0;
  }

  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .loading {
    position: absolute;
    inset: auto 0 45% 0;
    text-align: center;
    color: #f2e6ca;
    font-family: var(--display);
    font-size: 40px;
  }

  /* --- the bar across the top ------------------------------------------------------------------------------- */

  .bar {
    position: absolute;
    inset: 22px 28px auto;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    pointer-events: none;
  }

  .plate {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 22px;
    border-radius: 4px;
    background: var(--paper);
    background-color: var(--cream);
    box-shadow: 0 0 0 2px var(--ink-line), 0 0 0 5px var(--gold), 0 0 0 7px var(--ink-line), 0 10px 22px rgb(0 0 0 / 0.5);
    font-size: 30px;
  }

  .ribbon {
    padding: 4px 18px 6px;
    border-radius: 3px;
    color: #f8e9c4; /* vellum on the deepened colour, like the dialogue ribbons */
    font-family: var(--display);
    font-weight: 700;
    letter-spacing: 0.02em;
    box-shadow: inset 0 -3px 0 rgb(0 0 0 / 0.25);
  }

  .hearts {
    display: flex;
    gap: 6px;
  }

  .hearts svg {
    width: 34px;
    height: 32px;
    fill: var(--coral);
    stroke: var(--ink-line);
    stroke-width: 1.4;
    transition: transform 200ms, fill 200ms;
  }

  .hearts svg.empty {
    fill: rgb(122 90 58 / 0.25);
    transform: scale(0.85);
  }

  .easy {
    padding: 2px 12px;
    border-radius: 3px;
    background: var(--mint-deep);
    font-family: var(--display);
    font-size: 22px;
    font-weight: 700;
  }

  .count img {
    height: 54px;
    opacity: 0.3;
    filter: grayscale(0.6);
    transition: opacity 200ms, transform 200ms;
  }

  .count img.active {
    opacity: 1;
    filter: drop-shadow(0 0 6px rgb(255 200 80 / 0.9));
    transform: scale(1.1);
  }

  .num {
    font-family: var(--display);
    font-size: 40px;
    font-weight: 700;
    color: var(--coral);
  }

  .num small {
    font-size: 28px;
    color: var(--latte);
  }

  .note {
    font-size: 24px;
    color: var(--latte);
  }

  .where {
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    padding: 8px 20px;
  }

  .level {
    font-family: var(--display);
    font-weight: 700;
  }

  .level small,
  .pause {
    font-size: 22px;
    color: var(--latte);
  }

  /* --- cards ------------------------------------------------------------------------------------------------- */

  .shade {
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at center, rgb(20 12 4 / 0.25), rgb(20 12 4 / 0.7));
  }

  .sheet {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    box-sizing: border-box;
    width: 1000px;
    padding: 44px 60px 40px;
    text-align: center;
  }

  .kicker {
    margin: 0 0 10px;
    font-family: var(--display);
    font-size: 26px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--latte);
  }

  h2 {
    margin: 0 0 18px;
    font-family: var(--display);
    font-size: 46px;
    color: var(--coral);
  }

  .ribbon.big {
    display: inline-block;
    padding: 8px 34px 12px;
    font-size: 54px;
  }

  .goal {
    margin: 10px 0 18px;
    font-size: 36px;
    line-height: 1.3;
  }

  .hint {
    margin: 0 0 18px;
    padding: 12px 18px;
    border-radius: 3px;
    background: var(--leaf);
    font-size: 30px;
  }

  .best {
    margin: 0 0 14px;
    color: var(--mint-deep);
    font-size: 30px;
    letter-spacing: 0.1em;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px 34px;
    margin: 0 0 26px;
    padding: 0;
    list-style: none;
    font-size: 28px;
    color: var(--latte);
  }

  .controls li {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .glyph {
    display: inline-grid;
    place-items: center;
    min-width: 40px;
    height: 40px;
    padding: 0 6px;
    box-sizing: border-box;
    border-radius: 20px;
    background: var(--cocoa);
    color: var(--mint);
    box-shadow: 0 0 0 2px var(--gold);
    font-family: var(--display);
    font-size: 22px;
    font-weight: 700;
    vertical-align: middle;
  }

  .glyph.wide {
    padding: 0 12px;
    font-size: 18px;
  }

  .actions {
    display: flex;
    justify-content: center;
    gap: 20px;
  }

  .actions .pill {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 24px;
    font-size: 28px;
  }

  .actions .go {
    background: var(--mint);
    color: var(--coral);
    box-shadow: 0 0 0 2px var(--ink-line), 0 0 0 5px var(--mint-deep), 0 0 0 7px var(--ink-line);
  }

  .stars {
    display: flex;
    justify-content: center;
    gap: 26px;
    margin: 10px 0 6px;
  }

  .stars svg {
    width: 120px;
    height: 120px;
    fill: rgb(122 90 58 / 0.22);
    stroke: var(--ink-line);
    stroke-width: 0.7;
  }

  .stars svg.lit {
    animation: star-in 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
    fill: var(--mint-deep);
    filter: drop-shadow(0 0 10px rgb(255 200 80 / 0.8));
  }

  @keyframes star-in {
    from {
      transform: scale(0.2) rotate(-40deg);
      fill: rgb(122 90 58 / 0.22);
    }
    to {
      transform: scale(1) rotate(0);
    }
  }

  .pausemenu {
    width: 640px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .line {
    padding: 12px 20px 12px 70px;
    border: 0;
    background: none;
    text-align: left;
    font-size: 34px;
    color: var(--cocoa);
    cursor: pointer;
    position: relative;
  }

  .line.at {
    color: var(--coral);
    font-weight: 700;
  }

  .line.at::before {
    content: "";
    position: absolute;
    left: 14px;
    top: 50%;
    width: 40px;
    height: 40px;
    transform: translateY(-50%);
    background: var(--seal) center / contain no-repeat;
  }

  /* --- the touch pad ----------------------------------------------------------------------------------------- */

  .touch {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .touch > * {
    pointer-events: auto;
    touch-action: none;
  }

  .stick {
    position: absolute;
    left: 70px;
    bottom: 70px;
    width: 260px;
    height: 260px;
    border-radius: 50%;
    background: rgb(242 230 202 / 0.18);
    box-shadow: inset 0 0 0 4px rgb(217 173 75 / 0.6);
    display: grid;
    place-items: center;
  }

  .knob {
    width: 110px;
    height: 110px;
    border-radius: 50%;
    background: rgb(242 230 202 / 0.55);
    box-shadow: 0 0 0 4px rgb(217 173 75 / 0.8);
  }

  .tb {
    position: absolute;
    width: 130px;
    height: 130px;
    border: 0;
    border-radius: 50%;
    background: rgb(42 26 14 / 0.55);
    color: var(--mint);
    box-shadow: inset 0 0 0 4px rgb(217 173 75 / 0.7);
    font-family: var(--display);
    font-size: 40px;
    font-weight: 700;
  }

  .tb:active {
    background: rgb(217 173 75 / 0.7);
    color: var(--cocoa);
  }

  .tb.a { right: 90px; bottom: 90px; width: 170px; height: 170px; font-size: 56px; }
  .tb.b { right: 290px; bottom: 60px; }
  .tb.l1 { left: 40px; top: 200px; border-radius: 30px; height: 100px; }
  .tb.r1 { right: 40px; top: 200px; border-radius: 30px; height: 100px; }
  .tb.r2 { right: 190px; top: 200px; border-radius: 30px; height: 100px; }
  .tb.face { width: 160px; height: 160px; font-size: 52px; }
  .tb.fy { right: 210px; bottom: 380px; box-shadow: inset 0 0 0 5px rgb(232 178 60 / 0.9); }
  .tb.fx { right: 380px; bottom: 210px; box-shadow: inset 0 0 0 5px rgb(80 150 235 / 0.9); }
  .tb.fb { right: 40px; bottom: 210px; box-shadow: inset 0 0 0 5px rgb(220 60 50 / 0.9); }
  .tb.fa { right: 210px; bottom: 40px; box-shadow: inset 0 0 0 5px rgb(80 200 90 / 0.9); }
  .tb.start { left: 50%; transform: translateX(-50%); bottom: 30px; width: 100px; height: 80px; border-radius: 20px; font-size: 30px; }
</style>
