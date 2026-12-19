<!--
  The Minigames page: every game the story has reached, with its levels and best stars, to play again. Up and down
  pick a game, left and right a level, A plays. Also the whole of the web preview (src/minigames/arcade.ts).
-->
<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { fade } from "svelte/transition";
  import Minigame from "./Minigame.svelte";
  import { Input } from "./input";
  import { recordsOf, type MinigameMemory } from "./records";
  import type { MinigameDef } from "./types";

  let {
    games,
    memory,
    saveMemory,
    imageUrl,
    volume,
    soundUrl = () => null,
    voiceVolume = () => 1,
    music = () => {},
    touchButtons = () => true,
    backdrop = null,
    onClose = null,
  }: {
    games: MinigameDef<unknown>[];
    memory: MinigameMemory;
    saveMemory: () => void;
    imageUrl: (name: string) => string | null;
    volume: () => number;
    /** A recorded sound by name, as a URL, or null. */
    soundUrl?: (name: string) => string | null;
    /** Voices volume, 0 to 1. */
    voiceVolume?: () => number;
    /** Hand the music to a game's own track; null gives it back. */
    music?: (name: string | null, next?: boolean) => void;
    /** Whether a touch screen gets the on-screen pad in the games. */
    touchButtons?: () => boolean;
    /** A picture behind the list. */
    backdrop?: string | null;
    /** Shows a "Back" line and B closes the page. */
    onClose?: (() => void) | null;
  } = $props();

  let at = $state(0);
  let levelAt = $state(0);
  let playing = $state<{ def: MinigameDef<unknown>; from: number } | null>(null);
  let version = $state(0); // bumped after a game, so the stars redraw
  // svelte-ignore state_referenced_locally
  const records = recordsOf(memory, () => {
    saveMemory();
    version++;
  });

  const open = (def: MinigameDef<unknown>) => !memory.reached.length || memory.reached.includes(def.id) || !onClose;
  const starsOf = (def: MinigameDef<unknown>, _redraw: number) => records.stars(def.id);

  function play(index = at, level = levelAt): void {
    const def = games[index];
    if (!def || !open(def)) return;
    playing = { def, from: level };
  }

  // The pad, while the list is up
  let input: Input | null = null;
  let raf = 0;
  /** Frames to ignore after a game, so the press that ended it doesn't start another. */
  let settle = 0;
  onMount(() => {
    input = new Input();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!input) return;
      if (playing) {
        settle = 20; // the game reads its own input
        return;
      }
      input.poll();
      if (settle > 0) return void settle--;
      if (input.pressed("down")) [at, levelAt] = [(at + 1) % games.length, 0];
      if (input.pressed("up")) [at, levelAt] = [(at + games.length - 1) % games.length, 0];
      if (input.pressed("right")) levelAt = Math.min(games[at].levels - 1, levelAt + 1);
      if (input.pressed("left")) levelAt = Math.max(0, levelAt - 1);
      if (input.pressed("a")) play();
      if (input.pressed("b") && onClose) onClose();
    };
    raf = requestAnimationFrame(loop);
  });
  // keep the picked level in view when a game has more levels than fit
  $effect(() => {
    void at;
    void levelAt;
    document.querySelector(".arcade .lv.on")?.scrollIntoView({ block: "nearest" });
  });
  onDestroy(() => {
    cancelAnimationFrame(raf);
    input?.dispose();
  });
</script>

