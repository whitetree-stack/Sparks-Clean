# Change log

Newest first.

### Expression sheets for Mom, Dad and G-Mom (2026-12-11)

- `sheets.json`: Mom and Dad get two 4-pose sheets each, G-Mom three 3-pose sheets, matching the faces their regions use (happy, surprised, worried, skeptical, frustrated, laughing, proud, presenting, shrug, waving, cheering). They replace the single neutral sprites in the art prompts doc.
- Tested: `npm test` passes (sheet test: 58 sheets; check; type check).

### Bedimurk's sprite sheets (2026-12-11)

- `engine/tools/sheets.json`: three sheets for Bedimurk, the villain (`bedimurk_robe_1` to `_3`), making the ten poses the newer Ren'Py scripts use: neutral, arms crossed, thinking, pointing, angry, powerful, happy, surprised, sad and defeated. The art prompts doc has the matching prompts. Now 51 sheets.
- Tested: `npm test` passes (sheet-test checks the new entries).

### Art sheets: related pictures made together and cut apart (2026-12-10)

ChatGPT loses details between attempts, so a character's poses or an object's states made one at a time don't match. The art prompts now make them together on one sheet, and the drop tool cuts the sheet apart.

- `npm run drops` first cuts each sheet in `drops/sheets/` into the files `engine/tools/sheets.json` lists, then brings them in as usual. Cells are found from the empty space between the images (an even split if they touch, with a note), and every cell of a sheet is cut to the same size so states line up. A sheet without a see-through background has its flat border colour cut away. `npm run sheets` does only the cutting.
- `engine/tools/sheets.json`: 48 sheets making 156 pictures (every character sprite, the minigame action poses and the minigame objects), matching the art prompts doc.
- Tested: `npm test` passes, including the new `sheet-test` (finding cells, keying a flat background, the even-split fallback, cutting to one size, and that `sheets.json` is sound). Cut made-up sheets with `npm run sheets` here (a see-through 1 x 4 sprite sheet and a white-background 1 x 2), then `npm run drops -- --dry` on the result. Not tried on real ChatGPT sheets yet.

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
