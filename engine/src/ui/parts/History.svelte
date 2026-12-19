<!-- Everything said so far, as a conversation: their lines on the left, yours on the right. -->
<script lang="ts">
  import { splitSpeaker } from "../../engine/names";
  import { view } from "../view.svelte";
  import { ink } from "../ink";

  let list: HTMLElement;
  // Open on the most recent line.
  $effect(() => {
    void view.said.length;
    list.lastElementChild?.scrollIntoView({ block: "end" });
  });

  /** The reading marks (*word*, ~word~) are for the live line; the log shows plain words. */
  const plain = (text: string) => text.replace(/\*([^*\n]+)\*|~([^~\n]+)~/g, (_, a, b) => a ?? b);
</script>

<div class="history" bind:this={list}>
  {#each view.said as entry}
    {#if entry.kind === "choice"}
      <p class="you"><b>You</b><span>{entry.text}</span></p>
    {:else}
      {@const line = splitSpeaker(entry.text, view.names)}
      {@const colour = view.cast.find((member) => member.name === line.speaker)?.colour || null}
      <p>{#if line.speaker}<b style:--who-ink={ink(colour)}>{line.speaker}</b>{/if}<span>{plain(line.text)}</span></p>
    {/if}
  {:else}
    <p class="none">Nothing has been said yet.</p>
  {/each}
</div>

<style>

  .history {
    display: flex;
    flex-direction: column;
    gap: 0.55em;
    max-width: 38em;
    margin: 0 auto;
    user-select: text;
    -webkit-user-select: text;
  }

  p {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    max-width: 80%;
    margin: 0;
  }

  /* The speaker's colour, deepened to an ink that reads on vellum (as in the dialogue box). */
  b {
    padding-left: 0.9em;
    color: var(--who-ink, #5d110e);
    font-family: var(--display);
    font-size: 0.8em;
    font-weight: 700;
  }

  span {
    padding: 0.35em 0.9em 0.4em;
    border-radius: var(--round);
    background: var(--leaf);
    font-weight: 600;
    line-height: 1.35;
  }

  .you {
    align-items: flex-end;
    align-self: flex-end;
  }

  .you b {
    padding: 0 0.9em 0 0;
    color: var(--latte);
  }

  .you span {
    background: var(--mint);
  }

  .none {
    color: var(--latte);
    font-weight: 700;
  }
</style>
