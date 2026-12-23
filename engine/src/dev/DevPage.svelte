<!--
  The dev page: jump to any scene, line, choice or minigame level. Only reachable while the device is unlocked
  (src/shell/device.ts), and nothing done after a jump is kept (src/shell/sandbox.ts).

  Two lists, for the pad: scenes (or games) on the left, what is in the one picked on the right.
-->
<script module lang="ts">
  /** Where the page was left, so the next jump starts from there. */
  const last = { tab: "story" as "story" | "games", scene: 0, lit: "", game: 0, level: 0 };
</script>

<script lang="ts">
  import { getContext, onDestroy, onMount, tick } from "svelte";
  import type { MinigameHost } from "../game";
  import Minigame from "../minigames/framework/Minigame.svelte";
  import { Input, type Button } from "../minigames/framework/input";
  import { GAMES, gameById } from "../minigames/registry";
  import { view, type Actions } from "../ui/view.svelte";
  import type { AtlasScene, Moment } from "./atlas";

  let { games }: { games: MinigameHost } = $props();
  const actions = getContext<Actions>("actions");

  // --- names --------------------------------------------------------------

  const CHAPTERS: Record<string, string> = {
    prologue: "The beginning",
    region_1_library: "The Luminous Library",
    navigation_hub: "The Crossroads",
    travel: "On the way to a region",
    region_2_valley: "The Ironwood Valley",
    region_3_conservatory: "The Crystal Conservatory",
    region_4_clocktower: "The Celestial Clocktower",
    region_5_skybridge: "The Eternal Skybridge",
  };
  /** Names for the scenes whose own say too little; the others are worded from the script. */
  const SCENES: Record<string, string> = {
    "prologue": "The opening film",
    "prologue.the_realm": "Arriving in the realm",
    "prologue.armor": "The armor",
    "prologue.attire_questions": "Questions for Pipwick",
    "navigation_hub.choose": "After the library",
    "navigation_hub.bedimurk_on_the_road": "Two lanterns: Bedimurk on the road",
    "navigation_hub.pipwick_confesses": "Three lanterns: Pipwick confesses",
    "navigation_hub.finale": "Four lanterns",
    "navigation_hub.ready": "Ready for the Skybridge?",
    "travel": "Traveling by lantern",
    "region_1_library.rune_decode": "Decoding the runes",
    "region_2_valley.valley_choice_loop": "Ideas for the vines",
    "region_2_valley.valley_after_choices": "The Sparkfire Cutter and the climb",
    "region_5_skybridge.skybridge_boss": "Bedimurk's darkness",
    "region_5_skybridge.skybridge_victory": "Reaching Bedimurk",
    "region_5_skybridge.game_epilogue": "Waking up: the ending",
  };
  const words = (id: string) => (id.charAt(0).toUpperCase() + id.slice(1)).replace(/_/g, " ");
  const chapterOf = (scene: AtlasScene) => CHAPTERS[scene.knot] ?? words(scene.knot);
  /** "valley_after_choices" in region_2_valley: "After choices". What comes before a knot's first stitch: "Arriving". */
  const nameOf = (scene: AtlasScene) => {
    if (SCENES[scene.id]) return SCENES[scene.id];
    const region = scene.knot.split("_").pop()!;
    return scene.stitch ? words(scene.stitch.replace(new RegExp(`^(${region}|game)_`), "")) : "Arriving";
  };
  const litName = (variable: string) => words(variable.replace(/_complete$/, ""));

  // --- what is picked -----------------------------------------------------

  let tab = $state(last.tab);
  let scenes = $state.raw<AtlasScene[]>([]);
  let problem = $state("");
  let sceneAt = $state(last.scene);
  /** Which lanterns are lit, for scenes that can be reached with different ones (the entry's variables, joined). */
  let lit = $state(last.lit);
  let moments = $state.raw<Moment[]>([]);
  let gameAt = $state(last.game);
  let levelAt = $state(last.level);
  let momentAt = $state(0);
  let side = $state<"left" | "right">("left");
  let playing = $state<{ id: string; from: number } | null>(null);
  // The same host for the life of the page.
  // svelte-ignore state_referenced_locally
  const records = games.records();

  const scene = $derived<AtlasScene | undefined>(scenes[sceneAt]);
  const entry = $derived(scene && (scene.entries.find((e) => e.lit.join() === lit) ?? scene.entries[0]));
  const game = $derived(GAMES[gameAt]);

  onMount(async () => {
    try {
      scenes = await games.atlas().scenes();
      sceneAt = Math.min(sceneAt, scenes.length - 1);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
  });

  // The lines of the scene pointed at, once the pointer rests: working them out plays the scene through.
  $effect(() => {
    const [of, from] = [scene, entry];
    moments = [];
    momentAt = 0;
    if (!of || !from) return;
    const timer = setTimeout(() => (moments = games.atlas().moments(of, from)), 90);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    void [tab, side, sceneAt, gameAt, momentAt, levelAt, scenes, moments];
    void tick().then(() => document.querySelectorAll("#dev-page .row.at").forEach((row) => row.scrollIntoView({ block: "nearest" })));
  });

  onDestroy(() => Object.assign(last, { tab, scene: sceneAt, lit, game: gameAt, level: levelAt }));

  // --- moving about -------------------------------------------------------

  const clamp = (n: number, count: number) => Math.max(0, Math.min(count - 1, n));
  const wrap = (n: number, count: number) => (n + count) % Math.max(1, count);

  function pickScene(index: number): void {
    sceneAt = index;
  }
  function pickGame(index: number): void {
    gameAt = index;
    levelAt = 0;
  }

  /** One step; `held` is a held direction repeating, which stops at the ends instead of going round. */
  function move(by: number, held: boolean): void {
    const next = held ? clamp : wrap;
    if (tab === "story" && side === "left") pickScene(next(sceneAt + by, scenes.length));
    else if (tab === "story") momentAt = next(momentAt + by, moments.length);
    else if (side === "left") pickGame(next(gameAt + by, GAMES.length));
    else levelAt = next(levelAt + by, game.levels);
  }

  /** The first scene of the chapter before or after. */
  function chapter(by: 1 | -1): void {
    if (tab !== "story" || !scene) return;
    side = "left";
    const starts = scenes.flatMap((s, i) => (i === 0 || s.knot !== scenes[i - 1].knot ? [i] : []));
    const now = starts.filter((i) => i <= sceneAt).length - 1;
    pickScene(starts[by < 0 && sceneAt > starts[now] ? now : clamp(now + by, starts.length)]);
  }

  function nextLit(): void {
    if (tab !== "story" || !scene || !entry || scene.entries.length < 2) return;
    lit = scene.entries[wrap(scene.entries.indexOf(entry) + 1, scene.entries.length)].lit.join();
  }

  function setTab(to: typeof tab): void {
    tab = to;
    side = "left";
  }

  async function go(): Promise<void> {
    if (tab === "games") {
      const from = side === "left" ? 0 : levelAt;
      await actions.keepNothing();
      playing = { id: game.id, from };
      return;
    }
    const to = side === "left" ? entry?.at : moments[momentAt]?.at;
    if (to) actions.jump(to);
  }

  let input: Input | null = null;
  let raf = 0;
  /** Frames to ignore after a minigame, so the press that ended it doesn't start another. */
  let settle = 0;
  let repeatAt = 0;
  onMount(() => {
    input = new Input();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (playing) return void (settle = 20); // the game reads its own input
      input!.poll();
      if (settle > 0) return void settle--;
      const pressed = (button: Button) => input!.pressed(button);
      const by = input!.held("down") ? 1 : input!.held("up") ? -1 : 0;
      if (pressed("down") || pressed("up")) {
        move(by, false);
        repeatAt = now + 380;
      } else if (by && now >= repeatAt) {
        move(by, true);
        repeatAt = now + 70;
      }
      if (pressed("right") && (tab === "games" || moments.length)) side = "right";
      if (pressed("left")) side = "left";
      if (pressed("l1") || pressed("r1")) setTab(tab === "story" ? "games" : "story");
      if (pressed("l2")) chapter(-1);
      if (pressed("r2")) chapter(1);
      if (pressed("x")) nextLit();
      if (pressed("a")) void go();
      if (pressed("b") || pressed("start")) {
        if (side === "right" && !pressed("start")) side = "left";
        else actions.dev(false);
      }
    };
    raf = requestAnimationFrame(loop);
  });
  onDestroy(() => {
    cancelAnimationFrame(raf);
    input?.dispose();
  });
