<!--
  What you can say: pills stacked above the right end of the dialogue box, under a tab with the
  player's own name once the story has asked for it. They arrive one after another. The number
  keys pick them.
-->
<script lang="ts">
  import { getContext } from "svelte";
  import { fly } from "svelte/transition";
  import { motion, view, type Actions } from "../view.svelte";

  const actions = getContext<Actions>("actions");
</script>

<div id="choices">
  {#if view.player && view.choices.length}<b id="you">{view.player}</b>{/if}
  {#each view.choices as label, index (index + label)}
    <button class="pill" onclick={() => actions.pick(index)} in:fly={{ x: 30, duration: motion(220), delay: motion(index * 60) }}>
      <kbd>{index + 1}</kbd>
      <span>{label}</span>
    </button>
  {/each}
</div>

<style>
  #choices {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    width: 660px;
    font-size: 1.1em;
    pointer-events: auto;
  }

  #choices:empty {
    display: none;
  }

  /* A long list never runs off the top of the stage: it scrolls inside it. */
  #choices {
    /* a long list scrolls */
    max-height: 470px;
    overflow-y: auto;
    padding: 6px 6px 6px 0;
  }


  button {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.42em 1.1em 0.46em 0.5em;
    border-radius: 1.2em; /* stays soft when a long line wraps */
    background: var(--glass);
    box-shadow: var(--shadow);
    line-height: 1.25;
    text-align: left;
  }


  /* Whose lines these are: the player's own name, on a tab like the speaker's. */
  b {
    align-self: flex-start;
    margin: 0 0 -0.15em 0.9em;
    padding: 0.1em 0.9em 0.14em;
    border-radius: 999px;
    background: var(--coral);
    box-shadow: var(--shadow);
    color: #fff;
    font-family: var(--display);
    font-size: 0.8em;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  /* The key that picks this line. */
  kbd {
    flex: none;
    width: 1.7em;
    border-radius: 50%;
    background: var(--coral);
    color: #fff;
    font: inherit;
    font-size: 0.72em;
    font-weight: 600;
    line-height: 1.7em;
    text-align: center;
  }

  /* No keyboard on a touch screen, so no key hints. */
  @media (hover: none) {
    kbd {
      display: none;
    }

    button {
      padding-left: 1.1em;
    }
  }

  :global(#stage.portrait) #choices {
    width: 100%;
    gap: 0.55em;
    font-size: 1.05em;
  }

  :global(#stage.portrait) #choices button {
    padding-block: 0.6em 0.64em;
  }
</style>
