<!--
  Everything drawn on the stage. Which parts show is decided by `view`;
  what a click does is decided by `actions`. This file only lays them out.
-->
<script lang="ts">
  import { setContext } from "svelte";
  import { fade, fly } from "svelte/transition";
  import { SPRITE_EXIT, SPRITE_SHADOW } from "../engine/sprites.mjs";
  import Card from "./parts/Card.svelte";
  import Choices from "./parts/Choices.svelte";
  import Ended from "./parts/Ended.svelte";
  import Menu from "./parts/Menu.svelte";
  import Naming from "./parts/Naming.svelte";
  import Subtitle from "./parts/Subtitle.svelte";
  import { fadeIn, fadeOut, itemMove, itemOff, motion, spriteOut, view, type Actions } from "./view.svelte";
  import { figure } from "./figures";
  import { talking } from "./talk";
  import { settle } from "./settle";
  import { loop } from "./loop";
  import { Camera } from "./camera";
  import { effects } from "./effects";
  import { tunnel } from "./tunnel";
  import type { MinigameHost } from "../game";
  import Arcade from "../minigames/framework/Arcade.svelte";
  import Minigame from "../minigames/framework/Minigame.svelte";
  import { GAMES, gameById } from "../minigames/registry";
  import DevPage from "../dev/DevPage.svelte";

  let { actions, games }: { actions: Actions; games: MinigameHost } = $props();
  /** The sprite layer's size: sprites are placed in hundredths of it (src/ui/stage.ts). */
  let layerW = $state(1920);
  let layerH = $state(1080);
  const playing = $derived(view.minigame ? gameById(view.minigame.id) : undefined);
  /** The scene (shaken by "# shake:") and the camera inside it (drifting, pushing in): src/ui/camera.ts. */
  let sceneEl = $state<HTMLElement>();
  let cameraEl = $state<HTMLElement>();
  let camera: Camera | undefined;
  $effect(() => {
    const image = view.image, push = view.imagePush;
    if (!cameraEl) return;
    camera ??= new Camera(cameraEl);
    camera.move(image, push);
  });
  // The same set of actions for the life of the page, so reading it once is right.
  // svelte-ignore state_referenced_locally
  setContext("actions", actions);

  // Someone heading off eases out of frame while fading; then whoever stays glides to their new place (sprites.mjs:
  // SPRITE_EXIT).
  const glide = () => (view.spriteGlide === null ? "none" : `left ${motion(SPRITE_EXIT.ms)}ms cubic-bezier(0.65, 0, 0.35, 1) ${view.spriteGlide}ms`);
  // Turning to face someone mirrors in one frame, with the same small give as a change of pose (settle.ts, figures.ts).
  // Easing the mirror squeezed the character to a thin line half way.
  const facing = (flip: boolean) => (flip ? "scaleX(-1)" : "scaleX(1)");
  // Fades stay when the system asks for reduced motion (they are not movement); the walk off and the glide do not.
  const leave = (who: string, flip: boolean) => ({
    flip,
    duration: view.spriteFade.out,
    delay: view.spriteFade.outDelay,
    slide: motion(1) ? view.spriteLeaving[who] ?? 0 : 0,
    distance: SPRITE_EXIT.distance,
  });

  /** Something held out fades off; anything else sinks back to whoever has it. */
  const itemOut = (node: Element, item: { given: boolean; x: number; y: number }) =>
    item.given ? itemOff(node, { duration: 700 }) : itemMove(node, { at: item, from: view.itemFrom, duration: 380 });
</script>

