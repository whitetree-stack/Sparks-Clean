<!--
  What the character says: a soft box along the bottom with the speaker's name on a tab.

  The line types itself out (Settings: text speed), with a short pause after a comma and a longer one
  after a full stop. A click, Enter or Space finishes it at once (`view.revealNow`). The name tab takes
  the speaker's colour (story/cast.json), and the characters' names in the text are tinted the same way. Two marks the
  writers can use inside a line: *word* for emphasis, ~word~ for a playful wave. With reduced motion,
  or in skip mode, the line appears whole.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import { view, motion } from "../view.svelte";

  let { line }: { line: { speaker: string; text: string; who?: string; read?: boolean } } = $props();

  type Piece = { text: string; kind: "plain" | "emph" | "wave" | "name"; who?: string };
  const colourOf = (who: string | undefined) => view.cast.find((member) => member.who === who)?.colour || null;
  type Letter = { ch: string; delay: number };

  /** Split the text into the two marks and the characters' names. */
  function pieces(text: string): Piece[] {
    const out: Piece[] = [];
    for (const part of text.split(/(\*[^*\n]+\*|~[^~\n]+~)/)) {
      if (!part) continue;
      if (/^\*[^*]+\*$/.test(part)) out.push({ text: part.slice(1, -1), kind: "emph" });
      else if (/^~[^~]+~$/.test(part)) out.push({ text: part.slice(1, -1), kind: "wave" });
      else out.push(...names(part));
    }
    return out;
  }

  function names(text: string): Piece[] {
    const cast = view.cast.filter((member) => member.name && member.who !== "player");
    if (cast.length === 0) return [{ text, kind: "plain" }];
    const escaped = cast.map((member) => member.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
    const out: Piece[] = [];
    for (const part of text.split(new RegExp(`(?<![\\p{L}])(${escaped.join("|")})(?![\\p{L}])`, "u"))) {
      if (!part) continue;
      const member = cast.find((m) => m.name === part);
      out.push(member ? { text: part, kind: "name", who: member.who } : { text: part, kind: "plain" });
    }
    return out;
  }

  const speed = $derived(view.skipping || motion(1) === 0 ? 0 : view.settings.textSpeed);
  const parts = $derived(pieces(line.text));

  /** Every letter with the moment it appears: a beat after commas, a longer one after a sentence. */
  const laid = $derived.by(() => {
    let at = 0;
    return parts.map((piece) => {
      const letters: Letter[] = [];
      for (const ch of piece.text) {
        letters.push({ ch, delay: at });
        at += speed * (/[.!?…]/.test(ch) ? 7 : /[,;:—]/.test(ch) ? 3 : 1);
      }
      return { ...piece, letters };
    });
  });
  const total = $derived(laid.reduce((end, piece) => Math.max(end, ...piece.letters.map((l) => l.delay)), 0));

  let done = $state(false);
  let timer = 0;

  // A new line starts typing; it reports when it is finished, so a click knows whether to finish or advance.
  // Only a new line restarts it: everything else is read untracked, or finishing (`done`), a new cast list
  // or a speed change would start the line over.
  $effect(() => {
    void line;
    untrack(() => {
      const instant = speed === 0;
      clearTimeout(timer);
      done = instant;
      view.revealing = !instant;
      if (!instant) timer = window.setTimeout(finish, total + 120);
    });
    return () => clearTimeout(timer);
  });

  // Asked to finish now (a click, a key, or skip mode).
  let asked = view.revealNow;
  $effect(() => {
    if (view.revealNow !== asked) {
      asked = view.revealNow;
      finish();
    }
  });

  function finish(): void {
    clearTimeout(timer);
    done = true;
    view.revealing = false;
  }
</script>

<div id="subtitle" class:named={line.speaker !== ""} class:done style:--scale={view.settings.subtitleScale}>
  {#if line.speaker}
    {#key line.speaker}
      <b class="tab" style:background={colourOf(line.who)}>{line.speaker}</b>
    {/key}
  {/if}
  <p aria-label={line.text.replace(/[*~]/g, "")}>
    {#each laid as piece}
      {#if piece.kind === "plain"}
        {#each piece.letters as l}<span class="c" style:animation-delay="{l.delay}ms">{l.ch}</span>{/each}
      {:else if piece.kind === "name"}
        <span class="name" style:color={colourOf(piece.who)}>{#each piece.letters as l}<span class="c" style:animation-delay="{l.delay}ms">{l.ch}</span>{/each}</span>
      {:else if piece.kind === "emph"}
        <em class="emph" style:animation-delay="{piece.letters[0]?.delay ?? 0}ms">{#each piece.letters as l}<span class="c" style:animation-delay="{l.delay}ms">{l.ch}</span>{/each}</em>
      {:else}
        <span class="wave">{#each piece.letters as l, i}<span class="c w" style:animation-delay="{l.delay}ms, {i * 70}ms">{l.ch}</span>{/each}</span>
      {/if}
    {/each}
  </p>
  {#if line.read && view.skipping}<i class="read" aria-hidden="true">read</i>{/if}
</div>

<style>
  #subtitle {
    position: relative;
    box-sizing: border-box;
    width: 100%;
    min-height: 3.6em;
    padding: 0.7em 1.2em 0.75em;
    border-radius: var(--round);
    background: var(--glass);
    box-shadow: var(--shadow);
    font-size: calc(1.3em * var(--scale, 1));
  }

  /* Room for the name tab sitting on the top edge. */
  #subtitle.named {
    padding-top: 0.95em;
  }

  p {
    margin: 0;
    font-weight: 600;
    line-height: 1.35;
  }

  /* Each letter fades and lifts into place. */
  .c {
    opacity: 0;
    animation: letter 260ms ease-out forwards;
  }

  @keyframes letter {
    from { opacity: 0; filter: blur(3px); }
    to { opacity: 1; filter: blur(0); }
  }

  .done .c {
    animation: none;
    opacity: 1;
    filter: none;
  }

  /* The characters' names, in their own colour. */
  .name { font-weight: 800; }

  /* *word*: a little pop and a warm underline as it lands. */
  .emph {
    display: inline-block;
    font-style: normal;
    font-weight: 800;
    color: var(--coral);
    background: linear-gradient(transparent 62%, rgb(232 113 124 / 0.22) 62%);
    animation: pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  @keyframes pop {
    0% { transform: scale(1); }
    40% { transform: scale(1.18) rotate(-2deg); }
    100% { transform: scale(1); }
  }

  .done .emph { animation: none; }

  /* ~word~: the letters bob in a gentle wave, for a sing-song voice. */
  .wave { font-style: italic; color: var(--coral); }
  .c.w {
    display: inline-block;
    animation: letter 260ms ease-out forwards, bob 1.6s ease-in-out infinite;
  }
  .done .c.w { animation: bob 1.6s ease-in-out infinite; }

  @keyframes bob {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-0.12em); }
  }

  .tab {
    position: absolute;
    top: -0.75em;
    left: 1em;
    padding: 0.1em 0.9em 0.14em;
    border-radius: 999px;
    background: var(--coral);
    color: #fff;
    font-family: var(--display);
    font-size: 0.8em;
    font-style: normal;
    font-weight: 600;
    letter-spacing: 0.01em;
    animation: tab-in 320ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  @keyframes tab-in {
    from { transform: translateY(0.4em) scale(0.85); opacity: 0; }
    to { transform: none; opacity: 1; }
  }

  .read {
    position: absolute;
    right: 1em;
    top: -0.65em;
    padding: 0 0.6em;
    border-radius: 999px;
    background: var(--sand);
    color: var(--latte);
    font-size: 0.55em;
    font-style: normal;
  }

  @media (prefers-reduced-motion: reduce) {
    .c, .emph, .tab, .c.w { animation: none !important; opacity: 1; filter: none; }
  }

  :global(#stage.portrait) #subtitle {
    font-size: calc(1.1em * var(--scale, 1));
  }
</style>
