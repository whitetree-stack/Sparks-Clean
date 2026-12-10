# Change log

Newest first.

### Gamepad controls (2026-12-10)

For the Retroid Pocket Flip 2, the game can be played with a gamepad alone (`src/shell/gamepad.ts`, standard mapping). The buttons do what their keyboard keys do; README.md lists them. A held direction repeats. Up and down now also reach the volume sliders, and left and right change them. When the pad is in use, the focused button is always outlined. Android also sends the d-pad as arrow keys, so a press that comes both ways at once counts only once.

- Tested: `npm test` passes. In a browser with a simulated gamepad: the d-pad focuses New game and A starts the game; A moves through lines; the d-pad and A pick a choice; Start opens the menu and B closes it; X turns auto-play on. Not tested on the device itself.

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