<!-- Pictures crossfade: the new one comes up over the old, which goes once covered. A change of place or of the time
     of day dips to black instead (director.ts: render; config.ts: sceneFadeMs, shotDissolveMs). The sprites do
     exactly what their picture does (stage.ts). |global: these sit inside the {#key}, whose own change is what brings
     them in and out. -->
<div class="scene" bind:this={sceneEl}>
<div class="camera" bind:this={cameraEl}>
{#if view.imageDip}<div class="dip"></div>{/if}
{#key view.image}
  {#if view.image}
    <div class="still"
      in:fadeIn|global={{ duration: view.imageFade.in, delay: view.imageFade.delay }}
      out:fadeOut|global={{ duration: view.imageFade.out, delay: view.imageFade.outDelay }}>
      <img src={view.image} alt="" />
      <!-- The same room, moving (src/ui/loop.ts). It rests while a minigame or the menu is in front. -->
      {#if view.imageLoop}<video src={view.imageLoop} muted loop playsinline disablepictureinpicture use:loop={view.screen === "game" && !view.minigame && !view.paused}></video>{/if}
    </div>
  {/if}
{/key}

<!-- The characters as sprites over the room's picture, tinted to its light (src/engine/sprites.mjs). -->
<div class="sprites" aria-hidden="true" bind:clientWidth={layerW} bind:clientHeight={layerH} style:--cqw="{layerW / 100}px" style:--cqh="{layerH / 100}px">
  {#each view.sprites as sprite (sprite.key)}
    {#if sprite.figure}
      <!-- A figure: stances and a head per feeling, alive between lines (src/ui/figures.ts). -->
      <canvas class="sprite" data-who={sprite.who} use:figure={sprite} style:left={sprite.left} style:top={sprite.top} style:width={sprite.width} style:height={sprite.height}
        style:z-index={sprite.z} style:filter="url(#{sprite.tint})" style:transition={glide()} style:transform={facing(sprite.flip)}
        in:fadeIn|global={{ duration: view.spriteFade.in, delay: view.spriteFade.delay }}
        out:spriteOut|global={{ ...leave(sprite.who, sprite.flip) }}></canvas>
    {:else}
      <!-- A still: one element whose picture is swapped, so an old face or pose never shows with the new one. -->
      <div class="sprite" data-who={sprite.who} style:left={sprite.left} style:top={sprite.top} style:width={sprite.width} style:height={sprite.height}
        style:z-index={sprite.z} style:filter={sprite.tint ? `url(#${sprite.tint})` : null} style:transition={glide()} style:transform={facing(sprite.flip)}
        in:fadeIn|global={{ duration: view.spriteFade.in, delay: view.spriteFade.delay, step: sprite.close }}
        out:spriteOut|global={{ ...leave(sprite.who, sprite.flip) }}>
        <div class="pose" use:settle={`${sprite.src}|${sprite.flip}`}>
          <img src={sprite.src} alt="" decoding="sync" />
          <!-- The same still with the mouth open, over it while the character speaks (src/ui/talk.ts). -->
          {#if sprite.talk}<img src={sprite.talk} alt="" decoding="sync" use:talking={sprite.who} />{/if}
        </div>
      </div>
    {/if}
    <!-- The characters in front cast a soft shadow on this one, and only on it: masked to its outline. -->
    {#each sprite.figure ? [] : sprite.shadows as shadow (shadow.key)}
      <div class="cast" style="-webkit-mask-image: url('{sprite.src}'); mask-image: url('{sprite.src}')" style:left={sprite.left} style:top={sprite.top}
        style:width={sprite.width} style:height={sprite.height} style:z-index={Math.floor(sprite.z / 1_000_000) * 1_000_000 + 999_999}
        style:transition={glide()} style:transform={facing(sprite.flip)}
        in:fadeIn|global={{ duration: view.spriteFade.in, delay: view.spriteFade.delay, step: sprite.close }}
        out:spriteOut|global={{ ...leave(sprite.who, sprite.flip) }}>
        <img src={shadow.src} alt="" style:left={shadow.left} style:top={shadow.top} style:width={shadow.width} style:height={shadow.height}
          style:filter="brightness(0) blur(calc({SPRITE_SHADOW.blur} * var(--cqh)))" style:opacity={SPRITE_SHADOW.opacity}
          style:transform={shadow.flip ? "scaleX(-1)" : null} />
      </div>
    {/each}
  {/each}
  <!-- "# item:": an object somebody found or was given, large, over everyone, while they talk about it; or first
       small, held out in their hand and lit like them, before it comes up large. -->
  {#each view.item ? [view.item] : [] as item (item.key)}
    {@const holder = item.held && view.sprites.find((s) => s.who === item.held!.who)}
    <div class="item" class:held={holder} class:given={item.given} style:z-index={holder && item.held!.hangs ? holder.z - 1 : null} style:left="{(item.x - item.width / 2) * 100}%" style:top="{(item.y - item.height / 2) * 100}%" style:width="{item.width * 100}%" style:height="{item.height * 100}%"
      in:itemMove|global={{ at: item, from: view.itemFrom, duration: 620 }}
      out:itemOut|global={item}>
      <div class="glow"></div>
      <div class="things" style:filter={holder && holder.tint ? `url(#${holder.tint})` : null}>{#each item.srcs as src (src)}<span><img {src} alt="" decoding="sync" /></span>{/each}</div>
    </div>
  {/each}
</div>
</div>
<!-- Shakes, flashes, bursts and each place's drifting life (src/ui/effects.ts), over the characters. -->
{#if sceneEl}<canvas class="fx" aria-hidden="true" use:effects={sceneEl}></canvas>{/if}
<!-- "# tunnel:": the fall into the realm, drawn in code (src/ui/tunnel.ts), over everything on the stage. -->
<canvas class="fx" aria-hidden="true" use:tunnel></canvas>
</div>
<svg class="filters" aria-hidden="true">
  {#each view.tints as tint (tint.id)}
    <filter id={tint.id} color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="{tint.rgb[0]} 0 0 0 0  0 {tint.rgb[1]} 0 0 0  0 0 {tint.rgb[2]} 0 0  0 0 0 1 0" />
    </filter>
  {/each}
</svg>

{#if view.screen === "game"}
  <!-- Click: next line (or bring the interface back). Right-click: hide the interface.
       Wheel up: read back; wheel down: next line. -->
  <button class="picture" aria-label={view.hidden ? "Show the interface" : "Next line"}
    tabindex="-1"
    onclick={() => (view.hidden ? (view.hidden = false) : view.advanceable ? actions.advance() : actions.skip())}
    oncontextmenu={(event) => { event.preventDefault(); if (!view.paused) view.hidden = !view.hidden; }}
    onwheel={(event) => {
      if (view.paused || view.hidden) return;
      if (event.deltaY < 0) { actions.openMenu(); actions.openPanel("history"); }
      else if (event.deltaY > 0 && view.advanceable && view.choices.length === 0) actions.advance();
    }}></button>

  {#if !view.paused && !view.hidden}
      {#if view.placeholder}<Card card={view.placeholder} />{/if}
      <div class="talk">
        <Choices />
        {#if view.ask}
          <Naming ask={view.ask} />
        {:else if view.line}
          <Subtitle line={view.line} />
          {#if view.advanceable && view.choices.length === 0 && !view.revealing}<span class="next-indicator" aria-hidden="true" in:fade={{ duration: motion(150) }}></span>{/if}
        {/if}
      </div>
      {#if view.ended}<Ended />{/if}
      {#if !view.film}
        <!-- With a controller: up from the text reaches these, and each shows its own button (readingBar in game.ts). -->
        <div id="quick" aria-label="Reading controls">
          <button class="pill" class:on={view.auto} aria-pressed={view.auto} title="Auto (A)" onclick={(e) => { view.auto = !view.auto; view.skipping = false; e.currentTarget.blur(); }}><span class="btn" data-pad="X" data-xbox="X" aria-hidden="true"></span>Auto</button>
          <button class="pill" class:on={view.skipping} aria-pressed={view.skipping} title="Skip read text (S, or hold Ctrl)" onclick={(e) => { view.skipping = !view.skipping; view.auto = false; e.currentTarget.blur(); }}><span class="btn" data-pad="R1" data-xbox="RB" aria-hidden="true"></span>Skip</button>
          <button class="pill" title="Hide the interface (H, or right-click)" onclick={(e) => { e.currentTarget.blur(); view.hidden = true; }}><span class="btn" data-pad="Y" data-xbox="Y" aria-hidden="true"></span>Hide</button>
          <button class="pill" title="Read back (L, or wheel up)" onclick={(e) => { e.currentTarget.blur(); actions.openMenu(); actions.openPanel("history"); }}><span class="btn" data-pad="L1" data-xbox="LB" aria-hidden="true"></span>Log</button>
        </div>
        <button id="menu-button" class="pill" onclick={(e) => { e.currentTarget.blur(); actions.openMenu(); }}><span class="btn" data-pad="Start" data-xbox="☰" aria-hidden="true"></span>Menu</button>
      {/if}
  {/if}
{/if}

<!-- A minigame the story is playing ("# game:") covers the stage until it is done. -->
{#if view.screen === "game" && playing}
  {#key view.minigame}
    <Minigame def={playing} mode="story" imageUrl={games.imageUrl} records={games.records()} volume={games.volume}
      soundUrl={games.soundUrl} voiceVolume={games.voiceVolume} music={games.music} touchButtons={games.touchButtons}
      onDone={(result) => actions.gameDone({ cleared: result.cleared, stars: result.stars })} />
  {/key}
{/if}

{#if (view.screen !== "game" || view.paused) && !view.arcade && !view.dev.open}<Menu />{/if}

{#if view.dev.open}
  <DevPage {games} />
{:else if view.dev.on}
  <p id="dev-mark">Dev mode: nothing is saved</p>
{/if}

{#if view.arcade && view.screen === "title"}
  <Arcade games={GAMES} memory={games.memory()} saveMemory={games.save} imageUrl={games.imageUrl} volume={games.volume}
    soundUrl={games.soundUrl} voiceVolume={games.voiceVolume} music={games.music} touchButtons={games.touchButtons} backdrop={view.titleImage} onClose={() => actions.arcade(false)} />
{/if}

{#if view.toast}
  <p id="toast" role="status" in:fly={{ y: -16, duration: motion(160) }} out:fade={{ duration: motion(160) }}>
    {view.toast}
  </p>
{/if}

{#if view.settings.debug && view.screen === "game" && !view.paused}<pre id="hud">{view.debug}</pre>{/if}

{#if view.error}
  <div id="error" class="card" role="alert">
    <strong>The game stopped</strong>
    <pre>{view.error}</pre>
  </div>
{/if}

<style>
  #dev-mark {
    position: absolute;
    left: 50%;
    top: 0;
    z-index: 20;
    margin: 0;
    padding: 2px 18px 4px;
    transform: translateX(-50%);
    border-radius: 0 0 6px 6px;
    background: var(--coral);
    color: #fff;
    font-size: 22px;
    pointer-events: none;
  }

  .dip {
    position: absolute;
    inset: 0;
    background: #000;
  }

  /* The same box as the picture, so a sprite's top and height are fractions of the picture's height. */
  .sprites {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    /* The sprites' own layering (who stands in front) stays inside this layer, under the dialogue and menus. */
    isolation: isolate;
  }

  .sprite {
    position: absolute;
  }

  .pose,
  .pose img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* Handed on, it glides from one holder to the next (left, top). */
  .item {
    position: absolute;
    z-index: 2147483000;
    transition: left 620ms cubic-bezier(0.45, 0, 0.2, 1), top 620ms cubic-bezier(0.45, 0, 0.2, 1), width 620ms, height 620ms;
  }

  /* From the hand to large it takes its time: this is the moment to look at it. */
  .item.given { transition-duration: 1000ms; }

  /* A dark hush round the light, so the object stands out from a busy room. */
  .item .glow {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 150%;
    height: 160%;
    transform: translate(-50%, -50%);
    background:
      radial-gradient(closest-side, rgb(255 248 228 / 0.62), rgb(255 236 200 / 0.26) 42%, rgb(255 226 180 / 0) 80%),
      radial-gradient(closest-side, rgb(12 8 16 / 0.3), rgb(12 8 16 / 0.2) 60%, rgb(12 8 16 / 0));
    transition: opacity 700ms;
  }

  /* In the middle of everyone, so the room and the people in it dim behind it. */
  .item.given .glow {
    width: 330%;
    height: 210%;
    background:
      radial-gradient(closest-side, rgb(255 248 228 / 0.5), rgb(255 232 190 / 0.2) 22%, rgb(255 226 180 / 0) 42%),
      radial-gradient(closest-side, rgb(12 8 16 / 0.72), rgb(12 8 16 / 0.6) 55%, rgb(12 8 16 / 0));
  }

  .item.held .glow { opacity: 0; }
  .item.held .things { animation: none; }
  .item.held img { filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.4)); }

  .item .things {
    position: absolute;
    inset: 0;
    display: flex;
    justify-content: center;
    animation: hover 3.6s ease-in-out infinite;
  }

  .item span {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    margin: 0 1.5%;
  }

  .item img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    transition: filter 700ms;
    filter: drop-shadow(0 0 12px rgb(255 240 205 / 0.75)) drop-shadow(0 8px 10px rgb(0 0 0 / 0.45));
  }

  @keyframes hover {
    0%, 100% { transform: translateY(-2%); }
    50% { transform: translateY(2.5%); }
  }

  .cast {
    position: absolute;
    -webkit-mask-size: 100% 100%;
    mask-size: 100% 100%;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
  }

  .cast img {
    position: absolute;
  }

  .filters {
    position: absolute;
    width: 0;
    height: 0;
  }

  .still {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    background: #000;
  }

  .still img,
  .still video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: var(--fit);
  }

  .still video {
    opacity: 0;
    transition: opacity 0.8s linear;
  }

  .scene,
  .camera {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  /* Drifts and "# push:" (camera.ts) scale it around a point a little below the middle, where faces sit. */
  .camera {
    overflow: visible;
    transform-origin: 50% 55%;
    will-change: transform;
  }

  .fx {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .picture {
    position: absolute;
    inset: 0;
    border: 0;
    background: none;
    cursor: default !important;
  }

  .picture:focus-visible {
    outline: none;
  }

  /* Wide and low, so the box stays three lines at most and the characters' faces stay clear. */
  .talk {
    position: absolute;
    right: 150px;
    bottom: 36px;
    left: 150px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 26px;
    pointer-events: none; /* clicks between the boxes still reach the picture */
  }

  /* The wax seal in the page's corner: there is more to read. */
  .next-indicator {
    position: absolute;
    right: 30px;
    bottom: 22px;
    width: 44px;
    height: 44px;
    background: var(--seal) center / contain no-repeat;
    pointer-events: none;
    animation: nudge 1.1s ease-in-out infinite;
  }

  @keyframes nudge {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(5px); }
  }

  #quick {
    position: absolute;
    top: 36px;
    right: 190px;
    display: flex;
    gap: 10px;
  }

  #quick .pill {
    padding: 0.25em 0.8em 0.3em;
    background: var(--glass);
    box-shadow: var(--shadow);
    font-size: 0.85em;
    opacity: 0.85;
    transition: opacity 160ms, transform 160ms, background 160ms;
  }

  #quick .pill:hover { opacity: 1; transform: translateY(-2px); }

  /* Each pill's controller button, shown only while a controller is in use (Xbox names on an Xbox pad). */
  .pill .btn { display: none; }
  :global(html.pad) .pill .btn {
    display: inline-block;
    min-width: 1.5em;
    margin-right: 0.4em;
    padding: 0 0.3em;
    border-radius: 0.6em;
    background: rgb(0 0 0 / 0.35);
    font-size: 0.8em;
    text-align: center;
  }
  :global(html.pad) .pill .btn::after { content: attr(data-pad); }
  /* The Menu button is wider with its button on it: the bar makes room. */
  :global(html.pad) #quick { right: 240px; }
  :global(html.pad.xbox) .pill .btn::after { content: attr(data-xbox); }
  #quick .pill.on { opacity: 1; background: var(--mint); animation: glow 1.4s ease-in-out infinite; }

  @keyframes glow {
    0%, 100% { box-shadow: var(--shadow); }
    50% { box-shadow: 0 0 0 5px rgb(217 173 75 / 0.7), var(--shadow); }
  }

  @media (prefers-reduced-motion: reduce) {
    .next-indicator, #quick .pill.on, .item .things { animation: none; }
    .item { transition: none; }
  }

  #menu-button {
    position: absolute;
    top: 36px;
    right: 40px;
    padding: 0.3em 1em 0.35em;
    background: var(--glass);
    box-shadow: var(--shadow);
    font-size: 0.9em;
  }

  #toast {
    position: absolute;
    top: 40px;
    left: 50%;
    z-index: 30;
    max-width: 70%;
    margin: 0;
    padding: 0.35em 1.2em 0.4em;
    transform: translateX(-50%);
    border-radius: 3px;
    background: var(--mint);
    box-shadow: var(--shadow);
    color: var(--cocoa);
    font-family: var(--display);
    font-weight: 500;
    text-align: center;
    pointer-events: none;
  }

  /* The one place a typewriter face belongs: a column of numbers to read off. */
  #hud {
    position: absolute;
    top: 24px;
    left: 24px;
    margin: 0;
    padding: 14px 18px;
    border-radius: 14px;
    background: rgb(0 0 0 / 0.72);
    color: #cfd6e4;
    font:
      20px/1.45 ui-monospace,
      Consolas,
      monospace;
    pointer-events: none;
  }

  #error {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 40;
    width: 70%;
    padding: 1em 1.2em;
    transform: translate(-50%, -50%);
  }

  #error strong {
    color: var(--coral);
    font-family: var(--display);
  }

  #error pre {
    margin: 0.5em 0 0;
    font:
      0.7em/1.4 ui-monospace,
      Consolas,
      monospace;
    white-space: pre-wrap;
    user-select: text;
    -webkit-user-select: text;
  }

  /* Upright: the picture is the band across the top, the conversation fills in below. */
  :global(#stage.portrait) .still,
  :global(#stage.portrait) .sprites,
  :global(#stage.portrait) .fx {
    inset: 200px 0 auto 0;
    height: 608px;
  }

  :global(#stage.portrait) .talk {
    top: 850px;
    right: 50px;
    bottom: auto;
    left: 50px;
    flex-direction: column-reverse;
    gap: 34px;
  }

  :global(#stage.portrait) #menu-button {
    top: 60px;
  }

  :global(#stage.portrait) #quick {
    top: 60px;
    right: 200px;
  }

  :global(#stage.portrait) #toast {
    top: auto;
    bottom: 110px;
    max-width: 80%;
  }

  :global(#stage.portrait) #hud {
    top: auto;
    bottom: 20px;
    left: 20px;
    font-size: 24px;
  }
</style>
