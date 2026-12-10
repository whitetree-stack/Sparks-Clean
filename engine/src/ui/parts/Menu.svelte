<!--
  The title screen and the pause menu: one rounded card with the name in a
  mint band and a column of pill buttons. Opening Save, Load, History,
  Settings or Extras swaps that card for a larger one holding the page.

  On the title screen the card sits to the left, over a clip (or picture)
  that fills the screen.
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
</script>

{#snippet page(panel: Panel, disabled = false)}
  <button class="pill" {disabled} onclick={() => actions.openPanel(panel)}>{names[panel]}</button>
{/snippet}

<div id="menu" class:title={onTitle}>
  {#if onTitle}
    <div class="frame dotted">
      {#if view.titleClip}
        <!-- Muted, so it may play before the first click. -->
        <video src={view.titleClip} muted loop autoplay playsinline disablepictureinpicture></video>
      {:else if view.titleImage}
        <img src={view.titleImage} alt="" />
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
      <h1>{onTitle ? view.title : "Paused"}</h1>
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
          <button id="menu-title" class="pill" onclick={actions.toTitle}>Title screen</button>
        {/if}
      </div>
    </nav>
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
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* --- the menu card ------------------------------------------------------ */

  nav {
    position: relative;
    width: 700px;
    overflow: hidden;
  }

  .title nav {
    background-color: var(--glass);
  }

  h1,
  header {
    margin: 0;
    background: var(--mint);
  }

  h1 {
    padding: 0.42em 0.8em 0.46em;
    color: var(--coral);
    font-family: var(--display);
    font-size: 2.1em;
    font-weight: 600;
    line-height: 1.05;
    text-align: center;
    overflow-wrap: break-word;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    padding: 1.1em 3.2em 1.5em;
  }

  .list button {
    padding: 0.36em 1em 0.4em;
    font-size: 1.15em;
    line-height: 1.2;
  }

  /* The line the autosave returns to, under "Continue". */
  small {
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

  header {
    position: relative;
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
</style>
