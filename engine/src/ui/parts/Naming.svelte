<!--
  The story asks what to call someone. The card sits where the dialogue box
  does, so the person being named stays in view, and the question rides on
  the tab that will carry their name from now on.
-->
<script lang="ts">
  import { getContext } from "svelte";
  import { fly } from "svelte/transition";
  import { cleanName, MAX_NAME } from "../../engine/names";
  import { motion, type Actions } from "../view.svelte";

  let { ask }: { ask: { prompt: string; value: string } } = $props();
  const actions = getContext<Actions>("actions");

  // The card starts from the suggested name and is the player's from then on.
  // svelte-ignore state_referenced_locally
  let typed = $state(ask.value);
  const name = $derived(cleanName(typed));

  let field: HTMLInputElement;
  // Ready to type over the suggestion straight away.
  $effect(() => {
    field.focus();
    field.select();
  });

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (name) actions.answer(name);
  }
</script>

<form id="naming" onsubmit={submit} in:fly={{ y: 24, duration: motion(220) }}>
  <label for="name-field">{ask.prompt}</label>
  <div class="row">
    <input
      id="name-field"
      type="text"
      bind:this={field}
      bind:value={typed}
      maxlength={MAX_NAME}
      autocomplete="off"
      autocapitalize="words"
      spellcheck="false"
      enterkeyhint="done"
    />
    <button id="name-ok" class="pill" disabled={!name}>Use this name</button>
  </div>
</form>

<style>
  #naming {
    position: relative;
    box-sizing: border-box;
    align-self: center;
    width: 940px;
    padding: 1.2em 1.1em 0.95em;
    border-radius: var(--round);
    background: var(--glass);
    box-shadow: var(--shadow);
    font-size: 1.15em;
    pointer-events: auto;
  }

  /* The question, on the tab where a speaker's name goes. */
  label {
    position: absolute;
    top: -0.75em;
    left: 1em;
    padding: 0.1em 0.9em 0.14em;
    border-radius: 3px;
    background: var(--coral);
    color: #fff;
    font-family: var(--display);
    font-size: 0.85em;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .row {
    display: flex;
    gap: 0.6em;
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 0.32em 0.95em 0.36em;
    border: 4px solid var(--sand);
    border-radius: 3px;
    background: var(--leaf);
    color: var(--cocoa);
    font-weight: 700;
    cursor: text;
    user-select: text;
    -webkit-user-select: text;
  }

  /* The field is in use the whole time the card is up; a quiet ring is enough. */
  input:focus-visible {
    border-color: var(--mint-deep);
    outline: none;
  }

  button {
    flex: none;
    padding: 0.32em 1.3em 0.36em;
    background: var(--mint);
    white-space: nowrap;
  }

  :global(#stage.portrait) #naming {
    width: 100%;
    font-size: 1.05em;
  }

  :global(#stage.portrait) .row {
    flex-direction: column;
  }

  :global(#stage.portrait) button {
    padding-block: 0.55em 0.6em;
  }
</style>
