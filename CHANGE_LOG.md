# Change log

Newest first.

### Region 2: the Ironwood Valley (2026-12-10)

- Story: `region2_valley.ink` is ported line for line from the Ren'Py version: meeting Uncle Ryan, the vines, the three ideas (once-only choices), the Sparkfire Cutter, the climb, the vine fight and the goodbye. The on-screen control hints from the Ren'Py minigames are dropped. `region3_conservatory.ink` is a stub that ends the game for now.
- Minigames: the climb and the vine blaster are not rebuilt (new gamepad-first minigames will replace them). Placeholder cards stand in for both. `vines_cleared` is the variable the vine minigame will set; until then it is always true. The retry path is in place for when the minigame can be lost, which also fixes the Ren'Py soft-lock, where the vine result was never read.
- Placeholders for `rooms/valley_canopy` and `rooms/conservatory`.
- Henry stands only slightly shorter than Tristan (`cast.json` height 0.95, was 0.88).
- Tested: `npm test` passes (story test: 57 positions, 3 endings; sprite test; check; type check). Played from the start to the Conservatory stub in a browser here, through all three ideas.

### Region 1: the Luminous Library (2026-12-10)

- Story: `region1_library.ink` is ported line for line from the Ren'Py version: the arrival, meeting Aunt Kayla, the Lantern of Knowledge, the lead-in to the rune puzzle, and the goodbye. Two typos in the puzzle's intro are fixed ("It some of the symbols", "able read"). `region2_valley.ink` is a stub that ends the game for now.
- Minigame: the rune decode is not rebuilt yet. A `// MINIGAME:` note marks its place, and a placeholder card (`pictures/minigame_rune_decode`) stands in for it, so the story plays through.
- Placeholders for `rooms/library_inside` and `rooms/valley`.
- Tested: `npm test` passes (story test: 45 positions, 4 endings; sprite test; check; type check). Played from the start to the Valley stub in a browser here.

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
