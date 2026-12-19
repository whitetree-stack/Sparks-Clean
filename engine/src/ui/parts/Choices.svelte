<!--
  What you can say: slips of vellum stacked in the middle, above the dialogue box, under a ribbon with the
  player's own name once the story has asked for it. The one pointed at gains a gold-leaf frame and a wax seal. They arrive one after another. The number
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
    <button class="pill" onclick={() => actions.pick(index)} in:fly={{ y: 24, duration: motion(220), delay: motion(index * 60) }}>
      <kbd>{index + 1}</kbd>
      <span>{label}</span>
    </button>
  {/each}
</div>

<style>
  #choices {
    display: flex;
    flex-direction: column;
    align-self: center;
    gap: 0.55em;
    width: 1080px;
    font-size: 1.45em;
    pointer-events: auto;
    /* A long list never runs off the top of the stage: it scrolls inside it. Room at the sides for the seal and frame. */
    max-height: 560px;
    overflow-y: auto;
    padding: 14px 40px;
  }

  #choices:empty {
    display: none;
  }

  button {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.6em;
    min-height: 2.1em;
    padding: 0.3em 2em 0.34em;
    border-radius: 3px;
    background: var(--paper);
    box-shadow: inset 0 0 30px rgb(125 82 30 / 0.3), 0 0 0 3px var(--ink-line), 0 10px 22px rgb(0 0 0 / 0.45);
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
  }

  /* Pointed at (pointer, keys or gamepad): a gold-leaf frame, oxblood ink and the seal at its left edge. */
  #choices button:focus-visible,
  #choices button:focus,
  #choices button:hover:not(:disabled) {
    outline: none;
    background: var(--paper);
    color: var(--coral);
    box-shadow: inset 0 0 30px rgb(125 82 30 / 0.25), 0 0 0 3px var(--ink-line), 0 0 0 8px var(--mint-deep), 0 0 0 11px var(--ink-line), 0 12px 26px rgb(0 0 0 / 0.5);
    transform: none;
  }

  button:focus-visible::before,
  button:focus::before,
  button:hover::before {
    content: "";
    position: absolute;
    left: -0.62em;
    top: 50%;
    width: 1.1em;
    height: 1.1em;
    transform: translateY(-50%);
    background: var(--seal) center / contain no-repeat;
  }

  /* Whose lines these are: the player's own name, on a ribbon like the speaker's. */
  b {
    align-self: flex-start;
    margin: 0 0 -0.15em 0.9em;
    padding: 0.2em 1.4em 0.28em 0.8em;
    border-top: 3px solid var(--gold);
    background: var(--coral);
    color: #f8e9c4;
    clip-path: polygon(0 0, 100% 0, calc(100% - 0.6em) 50%, 100% 100%, 0 100%);
    font-family: var(--display);
    font-size: 0.7em;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  /* The key that picks this line: a small ink roundel. */
  kbd {
    position: absolute;
    left: 1.1em;
    flex: none;
    width: 1.5em;
    border-radius: 50%;
    background: var(--ink-line);
    color: var(--cream);
    font: inherit;
    font-size: 0.6em;
    font-weight: 700;
    line-height: 1.5em;
    text-align: center;
  }

  /* No keyboard on a touch screen, so no key hints. */
  @media (hover: none) {
    kbd {
      display: none;
    }
  }

  :global(#stage.portrait) #choices {
    width: 100%;
    gap: 0.55em;
    font-size: 1.15em;
    padding-inline: 30px;
  }

  :global(#stage.portrait) #choices button {
    padding-block: 0.5em 0.54em;
  }
</style>
