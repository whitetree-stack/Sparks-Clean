# Change log

Newest first.

### Pipwick redesign rigged (2026-12-11)

Pipwick's new look (a friendly gremlin with a short fuse), from Ryan's second parts sheet.

- Same rig, re-measured for the new parts (`pipwickDef.ts`). He now carries the lantern in his near hand and swings the free far arm. That arm comes round in front of him when raised.
- Faces: smile (everyday), grin, fury and blink. New gestures: temper (fury face, shaking hand) and grin (a little hop). Lantern up now holds the lantern out in front of him; flashing him makes him shade his eyes.
- Cutter: a cut with `to: null` just erases its shape. Used to remove the torso's hip and far-shoulder joint balls, which would otherwise show below the waistcoat and behind the far shoulder.
- Ryan's fixes, same day:
  - Shoulder: no bare joint ball shows at the shoulder any more. Both upper arms now tuck under the waistcoat armholes, and the cutter also erases the torso's near shoulder ball and the top ball of the upper arm.
  - Legs: placed, sized and walked to match his reference. Wider stance, bigger boots, visible trouser legs, and a higher waistcoat hem.
  - Walk: each boot stays almost flat. It is placed by its sole, slides back while planted, then lifts with the toe tipped up and steps forward. His body rises over the planted foot and rocks with each step.
  - Proportions: torso and arms a bit wider.
- Tested: `npm test` passes (story test, sprite test, creature test with a new erase case, check, type check). Checked his rest pose against the reference sheet, plus each gesture and the walk, in screenshots. Loaded all three creatures on a phone-sized screen with no errors.

### Arched spider legs and a limp vine collapse (2026-12-11)

Ryan's notes on the mockup.

- Spider: the legs were solved flat on the floor, so from above they read as lying on the ground. They are now solved in 3D. Each leg rises from the hip to a knee well above the body and drops steeply to the claw, leaning a little outward so the forward and back curves stay. Seen front-on, each pair makes an M. The view is tilted slightly, so height shows on screen: knees sit higher and draw larger. Upper segments are lit and lower ones shaded. Each segment's shadow falls away by its height, and each planted claw gets a small contact shadow. Legs are about 12% longer, steps lift higher, and the body still covers the hips.
- Vine: withering is now a full slack collapse. After its last thrash the stem goes limp (a rope pinned at the root, under gravity) and topples the way it leans. It crumples onto the ground and lies there greying, with a thud as the pod lands. Regrow brings it back.
- Tested: `npm test` passes (story test, sprite test, creature test, check, type check). Checked the spider's rest, walk, skitter, rear and defeat poses and the vine collapse in screenshots, and loaded all three creatures on a phone-sized screen with no errors.

### Vine and Pipwick rigs (2026-12-11)

Two more cut-out puppets from Ryan's parts sheets, next to the spider.

- `src/minigames/rig/vine.ts` + `vineDef.ts`: a menacing vine seen side-on, growing from a root clump. A chain of stem segments (thick to thin) aims its pod with a reach solver, sways in a travelling wave, and each joint follows on its own spring (stiff root, loose tip) so moves whip along the stem. Leaves, tendrils and thorns ride the joints. Moves: grow in, watch the light, coil, strike (pod opens and snaps), recoil, wither (droops and greys, withered pod) and regrow. Violet pod glow is drawn after any darkness.
- `src/minigames/rig/pipwick.ts` + `pipwickDef.ts`: Pipwick side-on. A stiff-legged two-beat waddle (each stubby leg pivots under the belly, so the hips rise and fall over the planted boot), arms on two-bone IK with sprung hands, a head that lags and watches the light, a lantern that swings as a real pendulum from his hand, and blinks. Gestures: turn round, grumble (scowl, shaking fist), lantern up, stomp (dust), and shield his eyes from a flash (eyes shut). The far arm and leg reuse the same pictures, drawn darker. He is a friend, so flashes never "defeat" him.
- `rig-preview.html`: now switches between spider, vine and Pipwick (buttons top right, Tab or the shoulder buttons), with each creature's own moves on the bottom bar. On narrow screens the bar scrolls from its first button.
- Cutter: glow layers can be green or violet (`glow` colour in `tools/creatures.json`); `vine` and `pipwick` sheets added with pinned crop boxes.
- Tested: `npm test` passes (story test, sprite test, creature test with the new violet glow case, check, type check). The cutter run on the real vine and Pipwick sheets gives the same parts as the published mockup; `/rig-preview.html` loads all three creatures under `npm run dev` with no errors. Not tested on the device itself.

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
