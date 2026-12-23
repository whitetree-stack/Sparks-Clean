<!--
  The title screen and the pause menu: a vellum page with the name at the top
  and a column of choices, the one pointed at marked with a wax seal. Opening
  Save, Load, History, Settings or Extras swaps that page for a larger one.

  On the title screen the page hangs down the left side like a banner, over a
  picture that fills the screen. A looping clip fades in over the picture once
  it has a frame to show; if it can't play, the picture simply stays.
-->
<script lang="ts">
  import { getContext } from "svelte";
  import { scale } from "svelte/transition";
  import { motion, view, type Actions, type Panel } from "../view.svelte";
  import Extras from "./Extras.svelte";
  import History from "./History.svelte";
  import Settings from "./Settings.svelte";
  import Slots from "./Slots.svelte";

  const actions = getContext<Actions>("actions");
  const onTitle = $derived(view.screen !== "game");
  const names: Record<Panel, string> = {
    save: "Save",
    load: "Load",
    history: "History",
    settings: "Settings",
    extras: "Extras",
  };
  const pop = () => ({ start: 0.95, duration: motion(180) });

  /** The title clip has put a frame on screen. Until then the picture shows, not an empty video box. */
  let clipShown = $state(false);
  let clipEl = $state<HTMLVideoElement>();

  function awaitFrame(el: HTMLVideoElement) {
    clipShown = false;
    const shown = () => (clipShown = true);
    if ("requestVideoFrameCallback" in el) el.requestVideoFrameCallback(shown);
    else (el as HTMLVideoElement).addEventListener("timeupdate", shown, { once: true });
  }

  /** Closing the lid can leave the clip paused; carry on when the game is back in front. */
  function resumeClip() {
    if (!document.hidden && clipEl?.paused) void clipEl.play().catch(() => {});
  }

  // "Sparks of the Beacon" is set as two big words with a small "of the" between them.
  const titleParts = $derived(view.title.match(/^(.+?)\s+(of the|of)\s+(.+)$/i));
</script>

<svelte:document onvisibilitychange={resumeClip} />

