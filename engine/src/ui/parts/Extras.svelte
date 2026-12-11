<!-- What the story has unlocked across every playthrough, and what is still out there. -->
<script lang="ts">
  import { view } from "../view.svelte";

  const found = $derived(view.unlocks.filter((unlock) => unlock.found).length);
</script>

<p class="count">Found {found} of {view.unlocks.length}</p>
<ul>
  {#each view.unlocks as unlock (unlock.id)}
    <li class:found={unlock.found} data-unlock={unlock.id}>
      {unlock.found ? unlock.title : "Not found yet"}
    </li>
  {/each}
</ul>

<style>
  .count {
    margin: 0 0 0.8em;
    color: var(--latte);
    font-family: var(--display);
    font-weight: 500;
    text-align: center;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
    max-width: 36em;
    margin: 0 auto;
    padding: 0;
    list-style: none;
  }

  li {
    padding: 0.5em 1.1em 0.55em;
    border: 4px dashed var(--sand);
    border-radius: var(--round);
    color: var(--latte);
    font-weight: 700;
    text-align: center;
  }

  li.found {
    border: 4px solid var(--mint);
    background: var(--mint);
    color: var(--cocoa);
    font-family: var(--display);
    font-weight: 500;
  }

  :global(#stage.portrait) ul {
    grid-template-columns: 1fr;
  }
</style>
