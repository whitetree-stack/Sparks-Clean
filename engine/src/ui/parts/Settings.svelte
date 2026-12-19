<!-- Volume, text and display. Every change applies at once and is kept. -->
<script lang="ts">
  import { getContext } from "svelte";
  import type { Settings } from "../../engine/saves";
  import { view, type Actions } from "../view.svelte";

  const actions = getContext<Actions>("actions");
  const set = (changed: Partial<Settings>) => actions.changeSettings(changed);

  const sizes = [
    { label: "Small", value: 0.8 },
    { label: "Normal", value: 1 },
    { label: "Large", value: 1.25 },
    { label: "Largest", value: 1.5 },
  ];
  const textSpeeds = [
    { label: "Slow", value: 40 },
    { label: "Normal", value: 22 },
    { label: "Fast", value: 10 },
    { label: "Instant", value: 0 },
  ];
  const autoSpeeds = [
    { label: "Relaxed", value: 1.5 },
    { label: "Normal", value: 1 },
    { label: "Brisk", value: 0.6 },
  ];
  const onOff = [
    { label: "On", value: true },
    { label: "Off", value: false },
  ];
</script>

{#snippet level(label: string, key: "clipVolume" | "musicVolume" | "ambienceVolume" | "effectsVolume" | "voiceVolume")}
  <label class="row">
    <span>{label}</span>
    <input
      id="set-{key}"
      type="range"
      min="0"
      max="100"
      step="5"
      value={Math.round(view.settings[key] * 100)}
      style:--fill="{Math.round(view.settings[key] * 100)}%"
      oninput={(event) => set({ [key]: Number(event.currentTarget.value) / 100 })}
    />
    <output>{Math.round(view.settings[key] * 100)}%</output>
  </label>
{/snippet}

{#snippet pick<T>(label: string, key: keyof Settings, options: { label: string; value: T }[])}
  <div class="row" role="group" aria-label={label}>
    <span>{label}</span>
    <div class="options" id="set-{key}">
      {#each options as option}
        <button
          class="pill"
          class:on={view.settings[key] === option.value}
          aria-pressed={view.settings[key] === option.value}
          onclick={() => set({ [key]: option.value })}
        >
          {option.label}
        </button>
      {/each}
    </div>
  </div>
{/snippet}

<div class="settings">
  {@render level("Voices", "voiceVolume")}
  {@render level("Videos", "clipVolume")}
  {@render level("Music", "musicVolume")}
  {@render level("Ambience", "ambienceVolume")}
  {@render level("Effects", "effectsVolume")}
  {@render pick("Text size", "subtitleScale", sizes)}
  {@render pick("Text speed", "textSpeed", textSpeeds)}
  {@render pick("Auto speed", "autoSpeed", autoSpeeds)}
  {@render pick("Fullscreen", "fullscreen", onOff)}
  {@render pick("Touch buttons", "touchButtons", onOff)}
  {@render pick("Debug display", "debug", onOff)}
</div>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 0.7em;
    max-width: 32em;
    margin: 0 auto;
  }

  .row {
    display: grid;
    grid-template-columns: 9.5em 1fr 3em;
    align-items: center;
    gap: 0.8em;
    padding: 0.35em 0.9em;
    border-radius: var(--round);
    background: var(--leaf);
    font-family: var(--display);
    font-weight: 500;
  }

  output {
    color: var(--latte);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .options {
    display: flex;
    grid-column: 2 / 4;
    gap: 0.4em;
  }

  .options button {
    padding: 0.18em 0.9em 0.22em;
    font-size: 0.9em;
  }

  /* A fat rounded track that fills with mint, and a round coral handle. */
  input[type="range"] {
    width: 100%;
    height: 0.55em;
    margin: 0.4em 0;
    border-radius: 999px;
    appearance: none;
    -webkit-appearance: none;
    background: linear-gradient(to right, var(--mint-deep) var(--fill), var(--sand) var(--fill));
    font-size: 1em;
    cursor: pointer;
  }

  input[type="range"]::-webkit-slider-thumb {
    width: 1.15em;
    height: 1.15em;
    border: 0.18em solid #fff;
    border-radius: 50%;
    appearance: none;
    -webkit-appearance: none;
    background: var(--coral);
    box-shadow: 0 2px 6px rgb(70 45 35 / 0.3);
  }

  input[type="range"]::-moz-range-thumb {
    box-sizing: border-box;
    width: 1.15em;
    height: 1.15em;
    border: 0.18em solid #fff;
    border-radius: 50%;
    background: var(--coral);
  }

  :global(#stage.portrait) .row {
    grid-template-columns: 1fr 3em;
    gap: 0.2em 0.8em;
    padding-block: 0.5em;
  }

  :global(#stage.portrait) .row > span {
    grid-column: 1 / 3;
  }

  :global(#stage.portrait) .options {
    grid-column: 1 / 3;
    flex-wrap: wrap;
  }

  :global(#stage.portrait) .options button {
    padding-block: 0.35em 0.4em;
  }
</style>