{#snippet page(panel: Panel, disabled = false)}
  <button class="pill" {disabled} onclick={() => actions.openPanel(panel)}>{names[panel]}</button>
{/snippet}

<div id="menu" class:title={onTitle}>
  {#if onTitle}
    <div class="frame dotted">
      {#if view.titleImage}<img src={view.titleImage} alt="" />{/if}
      {#if view.titleClip}
        <!-- Muted, so it may play before the first click. -->
        <video bind:this={clipEl} use:awaitFrame class:shown={clipShown} src={view.titleClip} muted loop autoplay playsinline disablepictureinpicture></video>
      {/if}
    </div>
  {/if}

  {#if view.panel}
    {#key view.panel}
      <section class="card" in:scale={pop()}>
        <header>
          <button class="pill" onclick={() => actions.openPanel(null)}>Back</button>
          <h2>{names[view.panel]}</h2>
        </header>
        <div class="content dotted">
          {#if view.panel === "save" || view.panel === "load"}
            <Slots mode={view.panel} />
          {:else if view.panel === "history"}
            <History />
          {:else if view.panel === "settings"}
            <Settings />
          {:else}
            <Extras />
          {/if}
        </div>
      </section>
    {/key}
  {:else}
    <nav class="card" in:scale={pop()}>
      {#if onTitle && view.titleLogo}
        <h1 class="logo art"><img src={view.titleLogo} alt={view.title} /></h1>
      {:else if onTitle && titleParts}
        <h1 class="logo"><span>{titleParts[1]}</span><small>{titleParts[2]}</small><span>{titleParts[3]}</span></h1>
      {:else}
        <h1>{onTitle ? view.title : "Paused"}</h1>
      {/if}
      <div class="list dotted">
        {#if view.screen === "loading"}
          <p class="loading">{view.loading}</p>
        {:else if onTitle}
          {#if view.autosave}
            <button id="continue" class="pill" onclick={actions.continueGame}>
              Continue
              <small>{view.autosave.label || "From the beginning"}</small>
            </button>
          {/if}
          <button id="start" class="pill" onclick={actions.newGame}>New game</button>
          {@render page("load")}
          {@render page("settings")}
          {#if view.unlocks.length > 0}{@render page("extras")}{/if}
          {#if view.hasGames}<button id="minigames" class="pill" onclick={() => actions.arcade(true)}>Minigames</button>{/if}
          {#if view.canQuit}<button class="pill" onclick={actions.quit}>Quit</button>{/if}
        {:else}
          <button id="menu-resume" class="pill" onclick={actions.closeMenu}>Resume</button>
          {@render page("save", !view.canSave)}
          {@render page("load")}
          {@render page("history")}
          {@render page("settings")}
          <button id="menu-back" class="pill" disabled={!view.canGoBack} onclick={actions.back}>
            Back to last choice
          </button>
          {#if view.dev.offered}<button class="pill" onclick={() => actions.dev(true)}>{view.dev.on ? "Jump somewhere else" : "Dev mode"}</button>{/if}
          {#if view.dev.on}
            <button class="pill" onclick={() => actions.dev(false)}>Leave dev mode</button>
          {:else}
            <button id="menu-title" class="pill" onclick={actions.toTitle}>Title screen</button>
          {/if}
        {/if}
      </div>
    </nav>
    {#if onTitle && view.dev.offered}<button id="dev" class="pill" onclick={() => actions.dev(true)}>Dev mode</button>{/if}
  {/if}
</div>

<style>
  #menu {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--shade);
  }

  #menu.title {
    justify-content: flex-start;
    padding-left: 150px;
    background: none;
  }

  /* --- behind the title screen ------------------------------------------- */

  .frame {
    position: absolute;
    inset: 0;
    background-color: var(--mint);
  }

  .frame img,
  .frame video {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .frame video {
    opacity: 0;
    transition: opacity 0.8s linear;
  }

  .frame video.shown {
    opacity: 1;
  }

  /* --- the menu page ------------------------------------------------------ */

  nav {
    position: relative;
    width: 700px;
    padding: 0.6em 0 0.4em;
  }

  /* On the title screen, a long page hanging from the top edge, cut to a point at the bottom like a banner. */
  :global(#stage:not(.portrait)) #menu.title {
    align-items: flex-start;
    padding-left: 130px;
  }

  :global(#stage:not(.portrait)) .title nav {
    width: 660px;
    height: 1000px;
    padding: 90px 0 0;
    clip-path: polygon(-20px -20px, calc(100% + 20px) -20px, calc(100% + 20px) 100%, 50% 92%, -20px 100%);
  }

  h1,
  header {
    margin: 0;
  }

  h1 {
    padding: 0.3em 0.8em 0.1em;
    color: var(--ink-line);
    font-family: var(--display);
    font-size: 2.1em;
    font-weight: 700;
    line-height: 1.05;
    text-align: center;
    overflow-wrap: break-word;
  }

  /* A gold rule under the heading. */
  h1::after {
    content: "";
    display: block;
    height: 4px;
    margin: 0.35em 1.5em 0;
    background: linear-gradient(90deg, transparent, var(--gold), transparent);
  }

  /* The game's name: two big decorated words, their first letters in oxblood, and a small "of the" between. */
  .logo span {
    display: block;
    color: var(--cocoa);
    font-family: var(--fancy);
    font-size: 1.6em;
    font-weight: 700;
    line-height: 1;
  }

  .logo span::first-letter {
    color: var(--coral);
  }

  .logo small {
    display: block;
    color: #8a5a1e;
    font-family: var(--body);
    font-size: 0.6em;
    font-style: italic;
    font-weight: 600;
    line-height: 1.4;
  }

  /* The lettered name as a picture: as wide as the typed one, with a thin edge added so it reads on the vellum. */
  .logo.art {
    padding: 0.35em 1.2em 0;
  }

  .logo.art img {
    display: block;
    width: 100%;
    max-height: 4.6em;
    object-fit: contain;
    /* A thin brown edge so the gold holds up on the pale page. */
    filter: drop-shadow(0 0 1.5px rgba(74, 42, 12, 0.55));
  }

  .logo::after {
    margin-top: 0.5em;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 0.25em;
    padding: 0.8em 3.2em 1.4em;
  }

  /* The choices are lines written on the page, not buttons: the one pointed at turns oxblood and gets the seal. */
  .list .pill {
    position: relative;
    padding: 0.22em 0.4em 0.26em 1.5em;
    background: none;
    box-shadow: none;
    font-size: 1.35em;
    font-weight: 600;
    line-height: 1.2;
    text-align: left;
  }

  .list .pill:focus-visible,
  .list .pill:focus,
  .list .pill:hover:not(:disabled) {
    outline: none;
    background: none;
    box-shadow: none;
    color: var(--coral);
    transform: none;
  }

  .list .pill:focus-visible::before,
  .list .pill:focus::before,
  .list .pill:hover:not(:disabled)::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0.3em;
    width: 1em;
    height: 1em;
    background: var(--seal) center / contain no-repeat;
  }

  /* The line the autosave returns to, under "Continue". */
  .list small {
    display: block;
    overflow: hidden;
    color: var(--latte);
    font-family: var(--body);
    font-size: 0.55em;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .loading {
    margin: 0.6em 0;
    color: var(--latte);
    font-family: var(--display);
    font-size: 1.15em;
    text-align: center;
  }

  /* --- a page -------------------------------------------------------------- */

  section {
    position: absolute;
    inset: 110px 190px 70px; /* room above for a notice such as "Saved" */
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  /* A page's heading sits on a band of darker vellum, ruled off in ink and gold. */
  header {
    position: relative;
    background: linear-gradient(#eadcb4, #dcc58f);
    box-shadow: 0 3px 0 var(--ink-line), 0 6px 0 var(--gold), 0 9px 0 var(--ink-line);
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.5em 1em 0.55em;
  }

  header button {
    position: absolute;
    left: 1.2em;
    padding: 0.25em 1.1em 0.3em;
    background: var(--cream);
    font-size: 0.85em;
  }

  h2 {
    margin: 0;
    color: var(--coral);
    font-family: var(--display);
    font-size: 1.7em;
    font-weight: 600;
    line-height: 1.1;
  }

  .content {
    flex: 1;
    min-height: 0;
    padding: 1.1em 1.4em 1.3em;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* --- upright ------------------------------------------------------------- */

  :global(#stage.portrait) nav {
    width: 900px;
  }

  /* On the title screen the clip keeps to the band where video plays. */
  :global(#stage.portrait) #menu.title {
    align-items: flex-start;
    justify-content: center;
    padding: 880px 0 0;
    background: #000;
  }

  :global(#stage.portrait) .frame {
    inset: 200px 0 auto 0;
    height: 608px;
  }

  :global(#stage.portrait) .list {
    padding-inline: 2em;
  }

  :global(#stage.portrait) .list button {
    padding-block: 0.5em 0.54em;
  }

  :global(#stage.portrait) section {
    inset: 60px 40px;
  }

  /* Out of the banner's way: only there while the device is unlocked. */
  #dev {
    position: absolute;
    right: 40px;
    bottom: 36px;
  }
</style>