</script>

{#if playing}
  <Minigame def={gameById(playing.id)!} mode="arcade" from={playing.from} imageUrl={games.imageUrl} {records} volume={games.volume}
    soundUrl={games.soundUrl} voiceVolume={games.voiceVolume} music={games.music} touchButtons={games.touchButtons} onDone={() => (playing = null)} />
{:else}
  <div id="dev-page" style:background-image={view.titleImage ? `url('${view.titleImage}')` : null}>
    <div class="card page">
      <header>
        <h1>Dev mode</h1>
        <button class="tab" class:on={tab === "story"} onclick={() => setTab("story")}>Story</button>
        <button class="tab" class:on={tab === "games"} onclick={() => setTab("games")}>Minigames</button>
        <p>Nothing you do from here is kept.<br />Your real save and stars stay as they are.</p>
      </header>

      <div class="lists">
        <div class="list" class:here={side === "left"}>
          {#if problem}
            <p class="wait">The story could not be read: {problem}</p>
          {:else if tab === "story"}
            {#each scenes as s, i (s.id)}
              {#if i === 0 || s.knot !== scenes[i - 1].knot}<h2>{chapterOf(s)}</h2>{/if}
              <button class="row" class:at={sceneAt === i} tabindex="-1" onclick={() => { side = "left"; if (sceneAt === i) void go(); else pickScene(i); }}>
                <span>{nameOf(s)}</span>
                {#each s.games as id (id)}<small>★ {gameById(id)?.title ?? id}</small>{/each}
              </button>
            {:else}
              <p class="wait">Reading the whole story…</p>
            {/each}
          {:else}
            {#each GAMES as g, i (g.id)}
              <button class="row" class:at={gameAt === i} tabindex="-1" onclick={() => { side = "left"; pickGame(i); }}>
                <span>{g.title}</span><small>{g.levels} {g.levels === 1 ? "level" : "levels"}</small>
              </button>
            {/each}
          {/if}
        </div>

        <div class="list wide" class:here={side === "right"}>
          {#if tab === "story"}
            {#if entry?.lit.length}
              <button class="lit" tabindex="-1" onclick={nextLit}>
                <span>Lanterns lit: {entry.lit.map(litName).join(", ")}</span>
                {#if scene && scene.entries.length > 1}<span><i class="glyph">X</i> {scene.entries.indexOf(entry) + 1} of {scene.entries.length}</span>{/if}
              </button>
            {/if}
            {#each moments as moment, i (i)}
              <button class="row moment {moment.kind}" class:at={momentAt === i} tabindex="-1" onclick={() => { side = "right"; momentAt = i; void go(); }}>
                {#if moment.kind === "game"}<b>★ {gameById(moment.id!)?.title ?? moment.id}, after this line</b>
                {:else if moment.kind === "clip"}<b>Film: {words(moment.id!.split("/").pop()!)}</b>
                {:else if moment.kind === "choice"}<b>Choice</b>{/if}
                {#if moment.text}<span>{moment.text}</span>{/if}
              </button>
            {/each}
          {:else}
            {#each Array.from({ length: game.levels }, (_, n) => n) as n (n)}
              <button class="row" class:at={levelAt === n} tabindex="-1" onclick={() => { side = "right"; levelAt = n; void go(); }}>
                <span>{game.levelName(n)}</span>
                {#if n < (game.storyLevels ?? game.levels)}<small>in the story</small>{/if}
              </button>
            {/each}
          {/if}
        </div>
      </div>

      <footer>
        <span><i class="glyph">A</i> {side === "left" ? "Start from the top" : "Start here"}</span>
        <span><i class="glyph">◀ ▶</i> {tab === "story" ? "Scenes / lines" : "Games / levels"}</span>
        <span><i class="glyph">L1 R1</i> Story / Minigames</span>
        {#if tab === "story"}<span><i class="glyph">L2 R2</i> Chapter</span>{/if}
        <button onclick={() => actions.dev(false)}><i class="glyph">B</i> {view.dev.on ? "Leave dev mode" : "Back"}</button>
      </footer>
    </div>
  </div>
{/if}

<style>
  #dev-page {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 15;
    display: grid;
    place-items: center;
    width: 1920px;
    height: 1080px;
    background: #120a04 center / cover;
    color: var(--cocoa);
    font-family: var(--body);
    font-size: 30px;
    pointer-events: auto;
  }

  .page {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 1800px;
    height: 1000px;
    box-sizing: border-box;
    padding: 28px 44px 24px;
  }

  header,
  footer {
    display: flex;
    align-items: center;
    gap: 20px;
  }

  h1 {
    margin: 0 20px 0 0;
    color: var(--coral);
    font-family: var(--display);
    font-size: 50px;
  }

  header p {
    margin: 0 0 0 auto;
    color: var(--latte);
    font-size: 25px;
    line-height: 1.15;
    text-align: right;
  }

  button {
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .tab {
    padding: 6px 28px 8px;
    border: 0;
    border-radius: 4px;
    background: var(--sand);
    box-shadow: 0 0 0 2px var(--ink-line);
  }

  .tab.on {
    background: var(--coral);
    color: #fff;
  }

  .lists {
    display: flex;
    flex: 1;
    gap: 24px;
    min-height: 0;
  }

  .list {
    position: relative;
    width: 620px;
    box-sizing: border-box;
    padding: 12px;
    overflow: auto;
    border-radius: 4px;
    background: var(--leaf);
    box-shadow: inset 0 0 0 2px rgb(59 38 19 / 0.25);
  }

  .list.wide {
    flex: 1;
    width: 0;
  }

  .list.here {
    box-shadow: inset 0 0 0 4px var(--gold);
  }

  h2 {
    margin: 16px 8px 6px;
    color: var(--coral);
    font-family: var(--display);
    font-size: 27px;
  }

  h2:first-child {
    margin-top: 2px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 16px;
    width: 100%;
    padding: 7px 16px 9px;
    border: 0;
    border-radius: 4px;
    background: none;
    line-height: 1.15;
    text-align: left;
    scroll-margin: 60px;
  }

  .row.at {
    background: var(--sand);
  }

  .here .row.at {
    background: var(--mint);
    box-shadow: 0 0 0 3px var(--ink-line);
  }

  .row small {
    color: var(--latte);
    font-size: 25px;
  }

  .moment b {
    width: 100%;
    color: var(--coral);
    font-size: 25px;
  }

  .lit {
    display: flex;
    justify-content: space-between;
    width: 100%;
    margin-bottom: 8px;
    padding: 6px 16px 9px;
    border: 0;
    border-bottom: 2px solid var(--gold);
    background: none;
    color: var(--latte);
    font-size: 26px;
    text-align: left;
  }

  .wait {
    margin: 20px;
    color: var(--latte);
  }

  footer {
    justify-content: space-between;
    color: var(--latte);
    font-size: 26px;
  }

  footer button {
    padding: 0;
    border: 0;
    background: none;
  }

  .glyph {
    display: inline-block;
    min-width: 22px;
    padding: 2px 11px 4px;
    border-radius: 20px;
    background: var(--cocoa);
    box-shadow: 0 0 0 2px var(--gold);
    color: var(--mint);
    font-family: var(--display);
    font-size: 20px;
    font-style: normal;
    font-weight: 700;
    text-align: center;
  }
</style>