{#if playing}
  <Minigame def={playing.def} mode="arcade" from={playing.from} {imageUrl} {records} {volume} {soundUrl} {voiceVolume} {music} {touchButtons} onDone={() => (playing = null)} />
{:else}
  <div class="arcade" style:background-image={backdrop ? `url('${backdrop}')` : null} in:fade={{ duration: 200 }}>
    <div class="card page">
      <h1>Minigames</h1>
      <p class="sub">Pick a game and a level. Tristan and Henry take turns.</p>
      <ol>
        {#each games as def, i (def.id)}
          {@const best = starsOf(def, version)}
          <li class:at={at === i} class:locked={!open(def)}>
            <button class="row" onclick={() => { at = i; levelAt = 0; }} ondblclick={() => play(i, 0)}>
              <span class="name">{def.title}</span>
              <span class="place">{open(def) ? def.place : "Not reached in the story yet"}</span>
            </button>
            <div class="levels">
              {#each Array.from({ length: def.levels }, (_, n) => n) as n (n)}
                <button class="lv" class:on={at === i && levelAt === n} onclick={() => { at = i; levelAt = n; play(i, n); }} disabled={!open(def)}>
                  <span>{def.levelName(n)}</span>
                  <span class="stars">{"★".repeat(best[n] ?? 0)}{"☆".repeat(3 - (best[n] ?? 0))}</span>
                </button>
              {/each}
            </div>
          </li>
        {/each}
      </ol>
      <p class="keys">
        <span class="glyph">▲▼</span> game <span class="glyph">◀ ▶</span> level <span class="glyph">A</span> play
        {#if onClose}<button class="pill back" onclick={onClose}><span class="glyph">B</span> Back</button>{/if}
      </p>
    </div>
  </div>
{/if}

<style>
  .arcade {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    z-index: 5;
    display: grid;
    place-items: center;
    background: radial-gradient(ellipse at 30% 20%, #4a321c, #120a04 70%) center / cover;
    font-family: var(--body);
    color: var(--cocoa);
    pointer-events: auto;
  }

  .page {
    width: 1500px;
    max-height: 960px;
    box-sizing: border-box;
    padding: 40px 60px 30px;
    overflow: auto;
  }

  h1 {
    margin: 0;
    font-family: var(--display);
    font-size: 60px;
    color: var(--coral);
    text-align: center;
  }

  .sub {
    margin: 4px 0 24px;
    text-align: center;
    font-size: 30px;
    color: var(--latte);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  li {
    position: relative;
    padding: 16px 24px 16px 80px;
    border-radius: 4px;
    background: var(--leaf);
    box-shadow: 0 0 0 2px rgb(59 38 19 / 0.25);
  }

  li.at {
    background: var(--mint);
    box-shadow: 0 0 0 2px var(--ink-line), 0 0 0 5px var(--mint-deep), 0 0 0 7px var(--ink-line);
  }

  li.at::before {
    content: "";
    position: absolute;
    left: 18px;
    top: 26px;
    width: 46px;
    height: 46px;
    background: var(--seal) center / contain no-repeat;
  }

  li.locked {
    opacity: 0.5;
  }

  .row {
    display: flex;
    align-items: baseline;
    gap: 24px;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }

  .name {
    font-family: var(--display);
    font-size: 40px;
    font-weight: 700;
  }

  .place {
    font-size: 26px;
    color: var(--latte);
  }

  .levels {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 12px;
  }

  .lv {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 150px;
    padding: 8px 14px;
    border: 0;
    border-radius: 3px;
    background: var(--sand);
    box-shadow: 0 0 0 2px var(--ink-line);
    font-size: 24px;
    cursor: pointer;
  }

  .lv.on {
    background: var(--coral);
    color: #fff;
  }

  .stars {
    color: var(--mint-deep);
    letter-spacing: 0.12em;
  }

  .lv.on .stars {
    color: var(--mint);
  }

  .keys {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    margin: 24px 0 0;
    font-size: 26px;
    color: var(--latte);
  }

  .glyph {
    display: inline-grid;
    place-items: center;
    min-width: 40px;
    height: 40px;
    padding: 0 8px;
    box-sizing: border-box;
    border-radius: 20px;
    background: var(--cocoa);
    color: var(--mint);
    box-shadow: 0 0 0 2px var(--gold);
    font-family: var(--display);
    font-size: 20px;
    font-weight: 700;
  }

  .back {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-left: 40px;
    padding: 8px 18px;
    font-size: 26px;
  }
</style>
