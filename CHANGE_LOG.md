# Change log

Newest first.

### Spider rig for minigames (2026-12-11)

The first minigame creature, as a cut-out puppet rigged in code, from Ryan's spider parts sheet.

- `src/minigames/rig/spider.ts`: the rig. Plain TypeScript drawing on a canvas, no Svelte, so a minigame can use it as it is. Two-bone legs that step in the alternating groups real spiders use (left 1, right 2, left 3, right 4, then the others; back legs lift a moment before front ones) and stay planted; faster movement takes quicker steps. Leg pairs differ in length as on real spiders (first and fourth longest, third shortest), with the lower segment longer than the upper. Knees always point outward: the front two pairs reach out and curve forward, the back two out and back (Ryan's choice). Each leg keeps its bend for good, so knees never flip or cross; claws hook in toward the body; after a stop or a turn, out-of-place feet step home. The body lags, overshoots a hard stop and bobs as feet land; the abdomen swings in turns; fangs open and snap; eyes and markings glow (drawn after any darkness). Moves: walk, stalk, skitter (burst and hard stop), lunge (wind-up then dash), rear and strike, flinch from light, and defeat (legs curl, then the curled pose from the sheet). Events (`step`, `impact`, `flinch`, `defeated`...) for sound and screen shake later.
- `src/minigames/rig/spiderDef.ts`: where things are in the cut parts (joints, eyes, fang pivots, leg lengths).
- `rig-preview.html` (`npm run dev`, then `/rig-preview.html`): the same playable test as the published mockup: a lantern to move and flash, buttons for each move, slow motion and a bone view.
- `npm run creatures`, also run by `npm run drops`: cuts `drops/creatures/<name>.png` into parts as listed in `tools/creatures.json`. It cleans the grey haze generated "see-through" pictures carry, darkens grey edges, cuts pieces out of a part (the fangs off the head), and makes an additive layer of the green markings.
- Tested: `npm test` passes, including the new `tools/creature-test.mjs` (haze cleaning, finding parts while ignoring specks and a claw from the next cell, cutting pieces, the glow layer, `creatures.json`). The cutter run on the real sheet gives the same parts as the published mockup; `/rig-preview.html` loads them under `npm run dev` with no errors. Not tested on the device itself.

### Sparks of the Beacon: Act 1 and the Act 2 opening (2026-12-10)

The starter becomes Sparks of the Beacon, ported from the Ren'Py version (Sparks-Final).

- Story: the example story is gone. `act1.ink` (the bedroom, Pipwick, both question rounds, arriving in the realm) and `act2.ink` (the cliff, the path to the Library) are ported line for line. The Ren'Py Act 2 repeated Pipwick's explanation from the end of Act 1, so only its new lines are kept. `region1_library.ink` is a stub that ends the game for now. The Ren'Py "clicked" choice loops are ink once-only choices with a fallback. Cues the engine can't do yet (one-shot sound, screen shake, magic overlays) are `// SOUND:` and `// EFFECT:` comments.
- Characters: Tristan, Henry, Pipwick, Uncle Ryan, Aunt Kayla, Mom, G-Mom and Dad in `cast.json`.
- Title is "Sparks of the Beacon" (config, page title, Windows window). No player-name tab.
- `npm run placeholders` now draws labelled placeholders for this story's rooms, the title and every character's neutral sprite, so the game plays before the new art is in.
- Tested: `npm test` passes (story test: 45 positions, 4 endings; sprite test; check; type check). Played start to finish in a browser here, through both question rounds. `npm run check` lists the music, rain ambience and tunnel clip as not in the game yet, as expected.

### The starter (2026-12-10)

A new project built from a story-game engine: the parts that play an ink story on painted rooms with character sprites, with saving, loading, history, settings, auto-play, skip and Windows packaging.

- Written for this project: a small director driven by tags in the story (`room`, `time`, `with`, `enter`, `exit`, `wear`, `face`, `picture`, `clip`, `music`, `ambience`, `wait`, `push`, `unlock`, `name`, `silent`); characters from `story/cast.json`; the drop tool (`npm run drops`); the story check and the branch-walking test; placeholder drawings; an example story to replace.
- Tested: `npm test` passes (story test, sprite test, check, type check). The example story was played start to finish in a browser here, including naming, choices, a quick save and a quick load. The drop tool was tried on made-up files (a room, a sprite, a video, a music track).
- Not tested: the Windows build (`npm run release`), a phone held upright, and video clips inside the story.
