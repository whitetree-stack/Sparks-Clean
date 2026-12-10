<!-- The story reached its end. -->
<script lang="ts">
  import { getContext } from "svelte";
  import { scale } from "svelte/transition";
  import { motion, type Actions } from "../view.svelte";

  const actions = getContext<Actions>("actions");
</script>

<div id="ended">
  <div class="card dotted" in:scale={{ start: 0.94, duration: motion(220) }}>
    <p>The end</p>
    <button id="restart" class="pill" onclick={actions.playAgain}>Play again</button>
    <button class="pill" onclick={actions.toTitle}>Title screen</button>
  </div>
</div>

<style>
  #ended {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--shade);
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 0.6em;
    width: 620px;
    padding: 1.2em 1.6em 1.6em;
  }

  p {
    margin: 0 0 0.2em;
    color: var(--coral);
    font-family: var(--display);
    font-size: 2.6em;
    font-weight: 600;
    text-align: center;
  }

  button {
    padding: 0.4em 1em 0.45em;
    font-size: 1.15em;
  }

  :global(#stage.portrait) #ended {
    align-items: flex-start;
    padding-top: 880px;
    background: none;
  }

  :global(#stage.portrait) .card {
    width: 860px;
  }
</style>
