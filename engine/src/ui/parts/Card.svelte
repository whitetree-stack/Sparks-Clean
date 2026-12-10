<!-- Stands in for a clip or picture that has not been made yet. -->
<script lang="ts">
  import type { Placeholder } from "../../engine/director";

  let { card }: { card: Placeholder } = $props();
</script>

<div id="placeholder" class="card">
  <strong>{card.title}</strong>
  <code>{card.detail}</code>
  {#if card.text}<p>{card.text}</p>{/if}
</div>

<style>
  #placeholder {
    position: absolute;
    top: 42%;
    left: 50%;
    display: flex;
    flex-direction: column;
    gap: 0.25em;
    box-sizing: border-box;
    width: 900px;
    padding: 0.9em 1.3em 1em;
    transform: translate(-50%, -50%);
    border: 5px dashed var(--coral);
    background: var(--glass);
    pointer-events: none;
  }

  strong {
    color: var(--coral);
    font-family: var(--display);
    font-size: 1.3em;
    font-weight: 600;
  }

  code {
    color: var(--latte);
    font: inherit;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0.4em 0 0;
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1.3;
  }

  :global(#stage.portrait) #placeholder {
    top: 504px;
    font-size: 0.8em;
  }
</style>
