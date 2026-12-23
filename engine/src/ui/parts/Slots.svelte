<!--
  Save slots: a frame from where you were, with its caption underneath.
  Press one to load it or save into it.
-->
<script lang="ts">
  import { getContext } from "svelte";
  import { AUTO_SLOT, KEPT_SLOT, MANUAL_SLOTS, QUICK_SLOT, type SaveFile } from "../../engine/saves";
  import { view, type Actions } from "../view.svelte";

  let { mode }: { mode: "save" | "load" } = $props();
  const actions = getContext<Actions>("actions");

  // Autosave, quick save and the game before "New game" are written by the game, so they are only loaded.
  const shown = $derived(
    mode === "save" ? view.slots.filter(({ slot }) => MANUAL_SLOTS.includes(slot)) : view.slots.filter(({ slot, save }) => save || (slot !== KEPT_SLOT && slot !== QUICK_SLOT)),
  );

  /** The slot that has been pressed once and is asking before it is overwritten. */
  let asking = $state("");

  function press(slot: string, save: SaveFile | null, locked: boolean): void {
    // Written by a newer version of the game:
    // this one can neither read it nor may replace it.
    if (locked) return;
    if (mode === "load") return actions.load(slot);
    if (save && asking !== slot) {
      asking = slot;
      return;
    }
    asking = "";
    actions.save(slot);
  }

  function name(slot: string): string {
    if (slot === AUTO_SLOT) return "Autosave";
    if (slot === QUICK_SLOT) return "Quick save";
    if (slot === KEPT_SLOT) return "Before New game";
    return `Slot ${slot}`;
  }

  function caption(slot: string, save: SaveFile | null, newer: boolean, foreign: string): string {
    if (newer) return "From a newer version of the game";
    if (foreign) return "From another game";
    if (asking === slot) return "Save over this?";
    if (save) return save.label || "The beginning";
    return mode === "save" ? "Save here" : "Empty";
  }

  function savedOn(save: SaveFile): string {
    const date = new Date(save.savedAt);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }

  /** 754000 -> "12:34"; an hour or more -> "1:02:03". */
  function playTime(ms: number): string {
    const total = Math.floor(ms / 1000);
    const two = (n: number) => String(n).padStart(2, "0");
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    return h > 0 ? `${h}:${two(m)}:${two(total % 60)}` : `${m}:${two(total % 60)}`;
  }
</script>

<div class="slots">
  {#each shown as { slot, save, newer, foreign } (slot)}
    <button
      class="slot"
      class:asking={asking === slot}
      data-slot={slot}
      disabled={newer || foreign !== "" || (mode === "load" && !save)}
      onclick={() => press(slot, save, newer || foreign !== "")}
    >
      {#if save?.thumbnail}
        <img src={save.thumbnail} alt="" />
      {:else}
        <span class="blank"></span>
      {/if}
      <span class="caption">
        <strong>{name(slot)}</strong>
        <span>{caption(slot, save, newer, foreign)}</span>
        <small>{save ? `Played ${playTime(save.playMs)}` : ""}</small>
        <small>{save ? savedOn(save) : ""}</small>
      </span>
    </button>
  {/each}
</div>

<style>
  .slots {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 26px;
  }

  .slot {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 12px 12px 0;
    border: 0;
    border-radius: var(--round);
    background: var(--leaf);
    box-shadow: 0 4px 12px rgb(70 45 35 / 0.12);
    color: var(--cocoa);
    text-align: left;
    transition:
      background-color 120ms,
      transform 120ms;
  }

  .slot:focus-visible {
    background: var(--mint);
  }

  @media (hover: hover) {
    .slot:hover:not(:disabled) {
      background: var(--mint);
      transform: translateY(-3px);
    }
  }

  .slot:active:not(:disabled) {
    background: var(--mint-deep);
  }

  /* "Save over this?": the card stays vellum with dark ink, ringed in the seal's red, whether it is pointed at,
     focused or pressed (hover and focus used to turn it pale gold under white text). */
  .slot.asking,
  .slot.asking:focus-visible,
  .slot.asking:hover:not(:disabled),
  .slot.asking:active:not(:disabled) {
    background: var(--cream);
    box-shadow:
      0 0 0 4px var(--coral),
      0 4px 12px rgb(70 45 35 / 0.25);
    color: var(--cocoa);
  }

  .slot.asking .caption span {
    color: var(--coral);
    font-size: 0.75em;
  }

  .slot:disabled {
    box-shadow: none;
    opacity: 0.55;
  }

  img,
  .blank {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: 16px;
    background: var(--sand);
    object-fit: cover;
  }

  .caption {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    /* Chrome 101 (the Flip 2's WebView) doesn't stretch it to the button's width, so long captions ran into the
       next card: it is held to the card's width here. */
    width: 100%;
    min-width: 0;
    padding: 0.3em 0.25em 0.5em;
    line-height: 1.3;
  }

  strong {
    font-family: var(--display);
    font-size: 0.85em;
    font-weight: 600;
  }

  .caption span,
  small {
    display: block;
    max-width: 100%;
    overflow: hidden;
    font-size: 0.68em;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    min-height: 1.3em;
    color: var(--latte);
    font-size: 0.56em;
  }

  :global(#stage.portrait) .slots {
    grid-template-columns: repeat(2, 1fr);
  }
</style>
