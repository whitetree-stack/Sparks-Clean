# Change log

Newest first.

### New critters in The Climb, and effects in every minigame (2026-12-23)

- Ryan dropped ten packs of monsters, effects, items and icons and asked to spread them around the minigames. Skybridge Crossing and Hold the Light are getting theirs in their own work; this is the rest.
- **The Climb**: five new critters, met a few at a time across the 50 stretches. The ember bat sleeps under a ledge and swoops, the grub plods, the ooze splits into a puddle and pulls itself together again, the nest cracks when a boy comes near and lets out one spiderling, and the wall gazer opens its eye before it sends a slow spark. The spiders are drawn from a real sprite, on a web. Coins line the way (25 give a heart), dust puffs up from landings and dashes, moss rings heal in a swirl of light, and the top has a CLEAR! with streamers and fireworks.
- **The painted games** have no pixel art in them, so their effects are the same packs' made smooth: enlarged along their edges, softened, given a glow, and cut to the frames that suit a painting. Crystal Song's crystals sing notes in their own colour and shake off their frost; Light Bounce's flowers open in a ring of light; Rune Match's runes go up in puffs; Book Catch, Vine Blaster, Cuckoo Chaos and Gear Fit have rings, sparkles, stars and a glowing clock. Every one ends in fireworks, which now play out behind the stars card instead of stopping.
- `Particles.clip` (`framework/draw.ts`) plays an effect; `framework/clips.ts` lists them. Without their pictures the games look as they did before.
- Pictures to add to a build, not in git: `minigames/clips/` (24 files), `minigames/climb/pixel_foe_{ember,grub,ooze,gazer,spinner}` and `pixel_web`, and 14 new `minigames/fx/pixel_fx_*`. Credits are in `CREDITS.md`.
- Tests: every part of `npm test` passed, with new checks for the five critters and the coins. Every new effect was looked at in the running games in Chromium at 1920 x 1080. The new stretches have not been played by hand, and nothing has been tried on the Flip 2, so its frame rate with them is not known.

### All six main places move (2026-12-23)

- Ryan's Grok videos for the valley, the conservatory (once its crystals shine again), the clocktower's hall, the Crossroads and the Skybridge join the library's. The camera holds still in all of them, and each ends as it began, so `tools/loops.json` gives them short melts (0.3 to 1 s) and no double image shows at the join.
- `npm run drops` now keeps a loop to about 5 Mbit/s, close to the title page's: the Flip 2 played the library's at 60 frames a second, with little to spare. The six together are 25 MB. Not in git, like all video.
- No engine code changed; the clips go straight into `engine/assets/clips/rooms/`.
- Tests: the joins were looked at frame by frame. In Chromium 101 at 1920 x 1080, a story scene in each of the five places shows its loop behind the characters, and it goes round without a gap. The library's loop is on the Flip 2 (build 20); the other five have not been tried there.

### The library moves (2026-12-23)

- Ryan's Grok video of the library: the books turn their pages, the runes drift, the sunbeams and lanterns breathe, and mist and waterfalls move outside. The camera holds still (under a tenth of a pixel of drift, and it lines up with the still picture), so the characters stay planted.
- The books come back to where they started, so the loop runs between those two moments (5.6 s) with a melt of only 0.4 s and no double image. `tools/loops.json` holds such cuts.
- `npm run drops` now makes loops with a single keyframe and at a higher quality: a new keyframe every two seconds showed as a faint flicker over a picture that hardly moves. The library's is 2.7 MB. Not in git, like all video.
- Tests: `npm test` passed on the engine code, which hasn't changed since. In Chromium 101 at 1920 x 1080, with the real loop in Aunt Kayla's first scene: it fades in over the still, loops with no gap over 0.07 s, pauses for the menu and a minigame and carries on, and leaves with the room. Not tried on the Flip 2.

### Rooms can move (2026-12-23)

- Ryan: loops like the title page's for the backdrops. A room can now have a silent video that loops behind the characters: `assets/clips/rooms/<room>.webm`, named after the room's picture. No story tags change; a room without one keeps its still. The videos themselves are still to be made, so nothing looks different yet.
- The still is always underneath. It shows until the video has a frame ready, and stays if the video is missing or can't play. Sprite tints, the camera's drift and save pictures still come from the still. The video rests behind the menu, during a minigame and while the lid is shut, and isn't used on a system that asks for less motion.
- `npm run drops` takes `drops/loops/<room>.mp4`: enlarges it to 1080p, hides the join by melting the last 1.5 s into the first (as the title loop was made), and writes VP9 for the Flip 2's older browser engine.
- Tests: every part of `npm test` passed. In Chromium 101 (the Flip 2's) at 1920 x 1080, with a stand-in video for the library: it fades in over the still, loops with no gap over 0.1 s at the join, pauses for the menu and a minigame and carries on after, fades out with its room, and a room without a video keeps its still. Not tried with a real loop or on the Flip 2.

### QC leftovers: Henry's lantern, the film's buttons, and story lines out of order (2026-12-23)

- Ryan: hide the buttons during the film. Auto, Skip, Hide, Log and Menu are put away while a film plays and come back with the first line. Start still opens the menu, and a tap or A still skips a film seen before.
- Henry wore his lantern on his belt from the first scene, long before Aunt Kayla gives it to him. He now wears the same armor without it (`# wear: henry squire`) until "My very own lantern?!". Six new body pictures, `images/creatures/henry_squire_stances_1` and `_2`, are his own with the lantern painted out, using the belt and tunic from his still sprites; they are not in git. If they are missing he is drawn from his still sprites. `stills` in `story/cast.json` lets an outfit borrow another's still sprites.
- Tristan only says Bedimurk ran from Henry's lantern "again" once that has happened, at the Crossroads after the second lantern. It was wrong when the Conservatory came first.
- After the fourth lantern Pipwick no longer says there are more regions to help, in the valley or the Conservatory. In the Conservatory he uses a line already recorded for the clocktower.
- Six narrator lines straight after minigames were in the present tense while everything round them is in the past. They are cut and kept as `// CUT (recorded...)` comments: the next line tells the same thing. No line needs a new recording.
- Tests: every part of `npm test` passed; `npm run save-check` against builds 14 and 17: all 43 saves of each load exactly. (A save made in the library before the gift, on an older build, keeps the lantern on his belt until then.) The scene lists before and after differ only in the lines above. Every changed scene was looked at in Chromium 101 (the Flip 2's), and the film was tried with an imitated controller. Not tried on the Flip 2.

### QC scan: closing the game no longer loses a chapter (2026-12-23)

- The game only saved at choices, and whole chapters have none: closing it anywhere after "We're ready! Let's go!" sent Continue back to the Crossroads, even from the last scene, and the library and the second half of each region went the same way. It now also saves when a minigame ends, so at most the stretch since the last choice or minigame is replayed. The save's shape is unchanged, and "Back to last choice" still goes to the last choice.
- "New game" is one press away from "Continue" and took over its save. A game played for ten minutes or more is now kept, and shows in Load as "Before New game". The quick save, which only a keyboard can make, is left out of Load while it is empty.
- A on the controller skips the opening film once it has been seen, and cuts short a pause, as a tap on the screen already did.
- New `save-test`, part of `npm test`: plays the whole story through the real director and checks that every minigame leaves a save that carries on with the very next line, in the same place with the same music.
- Tests: every part of `npm test` passed on the build waiting to be installed (build 17) plus this change; `npm run save-check` against that build and the one on the Flip 2: all 43 saves of each load exactly. In Chromium 101 (the Flip 2's), finishing the Skybridge Crossing, closing the browser and pressing Continue went back to the Crossroads before and carries on after the game now; with an imitated controller, A skipped the film the second time, and the game before New game loaded from Load. Not tried on the Flip 2.

### Aunt Kayla holds out the pouch and the lantern (2026-12-23)

- Ryan: the gifts should appear in Aunt Kayla's hand, held out to the boys, then grow larger on the screen before fading off. The pouch now sits on her open palm and the lantern hangs from it by its strap; on the next line each one comes up large in the middle while the room dims, and then it fades off. The magic shimmer moved to the line where the lantern first appears. No spoken words changed.
- `# item: pouch kayla held` puts an object in somebody's hand (README). `hands` in `src/config.ts` says where the open hand is in a sprite and `holds` how each object sits in it, so a new pose or object only needs its numbers. Without a hand to hold it, the object floats as before.
- `staging-test` checks that whoever holds something out has an open hand, that it covers no face, and that nobody speaks while it is shown large.
- Tests: `npm test` passed; `npm run save-check` against the newest build: all 43 saves load exactly. The scene was looked at and filmed in the running game, and looked at in Chromium 101 (the Flip 2's). Not tried on the Flip 2.

### The objects of the story, onscreen (2026-12-23)

- Ryan: the things the boys find and are given were only ever described. They now float up beside whoever has them, large and clear of everyone's face, glide across when they are handed on, and sink away when they are pocketed.
- New tag `# item:` (README has the details). It is not part of a save: objects are put away before every choice, so saves keep their shape and `SAVE_VERSION` stays.
- Library: the cracked goggles, Aunt Kayla's pouch (hers, then Tristan's), the "Games for Two" book, Henry's lantern (hers, then his). Valley: the Sparkfire Cutter (Pipwick's, then Tristan's), Henry's lantern, the scrap of robe. Conservatory: the scratched crystal chip. Clocktower: the acorn caps, the checkers board, the pebble. Crossroads: all four clues side by side. Skybridge: Henry's pebble. No spoken words changed.
- Pictures: `drops/items/`, trimmed as they come in, or the new `story_items` sheet (the book, a sharper crystal chip, the pebble and the board). The goggles, robe scrap, crystal chip and acorn caps are cut from the finale's own painting, the pouch from Aunt Kayla's ending sprite, and the lantern and the Cutter are the minigames' own. The book, the board and the pebble have no picture yet, so nothing shows for them.
- `staging-test` now also checks that every object shown belongs to someone who is there and covers nobody's face.
- Tests: every part of `npm test` passed; `npm run save-check` against the newest build: all 43 saves load exactly. The library, valley, conservatory, clocktower and Crossroads scenes were looked at in the running game, and the library and Crossroads also in Chromium 101 (the Flip 2's). The Skybridge pebble has no picture to look at yet. Not tried on the Flip 2.

### Cuckoo Chaos and Crystal Song laid out like the Flip 2's buttons (2026-12-23)

- Ryan: the buttons in the two diamond games were labelled for an Xbox controller. The Flip 2 has X at the top, Y on the left, A on the right and B at the bottom, so the doors and the crystals now wear those letters, and each letter works the door or crystal it is on. Colours, notes and songs stay where they were.
- The layout is in one place, `FACES` in `src/minigames/framework/input.ts`, and the on-screen touch buttons follow it. The hosted web build, played with an Xbox controller, keeps the Xbox layout.
- Every other prompt names a button by its letter rather than its place, so none of them changed.
- This counts on the Flip 2 sending the letter printed on the button (its "Retro" controller style), not the letter an Xbox pad has at that spot.
- Tests: every part of `npm test` passed. In the dev build with the Flip 2 build's pictures and an imitated controller, each of the four buttons reached the right door and the right crystal, and the hosted build's layout was still the Xbox one. Not tried on the Flip 2 yet.

### Dev mode: jump anywhere (2026-12-23)

- Ryan: a dev mode in the unlocked game, to jump into any scene, minigame or anything else. "Dev mode" on the title page and in the pause menu opens a page with every scene and, inside it, every line, choice and minigame, and a second tab with every level of every minigame. It is made for the gamepad; the README has the buttons.
- A jump arrives with what a player would have there: the room, who is there and in which outfit, the music, the choices used up and the lanterns lit. `src/dev/atlas.ts` works this out by playing the script down every branch with the real director, so nothing has to be kept up to date by hand. X shows a scene as it is after other regions, since its lines change.
- Only while the device is unlocked. The app answers `/device.json` from Android's own lock state, asked again each time the page is opened and whenever the game comes back to the front. An older app, a failed answer or a web build counts as locked, and locking the device ends dev mode.
- Nothing is kept from the first jump on: saves, settings, stars and Hold the Light's best time go to memory (`src/shell/sandbox.ts`), and leaving loads the page again. A red mark at the top says so.
- The reading bar no longer slides under the Menu button when the controller's button names show.
- This needs a new app shell: the "Android shell" workflow builds it when `engine/android` changes.
- New `atlas-test`: every scene in the script is found, and all of the 2,800 or so jumps come up on the right line or choice, with a picture and the right music.
- Tests: every part of `npm test` passed, here and with this added to the newest Flip 2 build. In a production build, with an imitated controller, in Chromium 101 (the Flip 2's) and a current one: jumping to a line and to a minigame, the story going on after it, leaving, and locking midway. The stored save, slot, settings, stars and best time were identical before, during and after. On an Android 13 emulator with Sparks Lock, the app gave the right answer locked, after a restart, unlocked, locked again and with the lock removed. Not tried on the Flip 2 yet.

### The Ironwood Beacon, choked in vines (2026-12-23)

- Ryan: there should be a picture of the Ironwood Beacon when Uncle Ryan explains what is wrong with it. It was made (`rooms/valley_canopy_dark`) but nothing used it. It now comes up as he points to the sky and stays until he has told the boys about the vines.
- The claw marks line moved from the middle of that talk to just after it, so it brings the scene back to the forest floor and leads into "Was it Bedimurk?". Its recording is unchanged.
- The boys now also reach the top of the tree with the Beacon still dark, before and during Vine Blaster; the lit picture comes up, with a gold flash, on "The Ironwood Beacon blazed to life". Before, it was already lit when they got there.
- `# picture: rooms/<name>` shows a room's picture as a full picture, so it needs no second copy.
- Tests: `npm test` passed; `npm run save-check -- origin/main`: all 26 saves load exactly. Both scenes were played in the dev build with the Flip 2 build's own pictures and looked at line by line.
### The Climb: twice as long, and kinder (2026-12-23)

- Ryan: "falling stones should not do damage. They are too fast to dodge." Falling scrap is now only for show: it crumbles to dust on the boy's head. No new hazard took its place.
- Ryan: critters should stay beaten. A rat, bat, cobra, slime, lurker, imp or spider that is shooed or bounced on is gone for the rest of the try. No way up needs one to bounce on: `climb-test` climbs every stretch without them.
- Ryan: the levels were over in under 30 seconds, so all 50 are about twice as long. Each has a new upper half on top of the one he knows, with a landing between them that catches falls. The story's six are hand-made (2.0 to 2.4 times the fastest run of before); the 44 arcade ones come from `climb-gen.mjs --upper` (`climbMoreUpper.ts`), which now also builds free-standing chimneys to spring up and turns down a half that doesn't make the climb 1.75 to 2.6 times as long. In the first stretch and every other arcade stretch the light shard moved to the new half.
- Because a try is longer: a moss ring is also where the boy wakes, with all his hearts, when they run out (before the first ring the stretch still starts over). There is never more than 40 rows to the next one, which `climb-test` checks. Three stars now allow one bump, two stars three.
- Critters off the screen sleep, and only what's in view is drawn, so the longer maps cost no more per frame.
- Tests: `npm test` passed here, and on a merge with the build that is on the Flip 2 now (dev mode and the extra arcade levels). `climb-foes-test` checks that a shooed critter stays away; `climb-test` also checks the rings, and that no cobra spits at one. A scripted player climbed all 50 stretches in the real game, critters and all (on stretch 42 its last run was the new half only, and on 48 one gust imp was shooed first). Not tried on the Flip 2.

### Wall jumps that carry you, and Henry's lantern swing (2026-12-23)

- Ryan: wall jumps were "difficult and 100% manual". Now A on a wall springs the boy off it and carries him to the wall opposite, where he clings by himself, so tapping A alone zigzags up a shaft. The d-pad still steers him in the air, still climbs a single wall when held toward it, and down lets go (`platformer/physics.ts`).
- Kinder timing: he holds still a moment before he slides, A pressed just before the wall is kept for the spring, A just after leaving it still counts, and a quick tap springs as far as a long press. Jump at a wall and let go of the d-pad, and he still clings.
- Henry now swings his lantern when he shoos critters, with a golden arc, and the flash comes from the lantern. His poses are the sword frames already on his sheet, with the sword painted out and a lantern drawn in by code, so there is no new picture (`platformer/hero.ts`).
- Skybridge Crossing shares both changes. No map changed; The Climb's hints say how to spring.
- New `wall-kick-test`: tapping A alone climbs shafts 3 to 6 cells wide with quick and slow taps. It fails under the old rules.
- Tests: `npm test` passed, which includes every stretch of The Climb and Skybridge; the 40 Skybridge stretches of the "more arcade levels" branch also passed with the new rules. Not yet tried on the Flip 2.

### The Climb: a dark trunk lit by the lantern (2026-12-23)

- Ryan: a first, small pass at Celeste's look for the tree climb. The trunk is now dark, and the boy's lantern lights the stone round him, with soft shadows behind every ledge. Crystals, moss and moss rings glow, and shafts of daylight come down as the top gets near (`platformer/lighting.ts`, plain 2D canvas so the Flip 2's Chrome 101 can run it).
- Nothing that hurts hides in the dark: every critter, spider and falling scrap carries its own pool of light and is drawn again over the dark, bats have a violet halo, and the edges you can stand on stay faintly visible everywhere.
- Dust hangs in the air, brighter near the light, and stirs as the boy rushes by. He stretches on jumps and squashes on landings (`springy` in `runner.ts`; looks only, his box never changes).
- The back wall is brighter in itself, and its red paint is faded so it doesn't look like danger. If a screen can't keep up, the glows and dust switch off and the light stays.
- Controls, physics, maps and critters are untouched. Skybridge Crossing shares the code but doesn't opt in: 40 of 40 sampled frames came out identical to before.
- Tests: `npm test` passed; after a last change to how crumbling rock and critters are drawn, `climb-test` and the type check were run again and passed. All six story stretches were run from the bottom to the shard and the top in the real game. Drawn in Chromium 101 too. Not yet tried on the Flip 2 itself.
### Bedimurk's sprites agree with his pictures (2026-12-23)

- Ryan: a pass over Bedimurk's sprites together with the full pictures of him. Every scene he is in was played line by line. No words changed, so no recording did either.
- He keeps his glasses. They used to vanish as soon as `bedimurk_glasses` came down; now he wears a new outfit, `glasses` (neutral, happy, sad, surprised, thinking), from that picture on. The glasses are drawn onto his robe sprites, on the same canvas, so nothing needed measuring again.
- The clues can be seen. The text box covered them in `bedimurk_clues`, so they get a close view (`bedimurk_clues_close`), and the boys kneel beside him (`bedimurk_kneel`) before and after it. He stays curled up until he lowers his paws; before, he stood up in between.
- On the bridge his picture comes up on the line that first describes him, not two lines after his sprite. In the valley he is closer (`bedimurk_valley_close`); he was tiny, with his head at the edge of the screen. In the library and at the conservatory the picture goes on the line where he runs off.
- Logan is off stage while Bedimurk has the truck, since the only sprite of Logan without it is a worried one. The truck picture stays through his laugh.
- After a lost round of Hold the Light, Bedimurk faces the family instead of standing between them, and gloats rather than smiles. Bedimurk is there for the goodbyes, with the glasses on. He flinches at Henry's lantern at the Crossroads, and Pipwick is nervous when he wakes in the clocktower.
- New art, not in git: `/mnt/project-files/bedimurk/images` (five sprites, three pictures), ready to copy into `engine/assets/images`. The pictures are cut from the ones we have. A build without the five sprites would show a placeholder for him after the glasses.
- Tests: every part of `npm test` passed on the newest combined build (build 15) with these changes; `npm run save-check` against builds 13, 14 and 15: all 43 saves load exactly. Every changed scene was looked at in the dev build with that build's own pictures. Not tried on the Flip 2 yet.

### Rune Match recorded; Logan stays silent (2026-12-22)

- The seven Rune Match lines are recorded, so every line has its voice except Logan's 14. Ryan: Logan has no voice, and it stays that way.
- Any line without a voice now stays up at least 2.2 s after it is typed out when Auto is on, so "Big road!" can be read. Without Auto, a line waits for the button as before.
- Tests: `npm test` passed; `npm run save-check -- origin/main`: all 26 saves load exactly.

### 92 more arcade levels: Cuckoo Chaos, Book Catch, Crystal Song and Hold the Light (2026-12-23)

- The other four short games. The story still plays exactly the levels it did; Book Catch and Crystal Song now say how many those are (`storyLevels`), so it can't run on into the new ones.
- Cuckoo Chaos goes from 8 hours to 30 (`games/cuckooHours.ts`): doors that open in turn round the clock, mirrored doors, left doors only, three at once, choirs of cuckoos with one squirrel among them, and squirrels that peek twice.
- Book Catch goes from 5 shelves to 30 (`games/bookShelves.ts`): twin runes (the second is a bonus: missing it costs nothing), springy runes, runes that turn over like coins, feathers, quick and slow ones, harvests where nearly all match, and more wind.
- Crystal Song goes from 5 verses to 30 (`games/crystalVerses.ts`). Thirteen are real songs whose first lines need only four notes: Twinkle Twinkle, Jingle Bells, Old MacDonald, Up on the Housetop, Silent Night, Jolly Old Saint Nicholas, Auld Lang Syne and others, all long out of copyright. The crystals are tuned to each song, and the strip leaves a gap where a line ends.
- Hold the Light goes from 4 waves to 24 (`games/holdWaves.ts`), then Endless: five more nights of four waves. Each night starts a new light with a few powers to pick, against its own critters: wings, slimes, rats, thunder, and all of them. Giants, twice the size, leave big motes and a heart. Endless is now the 25th level; its best time is kept, but any stars it had show on wave 5.
- In these games each extra level lights its lantern (or melts its frost) from nothing to full by itself (`framework/progress.ts`).
- `more-levels-test` checks the four lists and runs with `npm test`.
- Tests: every part of `npm test` passed. Every level of the four games started and drew without an error. A simulated player at two skills played every level 10 times or more: the better one won most levels at least 9 times in 10, the weaker one had trouble mainly on the last few, and won most of those in easy mode. The songs were checked note by note on paper, not by ear. Not tried by hand or on the Flip 2 yet.

### 61 more arcade levels: Skybridge Crossing and Vine Blaster (2026-12-23)

- Ryan: more levels for the games whose Minigames page had nothing the story doesn't. The story plays exactly what it did before.
- Skybridge Crossing goes from 4 stretches to 40 (`games/skybridgeMoreLevels.ts`). `tools/skybridge-gen.mjs` lays each one out from a hand-written plan of set pieces (bridges, slides, lifts, chimneys, light planks, gusts and so on), and keeps it only if it is tidy (gaps between rock at least 4 across, 4 clear rows overhead, nothing nasty by the start, the gate or a lantern) and can be played.
- `skybridge-test` now also plays every stretch in real time, with the planks, lights and gusts moving, and never needs the double jump. The clockwork it uses is the game's own (moved from `skybridge.ts` to `skybridgeLevels.ts`). It runs on every core.
- No trees where a ledge or a plank hangs low overhead.
- Vine Blaster goes from 5 waves to 30 (`games/vineWaves.ts`): packs, pincers, spore storms, old guards, gift nights and four more Bramble Hearts. Each extra wave frees the Beacon from caged to shining by itself. `vine-blaster-test` checks the list.
- Tests: every part of `npm test` passed. The checker's moves were also fed to the real Skybridge game for all 40 stretches (critters off): every one was won without losing a heart. A simulated player with slow, shaky aim won the plain waves nearly every time and the Bramble Hearts about 7 times in 10 (nearly always in easy mode). Not tried on the Flip 2 yet.

### New back-view boys in Cuckoo Chaos and Vine Blaster (2026-12-22)

- Ryan's two new sheets, `drops/sheets/tristan_back_aim` and `henry_back_aim`: each boy painted whole from behind, four times (waiting, aiming level, diagonally and steeply up). They replace the turning-arm version, which looked unnatural, and the older jointed boys in these two games.
- `src/minigames/rig/lightBoy.ts`: he takes the pose nearest to where he aims, passing through the ones between so the arm sweeps, and leans a little for the rest. Mirrored, he aims at things on his left. He looks into the scene while he waits. The beam and the shots start at the crystal or the lantern's glass; those points are measured from the pictures, so a redrawn sheet needs measuring again.
- The games use them when all eight pictures are in `minigames/boys/` (`<who>_wait`, `_level`, `_diagonal`, `_steep`). Without them the older boys stand in.
- In Cuckoo Chaos the boys stand one on each side, so the Cutter never crosses Henry. They lean in with a flash there, and while charging a big shot in Vine Blaster.
- Vine Blaster: the bough had see-through gaps along its top, so the boys seemed to float. It is solid now.
- Tests: the scripts behind `npm test` and the type check passed. Every pose was checked on both sides: the light point sits on the crystal or the glass, and the boots stay within a pixel. A bot won Cuckoo Chaos hours 1, 2, 5 and 8, and lost by flashing cuckoos and by doing nothing. Both games were filmed with each boy aiming and shooting. Not tried on the Flip 2.

### Cuckoo Chaos: an overhand throw instead of the shove (2026-12-22)

- Ryan: the shove looked awkward, because it pushed the acorn out over the ledge and then the acorn flew up. Now the squirrel winds up and throws it overhand; it leaves his paw, arcs up into the gears, and they jam when it lands.
- Ryan's new squirrel sheet, `drops/sheets/cuckoo_chaos_squirrel` (2x2: crouched, hurt, wind-up, throw), replaces the older squirrel. The poses are lined up by the feet, so he doesn't slide.
- The shard squirrel and the loose acorn still come from the older guests sheet, recoloured to match the new one. They are files of their own in `drops/minigames/cuckoo_chaos/` now, so the `cuckoo_chaos_guests` sheet and `squirrel_push` are gone.
- A squirrel holding the golden shard no longer throws: he ducks back in with it. It still costs a heart.
- `sfx.whoosh` takes a `delay`.
- Tests: the scripts behind `npm test` and the type check passed. A bot won hours 1, 2, 5 and 8, and lost by flashing the cuckoo and by doing nothing. The throw was filmed from a left and a right door in the dev build. Not tried on the Flip 2.

### The title page moves (2026-12-22)

- Ryan: his video loop is the title menu's background. `titleClip` is now `story/title_loop`: his `film\c25_loop.mp4` (the title picture brought to life: clouds, waterfalls, the beacon flaring), 8.5 s, silent under the title music.
- The original jumped slightly where it starts over. Its last 1.5 s now melt into its first, so the join is no bigger than the step between any two frames. Enlarged from 720p to 1080p, lightly sharpened, VP9 for the Flip 2's older browser engine.
- The clip goes straight into `engine/assets/clips/story/title_loop.webm`, as the opening film does, never through drops (that would encode it a second time). Not in git, like all video.
- The still title picture shows until the clip has a frame ready, then the clip fades in over it. If the clip is missing or can't play, the picture stays. The clip carries on after the lid is closed and opened, and stops when a game or the Minigames page opens.
- Tests: every part of `npm test` passed. In Chromium 101 at 1920 x 1080, with the assets of the installed Flip 2 build: the clip plays, loops with a normal frame gap at the join, restarts after a pause, is gone once a new game starts, and the picture stays when the clip is missing. Not yet tried on the Flip 2.

### No more flashing pixels at the sides of the screen (2026-12-22)

Ryan, on the Flip 2: some pixels along the left and right sides flash or show the wrong colours at certain points.

- Vine Blaster: its painted backdrop (`minigames/vine_blaster/canopy_backdrop`) had been missing from every packed build, and the plain stand-in had rounded corners and stopped 4 px short of each side. Nothing cleared the canvas there, so old frames stayed and the glows piled up on them. The stand-in now reaches the edges (Book Catch's too). The painted sky was found in the minigames preview; a copy for `drops/minigames/vine_blaster/` is in the project files.
- Hold the Light: a screen shake in a corner of the plateau looked past the edge of the ground, with the same result. The shake now stays on the ground.
- Every minigame frame starts from black (`Host.paint`), so a spot a game leaves bare can no longer flash.
- Story: `# shake:` slid the whole scene and showed up to 24 px of black at the sides. The scene now grows by up to about 2% as it shakes, enough to cover it.
- The stage is fitted to the page's exact size, not the rounded one, so screens whose width is not a whole number of CSS pixels get no thin uncovered line.
- Tests: `npm test` passed. Every minigame was drawn over a magenta canvas for 160 frames, with shakes at full strength, and the outer 12 px checked: Vine Blaster and Hold the Light showed magenta before, none do now. In Chromium 101: no gap at any edge over 4,800 moments of the strongest story shake, nor at six screen densities. Not yet tried on the Flip 2.

### Cuckoo Chaos: the acorn is shoved out of the doorway (2026-12-22)

- Ryan: the shove stayed inside the house. The squirrel now leans out over the sill, in front of the frame, and shoves his acorn out; it flies up and into the gears, which jam when it lands instead of before. Then he slips back in with empty paws. He always turns toward the gears, so at the left-hand doors he shoves to the right.
- `drops/minigames/cuckoo_chaos/squirrel_push.png` is a file of its own now: Ryan's shoving squirrel without the acorn, which is drawn apart so it can leave his paws. The guests sheet's fourth cell is no longer used.
- Tests: `npm test` passed. The shove was looked at frame by frame from doors on both sides. A bot won hours 1, 2, 5 and 8, lost by flashing cuckoos, and lost by doing nothing.

### Cuckoo Chaos: the painted art is in (2026-12-22)

- Ryan made the three pictures: the squirrels, cuckoo and acorn, the clock house with its doors, and the clock wall. They replace every drawn shape; the pictures themselves stay on disk (`drops/`), as always.
- The doorway is a dim wooden box with a low warm light, a floor, and shade under the arch, and each squirrel has a shadow under his feet, so he stands in the house instead of on top of it. Squirrels keep one size in every pose.
- Ryan: the cuckoo looked like a sprite pasted on another sprite. It now stands on a wooden sled that rides two brass rails from the dark back of the clock, over the sill and out in front of the frame, growing and catching the light as it comes. Its shadow falls on the house and the shelf, and it bows as it sings. The picture is a file of its own, `drops/minigames/cuckoo_chaos/cuckoo.png`: Ryan's bird without its sideways spring and wall plate, on a sled cut from the house's own wood. The guests sheet's fifth cell is no longer used.
- A peeking squirrel comes up to his whiskers. The doors' hinges lap over the brass frame. The houses are a little taller and the gears a little darker.
- Tests: `npm test` passed. Every pose was looked at close up in the doorway. A bot won hours 1, 2, 5 and 8, lost by flashing cuckoos, and lost by doing nothing. Not yet tried on the Flip 2.

### Cuckoo Chaos ready for painted art (2026-12-22)

- Ryan: the squirrel game's art is too clipart-like. Three pictures replace every shape that was drawn in code: `drops/sheets/cuckoo_chaos_guests.png` (3 x 2: the squirrel with an acorn, with a shard, startled and pushing his acorn in; the cuckoo; the acorn), `drops/sheets/cuckoo_chaos_house.png` (1 x 2: the clock house with a black, empty doorway, and its pair of doors) and `drops/minigames/cuckoo_chaos/bg.png` (the wall the clocks hang on). Both sheets are in `tools/sheets.json`. Until they are made, the old shapes stand in.
- The game finds the doorway in the house picture by itself, cuts it out, fits the doors to it, and stands the squirrel behind it. If it can't find one it keeps the drawn house.
- The plain clock face is gone, because it covered the painted clock. Gear Fit's brass gears turn in its place; they shudder and stick when an acorn gets in.
- The clock houses are about a quarter bigger and further apart, they cast a shadow, and the buttons under them are brass-ringed stones. The d-pad's houses are shut and dim until hour 4, instead of see-through with a bar across.
- Tests: `npm test` passed. Both sheets and the wall were tried with dummy pictures through `npm run drops`. A bot won hours 1, 2, 5 and 8, lost by flashing cuckoos, and lost by doing nothing.

### The ending: the family in the doorway, looking at you (2026-12-22)

- Ryan: use the doorway picture as a background and stand the family in it as sprites in their home clothes, looking into the camera, with their true sizes set in the game. The painted picture for each person is gone. The family now gathers in the doorway one by one, and the last line, "is the brightest light of all", is all six of them together.
- New close rooms (`closeRooms` in `config.ts`): people stand thighs up, are never mirrored, keep the light they were drawn in, and step forward as they come in. Logan kneels in front of the others (`closeInFront`). `tools/closeups.json` holds each picture's true size.
- G-Mom's talk with the boys is by their window (`rooms/bedroom_window`, cut from `bed_morning`), with her crystal hanging behind her. The boys answer in `morning_tristan` and `morning_henry`.
- Five recorded lines are out because they don't work to the camera: "The brothers looked at each other...", "She caught the boys' eyes...", "Tristan and Henry looked at Logan...", and G-Mom and Mom's "Let them wake up, Lauren" and "Adventure? They've been asleep all night!". They are kept as comments where they were, with their recordings and voice tags. G-Mom's wink now has no words over it.
- `staging-test` checks that everyone in a close room faces the player and that no cut edge shows.
- Tests: every part of `npm test` passed (with `staging-test` and `sprite-test` extended), and so did `npm run save-check -- origin/main`: all 26 saves load exactly. The whole ending was played in the dev build with Ryan's sprites, and every change of picture was looked at.

### One picture per character, and everyone facing the right way (2026-12-22)

- Ryan: sprites sometimes showed twice during changes. A new face or pose was a second picture faded in over the first, which stayed up (at its old spot, if the character had moved) until it was covered. Each character is now one sprite whose picture is swapped in a single frame, with a small give at the knees (`src/ui/settle.ts`, `spriteSettleMs`). The boys' figures change stance the same way; only their features blend, for 90 ms.
- Someone leaving is gone before the others close up, someone arriving fades in once there is room, and people who swap places fade out and in instead of walking through each other (`SPRITE_EXIT`).
- When a story picture dissolves in, the people standing on the old one go first, and they come back only once a picture is gone: before, small Tristan stood in front of the painted Tristan for half a second.
- Turning round is one frame with the same small give. It used to squeeze the character to a thin line half way.
- Ryan: sprites sometimes looked away from the speaker. The speaker faced whoever stood nearest, so Tristan answered Aunt Kayla with his back to her whenever Henry was a little closer. The speaker now faces whoever they are talking with (`attend` in `sprites.mjs`; `pair` and `also` in `cast.json`), and on narration people keep looking at the same person even when places change.
- New test, `staging-test`: plays every line of the story through the real director and fails if a listener faces away from the speaker, a speaker faces away from someone they name, or anyone faces off stage. All 1,111 staged lines pass.
- Tests: `npm test` passed. Filmed in the dev build at every frame: in the Library scene the old version drew someone twice in 7 changes, the new one in none; nor in the ends of the Library, Clocktower and Skybridge. The same four scenes in Chrome 101 (the Flip 2's version): none.

### Rune Match, and the rest of Bedimurk's pictures (2026-12-22)

- Ryan, after the Flip 2 playtest: Aunt Kayla's second minigame and Bedimurk's insert pictures are missing. The game had never been built, and only 3 of the 11 pictures had a place in the story.
- Rune Match (`games/runeMatch.ts`, with its rules in `runeMatchBoard.ts` and its walls in `runeMatchLevels.ts`): swap two rune stones side by side and line up three of a kind to light the Lantern of Knowledge. Four in a line leaves an arrow stone that clears a row or column, an L or T leaves a burst, and five leaves a prism that clears one kind. Later walls have ink stains to wipe away and torn pages to bring down. 40 walls, 8 of them in the story, after Book Catch, with a short scene leading in. A swap that lines nothing up costs nothing; easy mode gives half as many swaps again and quicker hints.
- Seven new lines in the library (to be recorded): three for the narrator, one each for Henry and Tristan, and two for Aunt Kayla.
- Pictures now shown: `bedimurk_library`, `_valley`, `_crossroads`, `_conservatory`, `_asleep`, `_awake`, `_bridge` and `_clues`, and `dad_workbench`. Each goes away at the next line somebody on stage speaks, or a little later where the moment is longer.
- The words inside every minigame are now in the game's own typefaces. They asked for "Cinzel" and "Alegreya", but the fonts are called "Cinzel Variable" and "Alegreya Variable", so they had been falling back to a plain serif.
- `npm test` has a new check, `rune-match-test`: the rules, and that a simple player wins every wall in its swaps (story walls at least 9 times in 10).
- Tests: `npm test` passed; `npm run save-check -- origin/main`: all 26 saves load exactly. Walls of Rune Match were played through the controls in the dev build, from the scene before it to the line after, and every new picture was looked at in its scene.

### Faces hold still while someone speaks (2026-12-22)

- Ryan, after playing on the Flip 2: the sprites look awful, as if the faces were being animated. They were. The open-mouth pictures (`_talk`) swapped in with the voice, and some of them smear the face: on Aunt Kayla's first line an eye landed on her cheek. Talking mouths are now off for everyone, the boys' figures included (`talkingMouths` in `config.ts`).
- Most looking-down stills (`_down`) were drawn with a bigger or bent head, so the head jumped when they swapped in. Measured against their stills, 10 of 53 only move the eyes (all of Aunt Kayla's and three of G-Mom's); only those are used (`lookDown` in `config.ts`). The other grown-ups look level.
- Pictures that are switched off are no longer loaded, so the Flip 2 keeps fewer in memory. No picture or story file changed.
- Tests: `npm test` passed. Played in the dev build with the Flip 2 build's own pictures: Aunt Kayla's arrival, the end of the Clocktower and the end of the Conservatory.

### The intro film goes in; a reason to visit the boys' room (2026-12-22)

- Ryan's intro film (`FHD_intro.mp4`, 4:41) is `clips/story/opening_film`. It covers the whole of the old bedroom opening, from the rain on the window to Henry grabbing the lantern and the title, so those scenes are out of `act1.ink` and the story picks up in the realm. The menu's music stops before the film, which has its own sound. The clip was made at 1080p24, about 3.7 Mbps VP9, for the Flip 2.
- The film goes straight past the three questions the boys could ask Pipwick in the bedroom. "This is a dream, right?" and "You sure you got the right kids?" are now asked in the realm with the armor questions, on their recorded clips. "What's a Great Beacon?" is out, since Pipwick has just explained it there.
- Ryan: Uncle Ryan shouldn't duck, and there has to be a reason for everyone to come into the bedroom. The family is over for breakfast and nobody may start until the boys come down, so each one who goes up to fetch them gets sent for in turn: Mom, Uncle Ryan, Aunt Kayla, Dad (who stops at the squeaky hinge), and at last G-Mom. Told in five new narrator lines; the family's recorded lines are untouched.
- The door pictures are to be close-ups from the waist up, after Ryan's reference, so the faces hold their likeness. Ryan: the clothes there should not be modern after all, only simpler and more relaxed than the realm outfits, and of the same world: linen, wool and handknits.
- `save-check` counted a scene's choices while playing them, so it reported good saves as misfits. Fixed; the game's own check was right all along.
- Tests: `npm test` passed; `npm run save-check -- origin/main`: all 26 saves load exactly. The film was played from New game to the realm in Chromium 101 (the Flip 2's version) from the packed game.

### Back to reality: no realm costumes in the bedroom (2026-12-22)

- Ryan: the morning is a "back to reality" moment, so nobody should be in their realm outfit. The family's sprites only have those costumes, so none are on stage in the epilogue any more. Every picture there now falls back to `bed_morning` (the boys waking up) until it is made, never to sprites.
- The door pictures' prompts take only the face, hair and build from each character sheet and dress them in ordinary modern clothes in the colours of their realm outfits. G-Mom's secret gets a picture of its own, `gmom_bedside`, and cuts between her and the boys (`morning_tristan`, `morning_henry`). 14 pictures are to be made.
- No line changed, so every recorded clip still fits.
- Tests: `npm test` passed; `npm run save-check -- origin/main`: no save goes back to the very start.

### The bedroom door ending (2026-12-22)

- Ryan: the ending's group shots and the living room can't be drawn, so the epilogue is now his Rivendell idea. The boys wake, and the family comes through the bedroom door one at a time: Mom with her book, Uncle Ryan ducking, Aunt Kayla crocheting, Dad fixing the squeaky hinge (it was the kitchen sink), Logan's truck, and G-Mom last with a quiet look. Then her secret, the truck's spark, and a table laid for everyone. The living room is no longer used. Every character's recorded line there is kept as it was; 8 narrator lines are new and 7 are gone (`voice-tags.json`).
- Pictures that were made but never shown are wired in: Bedimurk curled up, taking the truck and getting his glasses; the three hugs (G-Mom's on the bridge, then Mom's, Dad's and G-Mom's as their voices play on the ride home); the boys waking up; and a few of them behind the closing words.
- `# picture: door_mom, none`: a list shows the first picture that is made (`firstMade` in the director), so the ending plays today with sprites and each new picture takes over once it is in. 13 are to be made: `door_open`, `door_mom`, `door_ryan`, `door_kayla`, `door_dad`, `door_logan`, `door_gmom`, `gmom_crystal`, `truck_glow`, `cake_table`, `morning_tristan`, `morning_henry`, `realm_lit`.
- `# clip: opening_film` opens the story. Until Ryan's film is in, `drops/videos/opening_film.mp4` is a 5 s stand-in card and the bedroom scene plays on after it. The parts the film covers come out when it goes in.
- Tests: `npm test` passed. The ending was played from Bedimurk's defeat to the last line in the dev build, with every change of picture looked at.

### No tunnel, door creak or snoring (2026-12-21)

- Ryan: the intro film takes the place of the tunnel, and the door creak and snoring aren't needed. Removed `# tunnel: 3` from the end of the bedroom (act1), `# sound: door_creak` (conservatory) and `# sound: snoring` (clocktower). The narration still describes the creak and the snoring. The tunnel tag and its code stay in the engine, unused. `truck_vroom` is now Ryan's pick, "Truck Engine (1)" from his Vehicle Game SFX pack: the whole 1 s with a 0.12 s fade in and a 0.4 s fade out, levelled by drops to -18 LUFS like the other effects (`drops/sfx/truck_vroom.wav`, not in git). The Crossroads `# sound: wind` (hub) is cut too (Ryan). Every sound the story asks for is now in the game.
- Tests: `npm test` passed; `npm run save-check -- origin/main`: no save goes back to the very start.

### The title page shows Ryan's lettered name (2026-12-21)

- Ryan set the game's name in SwashingtonJF for the film. It's an Adobe Fonts face, which may not be bundled with the game, so his lockup comes in as a see-through picture: `drops/pictures/title_logo.png` (rendered at 3x from his Illustrator file, 1797 x 1572). `config.titleLogo` names it; the title page shows it in place of the typed name, with a thin brown edge so the gold reads on the vellum. With no such picture the typed name in Cinzel Decorative comes back.
- Tests: `npm test` passed. Looked at the title page in the dev build at 1920 x 1080.

### Everything lands on main; save check (2026-12-19)

- Ryan: lock the game and merge it all to main. PR 18 (which carried 14 to 17) and then PR 21 (which carried 19 and 20 with their conflicts already resolved) were merged into `main`. 19 and 20 were closed since their commits are all in main. Main is now the same tree as the PR 21 branch.
- `npm run save-check -- <build>` (new, `tools/save-check.mjs`): takes the story from an older build, makes a save at every choice, and loads each into the current story the way the game does. Old `main` (before the rewrite): 34 saves, 15 load exactly, 19 restart their scene, none go back to the very start. The playtest build (PR 18) and the Xbox build (PR 20): 26 saves, 16 exact, 10 restart their scene, none lost. The save shape (`Scene`) didn't change, so `SAVE_VERSION` stays 2; new settings (effects and voice volume, touch buttons) fill in from the defaults.
- Voice files on Ryan's PC against the sheet (1,191 lines): every line has a clip except Logan's 14 (no voice ID set for him yet). 8 clips on the sheet are still on the voice maker's cut-off list.
- Tests: `npm test` passed on the merged tree; `npm run save-check` as above.

### The boys keep their figures; the others' stills look down and talk (2026-12-16)

- Ryan: Tristan and Henry stay figures; everyone else is drawn from still sprites. `config.figures` now lists who is drawn as a figure (`["tristan", "henry"]`).
- A still looks down at someone shorter: facing a character under `config.lookDownBelow` (0.9) of its own cast height, it shows `<sprite>_down` when there is one. Whom it faces follows the figures' rule (`lookTargets` in `src/engine/sprites.mjs`: listeners look at the speaker, the speaker at the nearest other character).
- A still talks: its `<sprite>_talk` (or `_down_talk`) twin is laid over it and shown while the mouth is open, by the same voice loudness the figures use (`talking` in `src/ui/talk.ts`, App.svelte).
- Sheets: a sprite sheet's twins `<sheet>_down`, `<sheet>_talk` and `<sheet>_down_talk` in `drops/sheets/` are cut into the same files with that suffix (`tools/sheets.mjs`). A talking twin gives only its mouths: each is lined up on its closed-mouth sprite by the head (`mouthOntoStill` in `tools/lib/talk.mjs`) and laid over it, so the two match pixel for pixel elsewhere; `npm run drops` places a talking sprite exactly where its still goes.
- Tests: `npm test` passed (new `lookTargets` cases in sprite-test). Tried with stand-in sheets made from Mom's figure art (twins drawn 3% bigger and shifted): the talking sprites came out with only the mouth changed and the same outline; in the dev build Mom looked down at the boys, and her talking sprite sat exactly over her still and flickered with the mouth.

### Back to still sprites (2026-12-15)

- Ryan: the figures look wrong; everyone goes back to one still sprite per face, and he will make new ones. `config.figures` (off) switches the figures off: they aren't loaded, so every character is drawn from its stills. The figure code and measurements stay, unused.
- `tools/sheets.json` now lists every face the story asks for in each outfit: added Tristan and Henry `sad` (armor), Tristan `smiling` and Henry `excited` (pajamas), Kayla `surprised`, and a third Mom sheet (`shrug`, `waving`). Three lines that wore a face used only once in pajamas now use one already on the sheets (act1: Henry `confused`; skybridge: Henry `excited`, Tristan `confused`).
- Tests: `npm test` passed.

### Women's heads sit lower, Uncle Ryan's head bigger (2026-12-15)

- Ryan: the women's heads floated too high and Uncle Ryan's head looked too small. Mom's, Kayla's and G-Mom's heads now sit lower on the neck (`head.neck` in `figureDef.ts`); Uncle Ryan's head scale is 0.7 (was 0.64).
- Long hair: the line between the hair drawn behind the body and the head drawn in front is now found in each head picture (`src/minigames/rig/jaw.ts`: skin against golden hair, searched up from below), so it follows that face's own jaw, open mouths included. The fixed outline left a band of hair under the chin that lay over the collar once the heads came down; it is now only the fallback when a picture can't be read.
- Tests: `npm test` passed. Every face, level and lowered, and talking was looked over in the preview.

### Figure heads re-fitted, long hair over the shoulders (2026-12-15)

- Ryan: the heads sat wrong and the women looked broken. Every grown-up's head was measured again against the 3/4 view of their reference sheet (head height and chin height as parts of the whole figure). Mom's and G-Mom's heads were about a sixth too big, Dad's and Uncle Ryan's a little big, Bedimurk's far too big; Kayla's and G-Mom's sat too low on a short neck. New `head.scale` and `head.neck` in `figureDef.ts` (Uncle Ryan's head stays the same size on screen as Dad's).
- Long hair: the old straight cut along the jaw left a hard diagonal edge across the face and hid all the hair behind the body. `FigureDef.hair` is now a `behind` outline (plus `behindDown` for the lowered heads): only the hair inside it (the part behind the neck) is drawn behind the body, everything else in front, so the hair falls over the shoulders as in the reference sheets.
- Tests: `npm test` passed. Every character, pose and listener was looked over in the preview (zoomed on necks and hair) and compared with the reference sheets.

### Figure preview for everyone (2026-12-15)

- `figure-preview.html` (`npm run build:figures`) now shows every character with a figure, one at a time or everyone in a row at their cast heights. Faces and poses can be picked apart, Talk makes the mouths chatter as if a voice were playing, Look adds a listener (someone shorter brings in the lowered-eyes heads), Hold stops poses settling and big faces easing.
- The web copy can carry its pictures shrunk and packed, one picture per set (`images/atlas.json` + `images/atlas/<set>.webp`); the preview shrinks the measurements to match.
- `FigureRig` gained `hold` and `pose(stance)` for this page; the game does not use them.
- Tests: `npm test` passed. The page was checked in a browser, from the dev server and from the packed build.

### Kayla, Uncle Ryan, Logan and Bedimurk are figures (2026-12-15)

- Their heads, talking twins (and the grown-ups' lowered heads) and both stance sheets are cut and measured (`tools/creatures.json`, `kayla_everyday`, `ryan_everyday`, `logan_everyday` and `bedimurk_robe` in `figureDef.ts`). Kayla's long hair falls behind her body like Mom's.
- Some of Kayla's talking sheets came from another image maker as JPGs on white, at another size. The cutter now keys a twin like that (a JPG, or one whose boxes don't fit) by its corner colour, finds each head, and scales it onto the matching closed-mouth head before taking its mouth (`tools/creatures.mjs`).
- Uncle Ryan stands taller than the other grown-ups (`story/cast.json`: height 1.3, Dad 1.2), as Ryan asked, while a smaller head scale keeps his head the same size on screen as Dad's.
- Logan's first stance sheet drew four bodies; the three that match the poses are used until the new take (truck at his tummy for cheering) arrives.
- Tests: `npm test` passed. Checked on stage in the dev build: Kayla in the library, Uncle Ryan in the valley, Bedimurk in the library, Logan on the Skybridge.

### Talking mouths made in code (2026-12-15)

- The image maker keeps refusing the women's open-mouth sheets, so a head sheet can now say `"talk": "made"` in `tools/creatures.json`: its talking heads are made from the closed-mouth heads (`tools/lib/mouth.mjs`). The lips are found by colour, the line between them is traced, the lower lip is drawn down a little (the skin below gives way, so the chin and outline stay put) and the gap gets a dark mouth with a hint of upper teeth. Faces drawn open already are left as they are.
- Tests: `npm test` passed. Tried on Mom's heads beside her real talking sheet, and cut from a test drop into a scratch folder.

### The boys' talking heads, Tristan's new lowered heads, Dad's lowered heads (2026-12-15)

- Tristan's and Henry's talking twins (level and lowered) and Dad's lowered heads with their talking twin are cut (`tools/creatures.json`). Tristan's lowered heads were redrawn with his eyes fully open, on a new grid and about 2.6% bigger: re-measured (`headDown` in `figureDef.ts`).
- Tests: `npm test` passed. Every twin was looked over against its head; Tristan's lowered head was checked on his body against the level one.

### G-Mom and Mom are figures (2026-12-15)

- G-Mom's and Mom's heads (two sheets of eight each), their talking and lowered twins and both stance sheets are cut and measured (`tools/creatures.json`, `gmom_everyday` and `mom_everyday` in `figureDef.ts`). Their gowns hide their legs, so their bodies stand on the point under the neck.
- G-Mom's stances came out facing left (Ryan): a sheet entry may now say `"mirror": true` and is flipped before it is cut (`tools/creatures.mjs`).
- Mom's long hair: `hair.below` is now a line along the underside of the jaw (ear to chin) instead of a level line, so her neck comes out from under her jaw and her hair falls behind it.
- Talking twins: the mouth patch also fades where the twin itself is see-through, which left dark crescents under some of G-Mom's chins (`tools/lib/talk.mjs`). G-Mom's lowered talking heads on a glowing background are masked by her lowered heads, as Ryan asked.
- Tests: `npm test` passed. Checked on stage in the dev build: G-Mom on the Skybridge and Mom in the conservatory, turning to each speaker and using their lowered heads to look at the boys and Pipwick.

### Head sets in two sheets (2026-12-15)

- Mom's, G-Mom's and Kayla's 16 heads now come as two sheets of 8 (`<who>_heads_1`/`_2`, 2048x1360, 4x2) so each face gets more pixels, and the same for their talking and lowered twins. A sheet entry in `tools/creatures.json` may say `"into": "<set>"` to cut its pieces into that set's folder, and a twin named `<set>_talk_<n>` is matched to `<set>_<n>` (`tools/creatures.mjs`).
- Tests: `npm test` passed; a two-part set was cut from a test sheet (both halves of a twin landed in the set's talk folder).

### Dad is a figure (2026-12-15)

- Dad's heads, talking heads and both stance sheets (relaxed, presenting, proud; shrug, waving, crossed) are cut and measured (`tools/creatures.json`, `dad_everyday` in `figureDef.ts`). His head is drawn at about a sixth of his height, a grown-up's proportions.
- Tests: `npm test` passed. Checked on stage in the dev build (clocktower, with the boys and Pipwick): he stands as a figure, turns to each speaker, and changes body with his face.

### Pipwick is a figure (2026-12-15)

- Pipwick's heads and his first three bodies (relaxed, proud, excited) are cut and measured (`tools/creatures.json`, `pipwick_everyday` in `figureDef.ts`). His head sits low on his shoulders, as in his stills. His other three bodies (nervous, presenting, offended) come with his second stance sheet; until then those faces stand relaxed.
- His talking heads came on a plain background (the image maker wouldn't draw them see-through), so the twin step now compares only the pixels inside the closed-mouth head's outline and always keeps that outline (`tools/lib/talk.mjs`). The closed-mouth heads are the mask.
- His second stance sheet (nervous, presenting, offended) is cut and measured too; it drew him about 6% taller, so those bodies are scaled to match.
- Long hair: a figure can set `hair` (`FigureDef` in `figure.ts`). Its heads are then drawn whole behind the body and again in front only above a line under the chin, so long hair falls behind the neck and shoulders; `hair.tilt` damps the head's tilt. For Mom and Kayla, whose head sheets will be portrait (Ryan's pick).
- Tests: `npm test` passed. Checked on stage in the dev build: Pipwick stands as a figure beside the boys, turns to them, changes body with his face, and his mouth opens and shuts while his line types out.

### Talking figures, and figures for everyone (2026-12-15)

- Mouths move while a line is spoken. The voice clip's loudness is worked out as it starts (`loudness` in `sound.ts`), and the speaker's mouth opens on its loud parts and shuts in pauses and at the end (`src/ui/talk.ts`). A line with no clip yet chatters while its words type out.
- A figure draws each head's talking twin while its mouth is open. A twin sheet is `drops/creatures/<sheet>_talk.png`, the same heads with open mouths. `npm run creatures` lines each twin head up on its head (a shift and slight scale) and keeps only the mouth, feathered in (`tools/lib/talk.mjs`), so nothing else moves.
- Ryan chose figures for every character, not just the boys. The figure code now takes a kit per character: its heads, its six bodies, which body each face stands in, and gesture faces such as "presenting" as a head on a pose (`Kit`, `familyKit`, `showFace` in `figure.ts`; `kits` in `figureDef.ts`). Each character joins `figureDefs` once their sheets are cut and measured.
- Tests: `npm test` passed. The twin step was checked on Tristan's real head sheet with a made-up twin (shifted, scaled 1%, mouths painted on): only the mouths changed.

### Bedimurk's motive: a hidden second half (2026-12-15)

Ryan found the mystery too easy: the light hurting Bedimurk's eyes is plain by the second region. That stays the easy half, and a quieter trail now leads to the real reason: he's lonely, awake all night while the whole realm sleeps. Each clue looks like something else when it turns up. Lines agreed with Ryan one spot at a time.
- Library: a chewed book, "Games for Two", fell with the goggles; Kayla says it's been missing for months; Tristan guesses he's practicing to beat them.
- Valley: Uncle Ryan hears him talking in the treetops at night, but nobody's ever there; Tristan guesses a hidden helper.
- Clocktower: a chalk checkers board set up for two by his nest; Dad never saw anybody else; Henry pockets a pebble.
- Crossroads: "Two of you. Of course there's two of you."
- Finale: the two night-watchman lines are replaced by Henry's reveal with the pebble ("You just wanted somebody to be awake with you"), then Bedimurk offers to watch the lanterns and Pipwick offers Tuesday checkers.
- 26 new voiced lines with their deliveries in `engine/tools/voice-tags.json`; the 2 replaced lines' entries removed.
- Tests: `npm test` passed.

### Ryan's script edits (2026-12-15)

- Ryan rewrote lines in the editable spoken script: 134 lines with new words and 52 with new delivery tags. The words are in the ink, the deliveries in `engine/tools/voice-tags.json`. A line with new words gets a new clip name, so the voice maker shows it as not made yet. Small spelling fixes on the way: "its own", "each other's", "thunderstorm".
- Tests: `npm test` passed.

### The opening in bed (2026-12-15)

- Ryan's shot plan for the first scene: a wide picture of both boys in bed (`pictures/bed_wide`), then medium close shots that cut to whoever is talking (`bed_tristan`, `bed_henry`, and `_happy` versions once they get excited), a wide of them laughing (`bed_wide_laughing`), and the thunder's white flash takes the pictures down so the boys are up on their feet as sprites. Placeholder `.svg` pictures until the painted ones arrive.
- Tests: `npm test` passed.

### Playtest fixes, phase 1 (2026-12-15)

From Ryan's Iron Valley playtest.
- Voice tags that a voice could read aloud (Tristan said "bossy big brother") are now sound words only: 148 lines retagged in `engine/tools/voice-tags.json` (`[whispers, bossy big-brother]` became `[whispers, stern]`; storytelling, pointing, small voice, know-it-all and the like are gone). `voice-test` now refuses any tag that names a person, a role or an action. The voice maker shows the changed lines as "Line changed".
- The top-right buttons (Auto, Skip, Hide, Log, Menu) are reachable on the controller: up from the text reaches them, left and right walk them, down goes back. Each shows its pad button (Xbox names when an Xbox pad is in use).
- The on-screen touch buttons in minigames are off unless "Touch buttons" is on in Settings. Previews keep them.
- The Climb's story stretches 2 to 6 now have critters (rats, bats, cobras, slimes, gust imps), with goals that name them.
- The opening tunnel is drawn in code: `# tunnel: 3` (rune rings rushing past, held until the next line, then a white burst). It replaces the missing `clips/story/tunnel` video.
- Minigame music: a game's `music` can be a list, played one track per level (`trackFor` in `host.svelte.ts`), so long runs don't loop one track. Every game has 2 to 5 tracks; new tracks in `audio-drops/music`.
- Tests: `npm test` passed; the tunnel checked in Chromium with Playwright (rings, burst, realm behind it).

### Play on an Xbox: a private website (2026-12-15)

The game is going to Ryan's nephews as a website played in Edge on their Xbox, with the Xbox controller.
- `npm run site` builds the hosted version into `engine/release-site/` (a web build with `VITE_SITE=1`, a `robots.txt`, the Cloudflare checks of 20,000 files and 25 MiB a file, and the privacy check). `-- --deploy` uploads it to Cloudflare Pages with Wrangler, under a project name made up once at random.
- A password page in front of every file (`tools/site/_middleware.js`, a Pages Function). The password is the `SITE_PASSWORD` secret; the right one leaves a cookie for about a year. Without the secret the site is open to anyone with the address. Every file is sent with `noindex`; pictures and sound are kept by the browser for a day and refreshed quietly after.
- In the hosted build only (`src/shell/site.ts`): Back (B on an Xbox) no longer leaves the game; a spare history entry takes it, and leaving asks first. Fullscreen at the first press the browser allows. The browser is asked to keep the saves. Edge is asked for the controller as a gamepad, not a pointer, and the pointer is hidden while the pad is in use.
- Controller keys: where Edge sends the controller as keys (`GamepadA`, `GamepadDPadUp`...), the story and the minigames read them as the same buttons, only while the Gamepad API sees no controller (`padKeyAction` in `gamepad.ts`, `PAD_KEYS` in `input.ts`).
- `npm run site -- --itch` builds the same thing for itch.io instead (relative addresses, no password function) into `release-site/itch.zip`, after checking itch's 1,000-file and 500 MB limits. Checked inside a page on another address, the way itch embeds it: the fake pad moves the story on, fullscreen takes on the first press, Back stays on the game.
- Checked: the site run locally with Wrangler: wrong password refused, right one lets every file through, files refused without it. In Chromium at 1920x1080 with an Xbox user agent: password page, title, the story moved on with a fake Xbox pad, Start opens the menu and B closes it, Back twice stays on the game, fullscreen on the first press, controller-as-keys moves the focus.
- Tests: `npm test` passed.

### Dad's voice lines retagged (2026-12-15)

- Ryan found Dad too soft and nurturing. His lines now read matter-of-fact and a little dry (`[matter-of-fact]`, `[dry, amused]`, `[deadpan]`, `[flat, unconvincing]`), with plain, understated sincerity for the proud and loving moments in place of `[warm, tender]`. 66 of his 69 lines changed in `engine/tools/voice-tags.json`; the words and file names are the same.
- Tests: `npm test` passed (voice-test checks every tagged line minus its tags is the script's line).

### Voice clips end softly (2026-12-15)

- Ryan found ElevenLabs clips often stop a few milliseconds early, mid-sound. `npm run drops` now ends every voice clip with a 15 ms fade and 0.15 s of quiet (`tail` in `SOUND_KINDS`), so a short ending can't click and lines don't crowd each other. The real fix is in the voice maker on his PC (a short pause sent after each line, an ending check with fresh takes); this only softens what slips through.
- Tests: `npm test` passed; the filter checked with ffmpeg on a cut-off clip (ends 151 ms of quiet, last 20 ms at -76 dB).

### Voice lines get Eleven v4 audio tags (2026-12-14)

- Every voiced line now has its own delivery for Eleven v4, in square-bracket audio tags (`[whispers, sleepy]`, `[sighs, exasperated]`, a second tag where the delivery turns mid-line), in place of the generic face moods. They live in `engine/tools/voice-tags.json` by clip name; `voice-sheet` puts them in a new `tagged` column. Tags never change a file name.
- `voice-test` checks every tagged line, minus its tags, is exactly the script's line, and warns about untagged or stale entries.
- Tests: `npm test` passed.

### Voiced lines, story effects, camera moves and each place's life (2026-12-14)

- **Voices.** Every line can now be spoken, Tristan's and Henry's included (Ryan asked for the boys too; the sheet is 1,167 lines). A clip is `assets/audio/voice/<who>_<8 letters>` (from `drops/voice/`), named by the SHA-1 of the line as shown (`src/engine/voices.mjs`). It plays as the words come up and stops on the next line, a step back, a load or the menu (and starts again on leaving the menu). Music and ambience dip under it (`DUCKED_LEVEL`). Auto mode waits for the voice to end, then 0.7 s. The next three lines' clips load ahead. A line with no clip is silent. Settings has a new Voices level (`voiceVolume`, a setting, not part of a save). `npm run drops` levels voices to -16 LUFS, mono.
- Hold the Light's family helpers shout their line from the same folder (`shoutOf` in `holdLight.ts`; `Sfx` plays `voice/<name>` at the Voices level).
- `npm run voice-sheet -- --out <folder>` writes the voice sheet (`tools/voice-sheet.mjs`, 1,167 lines; the 833 on Ryan's earlier sheet keep their file names). `tools/voice-test.mjs` (part of `npm test`) plays every branch and checks each voiced line is on it, the SHA-1 against Node's, and that Hold the Light's helper names match `cast.json`.
- **Effects.** New tags `# shake:`, `# flash:`, `# burst:`, `# sparkles:` and `# smoke:`, drawn on one half-size canvas over the characters (`src/ui/effects.ts`). A burst or smoke can come from a character on stage. The Ren'Py version's 15 `// EFFECT:` cues are now tags (the thunder, the orb, Pipwick's arrival, the lantern, the library's comings and goings, the three beacon celebrations), and the finale gets a few more (Bedimurk's roar, the light reaching him, Logan's spark, the glasses).
- **Camera.** The picture and the characters now sit in one camera (`src/ui/camera.ts`) that drifts a few percent over 30 s (`cameraDrift` in `config.ts`). `# push:` moves the camera from wherever it is, holds 8 s, then drifts on. Pushes added at arrivals and big moments (lantern light, travel, Bedimurk at the Crossroads and on the Skybridge, the ride home, the epilogue).
- **Each place's life.** Dust, fireflies, glints, motes, drifting pages or embers, per room (`roomLife` in `config.ts`). It runs at 30 fps, stops behind the menu and minigames, and is off when less motion is asked for, as are shakes and drift.
- Checked in a real Chromium 101 build: Act 1 to the realm and the first scene of each region. Voices play on the narrator's and Pipwick's lines and stop on the boys'. Flash, orb burst, smoke, the lantern burst on Pipwick and the lantern-light push all show. No console errors.
- Tests: `npm test` passed (story-test, voice-test, check, svelte-check).

### Hold the Light: impact splashes follow the hit (2026-12-14)

- Ryan: a light dart's splash always sprayed to the left, wherever the critter was hit from. The effects player can now turn an effect (`angle` in `platformer/fx.ts`). A dart's splash turns to the dart's flight, a bouncing star's to its line onto the critter, and the lantern ring's to the line out from Henry (`holdLight.ts`). The sheet is drawn for a hit travelling right.
- Power lab republished.
- Tests: `npm test` passed.

### Continue thumbnail keeps still sprites; dissolve waits longer (2026-12-14)

Found on the Flip 2.
- The autosave written on Continue still missed Pipwick. His picture was loaded with `decode()`, which did not resolve for a sprite just put back on the stage in the device's WebView. The thumbnail now draws the picture already on the stage when it is loaded, and otherwise loads it with `onload`. It draws only each character's newest sprite. It logs `[thumbnail] who…; missing …` to the console for checks on the device (`thumbnail.ts`).
- The face dissolve still began about a third of the way in on the device. The first paint of the new face trails the fade's clock by 60 to 80 ms. The new face now waits 200 ms at almost no opacity, then fades. The old face stays 440 ms (`spriteChangeFade`).
- Checked in a real Chromium 101 build: save, reload, Continue. The log reads "tristan, pipwick, henry" and nothing is missing.
- Tests: `npm test` passed.

### Face dissolve starts cleanly; thumbnails wait for the stage (2026-12-14)

Found on the Flip 2.
- A face dissolve sometimes showed the new face already half faded in on its first frame: its first paint through the tint filter cost a frame or two. The new face now waits 60 ms at an almost invisible opacity (0.002, so it is painted), then fades over 240 ms. The old face stays until the new one covers it (`spriteChangeFade` in `stage.ts`, `fadeIn` in `view.svelte.ts`).
- The autosave made on Continue could miss a character whose picture was still decoding. A thumbnail now waits for any change of sprites still pending, then two frames, before it draws. Each picture gets up to 4 s to load (`settled()` in `stage.ts`, `withThumbnail` in `game.ts`).
- Checked in a real Chromium 101 build: save, reload, Continue. The new autosave's thumbnail shows Tristan, Henry and Pipwick.
- Tests: `npm test` passed.

### Still sprites: big faces settle, changes never pop (2026-12-14)

Found on the Flip 2.
- Pipwick and the other still sprites held a big face until their next line, about 14 s. Now, after 2.4 s, excited, laughing and cheering ease to happy, surprised to neutral, and scared to worried. A face the character lacks falls back to the default. The change dissolves (`STILL_EASE` in `stage.ts`), and the eased face holds until the script gives a new one.
- A change of face sometimes popped in one frame, then faded the rest of the way. The new picture was still decoding when its fade began. A change now waits up to 350 ms for its picture to decode, so it fades in whole (`DECODE_WAIT_MS`). A change of room still goes with the room.
- Checked in a browser: on "No time to waste!" Pipwick's excited face dissolves to happy at 2.4 s. The return to his proud face fades.
- Tests: `npm test` passed.

### Sprites turn and change face smoothly (2026-12-14)

Found on the Flip 2: turning to face a speaker and a still sprite's change of face both snapped in one frame.
- Turning: the mirror now eases from one side to the other over 240 ms, through edge-on, about the middle of the feet, so a character turns in place (`App.svelte`: `glide`, `facing`). Reduced motion keeps the snap.
- A still sprite's change of face (Pipwick, the adults) dissolves: the new face fades in over the old in 240 ms (`config.spriteChange` "dissolve", was "cut").
- Story: Pipwick's "Yes, yes! No time to waste!" is excited instead of frustrated, which read as angry (`act1.ink`).
- Checked in a browser: Tristan turning to Pipwick passes through scaleX -0.3, 0.2, 0.4, 0.8 to 1 with his box in place, and Pipwick's proud face fades to nervous.
- Tests: `npm test` passed.

### Story figures: reactions settle, faces blend (2026-12-14)

Ryan on the Flip 2: the boys held their reaction poses far too long, and face changes were abrupt.
- A reaction stance is now a beat, not a state: after 1.4 to 2.8 s (startled shortest, arms crossed longest) the body settles back to relaxed with a slow crossfade, keeping the face (`HOLD` in `rig/figure.ts`).
- Big faces ease to a calmer one after about 2 s: laughing, cheering and excited become happy, surprised becomes neutral, scared becomes worried. Their bounce or shake stops with them (`EASE`).
- Face changes crossfade over 240 ms instead of 110, stance changes over 260 ms instead of 180. Both are eased in and out (`FADE`, `smooth`).
- Checked with a scripted rig: cheering settles to relaxed at 1.7 s and to a happy face at 2.0 s; a new feeling still plays its stance.
- Tests: `npm test` passed.

### B leaves a minigame's cards (2026-12-14)

Found on the Flip 2: a game opened from the Minigames page had no way back from its turn card.
- B on any card (turn, stars, try again, done) now steps back: from the Minigames page it returns to the list; in the story it opens the pause menu, whose last line skips the game (`back()` in `host.svelte.ts`). Start still opens the pause menu everywhere, with "Back to the list" on the Minigames page.
- The turn card shows a "B Back" button on the Minigames page, for touch too.
- Checked in a browser: Book Catch from the Minigames page, B on the turn card returns to the list.
- Tests: `npm test` passed.

### Readable "Save over this?" and minigame name ribbons (2026-12-14)

Found on the Flip 2.
- "Save over this?": the card turned pale gold under white text when it was focused or pointed at. It now stays vellum with dark ink, ringed in the seal's red, with the question in red (`Slots.svelte`).
- Minigame turn cards and score plates put white text on the raw player colour (pale on Henry's blue). They now use the deepened ribbon colour and vellum text of the dialogue ribbons (`ink()` in `Minigame.svelte`).
- Scanned every menu screen (title, line, choices, menu, save, load, settings, history) in a real Chromium 101 build for text below 4.5:1 contrast. Nothing else needed fixing: only the bold speaker names in the log are just under it (4.3).
- Tests: `npm test` passed.

### Save cards show the scene (2026-12-14)

- Save and Load cards were blank: the thumbnail only ever read a video frame, and story scenes are still pictures. Now a scene without video draws its picture with the characters standing in it, tinted to the room's light, on a 16:9 card (`src/ui/thumbnail.ts`). Figures are copied from their canvas (`data-who` in `App.svelte`). The picture is drawn before the save is written; Continue can still use the autosave at once.
- Checked in a real Chromium 101 build: autosave and two slots show the bedroom with Tristan, Henry and Pipwick.
- Tests: `npm test` passed.

### Flip 2 fixes: facing after Continue, long save captions (2026-12-14)

Found on the device.
- After Continue or Load, the line shown again beside the choice now sets who is speaking, so everyone faces them straight away instead of from the next line (`restore` in the director).
- Save/Load cards: in Chrome 101 a long caption ran out of its card into the next. The caption is held to the card's width and cut with "…" (`Slots.svelte`).
- Checked in a real Chromium 101 build (the WebView's version): the save cards, and a game saved, reloaded and continued, which faces the same as when it was saved.
- Tests: `npm test` passed.

### Everyone turns to face whoever is speaking (2026-12-14)

From Ryan: Tristan stood with his back to Pipwick while Pipwick talked.
- `sprites.mjs`: `facings()`. On each line, everyone on stage turns to the speaker, and the speaker turns to the nearest other character. On narration, or when the speaker is off stage, each keeps the way they faced. `# look` still wins. The director re-draws the stage when a new speaker on stage starts, even on lines with no staging. This covers the boys' figures and every static sprite. The way each character faces is kept by the director, not in saves (no save change).
- README: the `# look` row updated.
- Tests: `npm test` passed (sprite-test has the new facing cases); checked the Skybridge platform scene in the browser.

### Android: no white haze over the game (2026-12-14)

On the Flip 2 the whole game looked washed out (black showed as grey 77; #2a1a0e as 106,95,87: a uniform ~30% white wash, UI included).
- `MainActivity`: `web.setDefaultFocusHighlightEnabled(false)`. Android draws its default focus highlight over a view focused by the d-pad, and the game's WebView always holds the pad's focus. The shell is rebuilt by the android-shell workflow.
- Tests: `npm test` passed (no web changes).

### Runs right on the Flip 2's WebView (Chrome 101) (2026-12-14)

On Ryan's Flip 2 the story sprites came out huge and stuck to the left, and names sat halfway onto the dialogue box. Its Android System WebView is Chrome 101 and can't be updated, and the game used newer CSS.
- `vite.config.ts`: `build.target` and `cssTarget` are `chrome101`, so CSS nesting (Chrome 112) is flattened and JS lowered.
- Sprites were placed in container units (cqw/cqh, Chrome 105). The sprite layer now measures itself and sets `--cqw`/`--cqh` in px; `stage.ts`, the shadow blur and the exit slide use `calc(n * var(--cqh))`.
- The `translate:` property (Chrome 104) is now `transform` (minigame card, touch Start button, choice and menu seals, toast).
- Speaker name colours no longer use `color-mix()` (Chrome 111): `src/ui/ink.ts` works out the same ink in code.
- Checked: no color-mix, translate:, cq units or nesting left in the built CSS; no newer-than-101 JS APIs found in the bundle.
- Tests: `npm test` passed; stage checked in the browser.

### Finale: Logan runs beside G-Mom (2026-12-14)

Ryan agreed: now that Logan stands on stage, the finale narration has G-Mom hurrying over "with Logan bouncing along right beside her" instead of on her hip.
- Tests: `npm test` passed.

### Logan on stage (2026-12-14)

Ryan sent Logan's two pose sheets (neutral, happy, laughing; cheering, nervous, waving).
- `tools/sheets.json`: `logan_everyday_1` and `_2` (1 x 3, bottom-aligned, like G-Mom's); faint alpha haze around the figures cleared before cutting. `logan_everyday_happy` now comes from the sheet (he holds his truck up), so his Hold the Light slide-in uses it too.
- `region5_skybridge.ink`: staging only, no lines changed. Logan enters when he runs onto the platform, is there with G-Mom in both retry scenes and when the shards are won, toddles in at the glasses moment, and stays for the finale goodbyes; every one of his lines has a face. The living room epilogue still has nobody on stage, like the rest of the family there.
- Tests: `npm test` passed (story-test 74 positions, 2 endings); checked the stage in the browser.

### Hold the Light: Logan slides in too (2026-12-14)

Ryan approved Logan's reference sheet.
- `drops/sprites/logan_everyday_happy.png`: the three-quarter view cut from the sheet (the whole sheet is kept outside the repo). His helper slide-in now shows him waist up like the others (a little more of him, as a toddler), with his big truck rolling up beside him.
- Tests: `npm test` passed.

### Hold the Light: the family's help never hurts him (2026-12-14)

From Ryan: the player shouldn't take damage from the helpers' attacks.
- From the pickup until 3 s after the attack lands, and for as long as Uncle Ryan's stones, Dad's wind or Logan's trucks are still out, no critter or zapper spark can cost him a heart. A critter tumbling from a truck or the wind never hurts him either.
- Checked with each helper called 6 times into a ring of 60 critters: no hearts lost (about 3.5 s safe each time).
- Tests: `npm test` passed.

### Hold the Light: Logan's big truck (2026-12-14)

From Ryan: use his red-and-blue cargo truck picture for Logan's truck.
- `drops/minigames/hold_light/pixel_truck.png` (84 x 46): Ryan's picture taken off its white background and brought back to its pixel grid (one colour per cell). The trucks drive through at 1:1 like the other pixel art, puff smoke from the stack, and hit along their whole length; the cut-in shows it 5x; the pickup picture is a 32 px copy. The little code-drawn dump truck stays as the stand-in if the picture is missing.
- Tests: `npm test` passed.

### Hold the Light: new helper pictures for G-Mom, Aunt Kayla and Uncle Ryan (2026-12-14)

From Ryan: G-Mom's pickup should be music notes, Kayla's a book, and Ryan's a leafy tree rather than a pine.
- G-Mom: two beamed notes and a treble clef, cut from a frame of the notes effect. Kayla: the leather book from the item icons. Ryan: a leafy oak drawn pixel by pixel in the icons' style (`oakTree`). Both drawn pictures get a solid 1 px outline (`outlined`).
- Tests: `npm test` passed.

### Hold the Light: power lab page (2026-12-14)

From Ryan: a page to look at all the attacks and upgrades without playing.
- `htl-lab.html` (`npm run build:htl-lab`, out to `dist-htl-lab/`; pictures copied by hand like the other preview pages) runs the real game on a sandbox wave with no clock and no level-up cards. Its panel turns every light power and boost up and down, makes any light power gold, calls each family helper, sends critters of any kind, pages through every card (a card taken goes into the build), and switches Tristan/Henry, wave, speed and safe hearts. Move with keys, a pad, or by holding on the picture.
- `holdLight.ts` exports `holdLightLab`, the tables the page lays out; nothing in the game changed.
- Tests: `npm test` passed.

### Hold the Light: frozen critters turn icy blue (2026-12-14)

From Ryan: Mom's ice should change the critters' colour so they look frozen, with no ice blocks.
- A frozen critter (Mom's blizzard or the Frost Ring) is drawn in an icy blue ramp of its own frame, still and flickering back to its colours just before it thaws; the ice blocks are gone. Each frame's blue copy is made once and kept.
- Tests: `npm test` passed.

### Hold the Light: bigger family helpers, waist up (2026-12-14)

From Ryan, after the first clip: the helpers' effects were rudimentary and underwhelming, and their pictures should be waist up so their faces show.
- The slide-in shows each family member from the head to the waist (cut from the story picture at load, fading out at the bottom), rising out of the bottom of the screen.
- Every help lands with a flash in the helper's colour and a screen shake, and has its own show: Mom's blizzard (a cold wash, frost creeping in from the edges, swirling flakes and snow crystals, ice shards bursting from every critter as it freezes, the ice shattering when it thaws); Uncle Ryan's stones (falling at a slant with dust trails and growing shadows, thumping down with rings of dust, flying pebbles and shakes, and a big boulder on the thickest crowd); Dad's wall of warm air (a broad shimmering band with heat lines, streaks, leaves and sparks, critters tumbling head over heels); Aunt Kayla's yarn (glowing purple and gold strands lashing out to every critter before they're tied); G-Mom's song (golden rings rolling out, notes bursting all over the screen, hearts floating up, a warm glow); Logan's trucks (three times the size, bouncing, dust clouds, honking, critters bowled over in bursts of stars).
- Tests: `npm test` passed; the bot played all four waves with helpers and won.

### Hold the Light: the family comes to help (2026-12-14)

Ryan's idea: pickups that call the family for a big attack across the whole screen.
- About every 38 s (first at 22 s, never in a wave's last 12 s) a glowing picture lies on the snow near him for 18 s; an arrow at the screen's edge points to it when it's off screen. Running over it slides that family member in from the left with a line in a speech bubble, while the world nearly stops, then their help lands on every critter he can see.
- Mom (a snowflake): a blizzard sweeps the screen and every critter freezes in ice for 4.5 s (Ryan chose ice over chimes). "Here you go, Sheehan boys!" Uncle Ryan (a pine from the snowy tiles): stones come down on every critter. "Heads up, fellas!" Dad (a wrench): a warm blast of air sweeps the screen and blows them away. Aunt Kayla (a ball of yarn): yarn ties every critter up for 5.5 s. G-Mom (a carrot): her song fills every heart and pops the critters. Logan (his toy dump truck, drawn in pixels since he has no picture): three trucks zoom across, bowling critters over.
- Ryan gave Mom's and Uncle Ryan's lines and approved the drafts for Dad, Kayla, G-Mom and Logan.
- Tests: `npm test` passed; a bot played all four waves picking up every helper it could (2 to 3 a wave) and won.

### Hold the Light: builds, gold powers, and lights you can see (2026-12-14)

From Ryan's first play: the darts and circling sparks were hard to see, Henry's lantern ring was too small, and he wants the build choices of a survivors game.
- 19 powers instead of 8. Light powers fight by themselves: Circling Sparks, Light Darts, Chain Zap, Crystal Song (G-Mom's notes spinning out), Frost Ring (freezes critters in ice), Warm Embers (flames behind him), Bouncing Star, Fireworks (at the thickest crowd). Boosts help every light: Brighter (hits harder), Wider (reaches farther), Quicker, Swift Feet, Mote Magnet, Warm Heart, Beacon Burst, Lucky Clover (more motes and hearts), Guard Shield (blocks a bump, grows back), Sleepy Sand (critters slower), More Light (one more of everything). He carries 4 light powers and 5 boosts, so each run is its own build; things he has come up twice as often.
- Gold powers: a full light power plus its partner boost (each light power's card says which) offers a gold card: Sun Ring, Star Shower, Sky Lightning, G-Mom's Song, Deep Freeze, Blazing Trail, Shooting Stars, Grand Finale.
- Every light is drawn over the darkness with its own glow, and every hit shows a burst. Bigger darts with tails; the sparks are round orbs with tails (the gold motes kept their cross shape). His build shows top left, with a pip per level.
- Henry's lantern ring reaches 64 (was 46) and pushes critters back harder; Tristan's sweep is drawn bolder.
- Pictures: the 32 px item icon set as `drops/minigames/fx/pixel_icons.png`, and eight more effect strips from the Gigapack (`pixel_fx_{zap,magic,hitblue,sparkleg,sparkler,charge,shield,notes}.png`).
- Tests: `npm test` (all games, story, sprites, sheets, check, svelte-check) passed. A bot played all four waves twice, picking cards at random, and won both runs; an Endless run with a maxed build kept the frame time low.

### Playtest build: all four branches together, Hold the Light, and an Android app (2026-12-14)

From Ryan: build the whole game for playtesting on the Flip 2.
- One branch brings together the Climb/Skybridge work (PR 14, newest), story figures (PR 15), sound and music (PR 16) and the story rewrite (PR 17). PR 16's `# sound:` tags were re-applied by converting the rewrite's `// SOUND:` notes, and its music and ambience cues were placed again by hand on the rewritten lines. Climb, Skybridge, Light Bounce, Gear Fit and Cuckoo Chaos have their music and recorded sounds; Crystal Song plays in quiet (`music: "none"`, new) so the crystals' tune is heard on its own.
- New minigame, Hold the Light (`# game: hold_light bedimurk_reached`), in place of the Bedimurk showdown picture: a wave-survival game on a snowy plateau under Bedimurk's storm. The boy's light shines by itself (Tristan's Cutter swings at the nearest critter, Henry's lantern sends out a ring) and B is a Beacon flash. Popped critters leave motes; each time the bar fills he picks one of three powers, each shown with its picture, name and a line of what it does (Brighter Light, Quicker Light, Circling Sparks, Light Darts, Swift Feet, Mote Magnet, Warm Heart, Beacon Burst; Carrot Cake when all are full). The brothers take a wave each and the powers carry over. The story plays 4 waves (90 to 120 s); the Minigames page adds Endless, with a best time. Critters are the Climb's and the Skybridge's pixel sheets; the scenery is Ryan's snowy tiles_deco. Recorded sounds `htl_*` (from the old survival sfx).
- Skybridge Crossing: the beacon gate is now two snow-capped stone columns from Ryan's tileset with three sockets between them, and the beacon shards are the pack's pixel gem turned gold (was a drawn arch and crystal).
- Fixes from a gamepad-only playthrough, start to credits: a minigame no longer takes the A press that moved the story on as its own (Gear Fit skipped its turn card); bell sounds skip overtones above hearing (Cuckoo Chaos's high notes warned). The epilogue's morning bedroom (`rooms/bedroom_day`) has a stand-in picture, so it no longer shows a card. In the dev build, `window.__view` and `window.__actions` sit beside `window.__director` for browser tests.
- Android: `engine/android/` is a small WebView app shell (gamepad buttons and sticks passed to the page as a standard gamepad, Back = Escape, the page told when the app is hidden so the game pauses), built by the `android-shell` GitHub workflow. `npm run apk` puts the web build in it, lines it up and signs it (`engine/release-apk/SparksOfTheBeacon.apk`). The signing key is kept outside git.
- Tests: `npm test` passed. Hold the Light was played through all four waves in a headless browser by a bot, and the whole story was played start to credits with an emulated gamepad only (every minigame, a save and load, lid-close pauses).

### Story rewrite, round 6: the Skybridge, the finale and the epilogue (2026-12-14)

From the story review and Ryan's notes on G-Mom (Jo-Ann) and Logan.
- G-Mom is singing her song (the crystals' tune) when the boys arrive, calls them "Sheehan boys" (was "Thompson boys"), minds her manners ("walking feet", "what do we say?", worries Pipwick lives on crackers), and promises carrot cake (was chocolate chip cookies). Tristan's bike race is replaced with Ryan's approved line ("We both know you've been up against bigger and badder things before, and you fought for months without giving up."), with nothing added after it. Henry's made-up haunted house is replaced with "you're always the first one through the door".
- Logan is now 2 and a half: running everywhere with his toy truck, calling the Skybridge a "Big road!". He's in cast.json (no sprite; he's only described). In the finale the four lanterns' light can't hold a shape until Logan offers Bedimurk his truck and laughs; that spark turns the light into Bedimurk's glasses.
- Finale: Pipwick keeps his promise and stands beside the boys. Tristan lays out his four clues and works out that the light hurts Bedimurk's eyes, and suggests glasses like his own. Henry kneels beside Bedimurk first. Bedimurk becomes the realm's night watchman. "Snuff out" is now "put out"; the "fight your way through" framing is gone.
- Epilogue: the boys wake in their own beds the next morning (they used to wake on Grandma's couch after falling asleep at home), G-Mom's window crystal sparkling. G-Mom's secret now ties together: she learned the song of light in the Conservatory, the guardians never remember but Luminari do, and that's why she gave them the crystal. Downstairs, Aunt Kayla is crocheting a red pouch "with an idea stuck in her head", Dad insists on fixing a drip himself (then asks Tristan for the flashlight), Mom acts out her book, and Logan's truck headlights glow for a second: the next Luminari. Dad's tacos and the arm-wrestling (not true) are gone, as are the made-up quinoa and groan-joke lines.
- G-Mom's real name is Jo-Ann (Pipwick's "Guardian Jo-Ann"; was Gloria).
- Tests: `npm test` passed.

### Story rewrite, round 5: the Crossroads (2026-12-14)

From the story review: meet Bedimurk once before the finale, and give Pipwick's "darkness on my trail" a payoff.
- The boys now stand at the Crossroads with Pipwick (it showed Pipwick alone), and the first visit explains it: every road starts here, and the three dark lanterns can be done in any order.
- After the second lantern, Bedimurk blocks the road, squinting at Henry's lantern: "Did anybody ever stop and ask if everyone likes it this bright?" Tristan asks if it hurts his eyes; for a second he doesn't look angry, then he runs. Pipwick hides behind Henry.
- After the third lantern, Pipwick admits looking after the lanterns was his job and he hid in a broom cupboard the night Bedimurk came. Henry and Tristan reassure him, and he pinky-promises to stand beside them next time, not behind.
- With all four lit, Tristan holds his four clues and says he thinks he knows why Bedimurk is doing all this. Natural spoken dialogue throughout.
- Tests: `npm test` passed.

### Clocktower: Dad admires the machinery, not the spookiness (2026-12-14)

From Ryan: Dad isn't a metal-head and doesn't care for the creepy side of the tower; he loves its design, handmade workmanship and how the whole machine runs.
- Out: the "old albums" line, "That is SO metal", and the "Rock on" salute goodbye.
- In: Dad marvels that every gear was cut by hand and the whole tower runs off one big weight ("I've never seen one like this. It's beautiful."), and says the cobwebs could go. Told about the spiders, he wants to know how their legs work. His goodbye: "They really don't make 'em like this anymore," and Henry teases that he'll miss the clock more than them.
- Conservatory: Mom's spider warning now says Dad would try to take one apart to see how it works.
- Tests: story-test and the story check passed.

### Story rewrite, round 4: the Celestial Clocktower (2026-12-14)

From the story review and Ryan's notes on Dad (Jeff).
- Dad is now the real Jeff: calm, kind and loving, a fix-it guy who spent two days trying to do it all himself ("I had it handled. ...Mostly handled."), and a fan of dark, creepy things who loves the tower ("like living inside the cover of one of my old albums"). Giant metal spiders are "SO metal". The engineering-obsessed lines ("coolest project I've ever worked on", "gears are gears", engines and buildings) are gone. He thought Bedimurk's snoring was a bad blower motor in the walls.
- His parting advice: almost anything that breaks can be fixed with patience and dirty hands, and asking for help means you're smart. The goodbye is a "Rock on" salute.
- Bedimurk is caught napping in a nest of blankets behind the gears, yells "Too bright! It's the middle of the DAY!" and flees. Clue 4: acorn caps tied with string that he made to cover his eyes.
- Order-aware lines: Dad hears about Kayla, Uncle Ryan, Mom and the spiders depending on what's done. Mom's spider warning is now tracked (`mom_warned_about_spiders`), so Dad's reply only plays if she really said it. In the conservatory, Henry now says Dad didn't let anybody help "Not at first!".
- Henry loves the creepy tower like Dad; Tristan finds it a bit creepy. Cuckoo Chaos lead-in: Henry's lantern does the flashing. Natural spoken dialogue throughout.
- Tests: `npm test` passed.

### Story rewrite, round 3: the Crystal Conservatory (2026-12-13)

From the story review and Ryan's notes on Mom (Lauren).
- Mom is now the real Lauren: she has read every book of Luminari legends in the realm, sways as she hums, leads the Crystal Song "like a performance" and dances when the crystals sing. She calls the boys "Sheehan boys" (was "my Sheehans").
- The crystals' half-remembered tune is G-Mom's song, which she sang to Mom as a girl. Pipwick plainly knows why and won't say: the first hint of G-Mom's secret. The boys ask Mom to sing it as they leave.
- Bedimurk is glimpsed slipping out of a side door as the boys arrive, flinching from Henry's lantern; Pipwick "stands guard, strategically" behind the boys. Mom explains the brighter the crystals glowed, the angrier he got. After Light Bounce, Tristan finds a crystal chip scratched with TOO BRIGHT (clue 3) and adds it to his pouch.
- Order-aware lines: Mom hears about Dad if the clocktower is done ("Did he let anybody help him?" "Nope!"); the spider warning about Dad now plays only if the valley is done and the clocktower isn't, and Dad would want to go *see* the spiders (he loves creepy things), not fight them. The clocktower's echo of it matches.
- Aunt Kayla is no longer called "a light memory version". Dialogue written as natural speech, kids' lines childlike.
- Tests: `npm test` passed.

### Story rewrite: naturalization pass (2026-12-13)

From Ryan: the kids' lines read choppy and abrupt. Every speaker in Act 1, the library and the valley now talks like real spoken dialogue: contractions, lines that answer the one before ("Wait, so...", "Yeah, but..."), joined clauses instead of strings of short fragments.
- Henry's hippogriff argument flows as one back-and-forth; Tristan's dream question now sets up Pipwick's "Gremlin." again.
- Aunt Kayla's and Uncle Ryan's explanations are warmer and plainer ("books here aren't like the books back home", "a fun fact for you"); Pipwick keeps his formal fussiness.
- After the clocktower, Henry says Dad *fixed* the giant clock (it was still "fixing").
- Tests: `npm test` passed.

### Story rewrite: kids' voices and French (2026-12-13)

From Ryan: the boys sounded like witty sitcom characters, and Aunt Kayla should speak French only.
- Tristan (9) and Henry (6) now talk like kids in Act 1, the library and the valley: short sentences, excitement, wonder, no grown-up irony ("That's not a strategy, that's a personality", "RIP machete", "Oh boy" and the like are gone). Henry is the simplest and most excited; Tristan knows things from books.
- Henry gets a new line when the armor appears, and loses "If that's even really going to happen". Kayla now answers Henry's worry about getting home with "You will, Henry. I promise.", and the quiz becomes a test.
- Aunt Kayla's Spanish is gone: "Bonjour, mes chéris!", "Très bien! Magnifique!", and Henry says "Au revoir!".
- Tests: `npm test` passed.

### Story rewrite, round 2: the Ironwood Valley (2026-12-13)

- Uncle Ryan is a gentle giant: calm and warm, too tall for the trees' knotholes, with a nature fact about raccoons' eyes and a coach's pep talk before the climb. He jokes with Pipwick ("little buddy"), and Pipwick flares up about his title.
- He hears Kayla's message, and reacts to Mom or Dad when their regions are already done.
- Bedimurk is glimpsed in the canopy, flinching from Henry's lantern; a scrap of his robe falls from the last vine after Vine Blaster and goes into Tristan's clue pouch. "Cape" is now "robe".
- Pipwick hands Tristan the Sparkfire Cutter ("you light the way, he cuts it clear"), lists some of the Climb's creatures, and the Cutter now "needs two to keep it charged", matching the turn-taking in Vine Blaster. "Sparks" is now "Luminari".
- The goodbye is a race to the lantern ("...is a roasted hippogriff!") instead of "Ready?" "Ready.", and Uncle Ryan's last words are for Aunt Kayla, not "Make the family proud".
- Tests: `npm test` passed.

### Story rewrite, round 1: Act 1 and the library (2026-12-13)

From the story review with Ryan and his notes on the real family.
- Act 1: the bedtime snoring contest is now the boys' real argument over whether five hippogriffs could beat one dragon (Tristan says dragon). G-Mom's glass crystal hangs in their window and flashes when Pipwick arrives, to set up her secret in the epilogue. Pipwick names Bedimurk as the darkness on his trail. The guardians are now the real family's light while they sleep; they know the boys at once and forget it all on waking. The repeated "is this a dream?" question is gone from the second menu.
- Library: Aunt Kayla speaks a little French and Spanish (she teaches both) and is the realm's version of the real Kayla, not "a memory". Bedimurk is glimpsed on a top shelf, flinching from the light, and leaves cracked smoky goggles behind. Kayla crochets Tristan a pouch for clues and gives Henry his own small lantern on a crocheted strap. The Book Catch lead-in now describes catching runes, not a word puzzle. Pipwick now says the next stop is the Crossroads (it said the Ironwood Valley, though the hub comes next). "Yes, Henry. If." is now "When, Henry. When."
- Tests: `npm test` passed (story, sprite, sheet, creature tests, the story check and svelte-check).
### Skybridge Crossing: Ryan's critters replace the shadow creatures (2026-12-14)

Ryan sent pixel sheets for Skybridge's enemies and pops. New `games/skyFoes.ts` cuts them and runs four critters, all shooed with B or popped by landing on their backs (a bounce, never a lost heart), each going off in a burst of its own colour and coming home after a while:
- flapper (`s`, was the shadow wisp): a green flier on a figure-eight loop;
- mite (`w`, was the shadow crawler): a red crawler pacing its ledge that rears up and snaps when he's right in front of it;
- bush biter (`b`, new): a bush with eyes peeping out that jumps up, chomps toward him and hides again when he comes close (harmless while it's just a bush);
- zapper (`z`, new): a floating eye that turns to him and fires a slow spark along its row; sparks stop at rock.
Placed: a mite in stretch 1, two bush biters in stretch 2, a zapper in stretch 3, a biter and two zappers in stretch 4 (renamed "The Last Span"). Goals and the hint mention them. `fx.ts` effects can now share a sheet and use a row (`file`, `y`): seven colour pops from `pixel_fx_pop.png`. The code-drawn wisp and crawler are gone.
- Tests: `npm test` (all of it, skybridge-test: every shard and gate still reachable); headroom lint; in-game checks that each kind acts (snap, chomp, spark hits him) and that a bounce pops every critter without hurting him.

### Skybridge Crossing: tile slices and placement checked against the sheet (2026-12-14)

Ryan asked for the Skybridge tiles to be re-examined. Every piece was compared with the sheet, zoomed in with the walking line marked. The snow on the rock tops and floating ledges piled 4 px above the line, so feet sank into it: rock tops, ledges and the band under them are now drawn 4 px lower (`SNOW`), putting the snow's surface on the walking line. Planks moved 2 px lower for the same reason (`PLANK_RISE`, shared with the light planks), with their braces and brackets; the rounded end caps sat 2 px under the plank's snow and now line up; bare cracked planks sit on the line. Rock in the map's bottom row no longer grows icicles: it carries on down out of sight.
- Tests: `npm test` (all of it); a test map of steps, pillars, bridges and floating rock with the walking line drawn over it; in-game shots of the boy on rock and on a bridge.

### Platformers: smaller alerts, lantern flash behind Henry, clearer imp wind (2026-12-14)

Ryan: the "!" alerts were too big, Henry's lantern flash should sit behind him, and the gust imps' wind was only tiny pixels. The alert now plays at half size (FxPlayer `scale`) and a little lower; effects can go on a layer behind the hero (`back`), used by the flash, its ring and the warm glow (`drawToolFx` now runs before `drawHero`); the imps blow long white streaks that race from the mouth to the far wall (a few short wisps while they puff up), drawn by `Foes` instead of single dots.
- Tests: `npm test` (all of it); screenshots of a blowing imp, a half-size alert and the flash.

### Skybridge Crossing: rebuilt on Ryan's snowy pixel tileset (2026-12-14)

Ryan sent a full tileset (tiles, five parallax mountain layers, scenery, swaying grass, candle stands) to make Skybridge a proper platformer. New `platformer/skyTerrain.ts` draws snow-capped rock (lit faces, dark heart, icicles under floating rock, rock one row thick as a floating ledge), snowy bridges braced into the rock or hung from a bracket, old bare planks for the cracked ones, and scatters pines, dead trees, mounds and rubble on the rock tops (never by the shards, posts, gate or start); `drawBackdrop` lays out the mountain layers with their own horizontal and vertical parallax. Skybridge now draws its world in art px at 4x like the Climb: light planks are gold-lit snowy planks, G-Mom's lantern posts are candle stands (dim until reached), grass sways on the rock tops, and snow falls. The painted sky, clouds and planks are no longer used. All four stretches are rebuilt with shaped crags, floating islands, a pillar to climb, a chimney under cracked planks, a lift up a cliff and a hanging column to kick up past; `#` is now snowy rock. Art in drops/minigames/skybridge (`tiles_*` and `pixel_*`, lossless).
- Tests: `npm test` (all of it; skybridge-test: every shard and gate reachable in all four); a headroom check (four clear rows over everything you stand on); screenshots of every stretch.

### Platformers: pixel effects from Ryan's effects pack (2026-12-13)

Ryan: swap in the effects from the ideas page, without overusing pixel animations in the painted games. So far only in the pixel platformers. New `platformer/fx.ts` (FxPlayer, `loadFx`) plays one-shot strips at the pack's 15 fps in art px; the runner, the Climb and Skybridge use it, and every effect falls back to the old dots if its sheet is missing. Shooed critters vanish in smoke (with the Cutter's impact first when it was the blade) and come home in a puff; stomps flare a ground burst; Henry's lantern is a light burst and ring (the soft glow stays); the Climb's light shard is the pack's blue gem with a blue sparkle when taken (Skybridge's beacon shards keep their look and sparkle too); after a fall he arrives in a blue warp; a red "!" pops over a cobra rearing, a lurker twitching and an imp puffing up; moss rings and lantern posts give a heart burst. Sheets in drops/minigames/fx (`pixel_fx_*`, lossless). New CREDITS.md with the pack's credit line.
- Tests: `npm test` (all of it); in-game screenshots of each effect in the Climb and a Skybridge shoo and respawn, no errors.

### The Climb: spiked slime's jump frames sit on its feet (2026-12-13)

Ryan: some sheet slicing looked off. The slime sheet draws the hop's height into its jump frames, and the game also moves the slime, so in the air it floated up to 14 px above its own body. Its jump frames are now each dropped onto the common floor line (`ground` in `SHEETS`). Every other critter and hero frame was checked cell by cell; those are clean.
- Tests: `npm test` (all of it).

### The Climb: bats can be jumped on (2026-12-13)

Ryan: bats should be jumpable, not hurt you when you land on them. A jump onto a bat's back now bounces the boy up and shoos the bat, like the rats and slimes; stomps for every kind test the feet against the top of the critter's sprite box. Goal text and hint updated.
- Tests: `npm test` (all of it; climb-foes-test checks a landing on a bat bounces and doesn't hurt).

### Platformers: roomier Climb, sword reach, hitboxes, smooth turns (2026-12-13)

Ryan: Henry's flare should only give off light; some gaps are possible but more annoying than challenging; Tristan's swing is already animated, so drop the extra swipe, and let the blade hit what it visibly touches; check critter hitboxes; the frames jitter when switching run direction.
- Henry's lantern flare no longer changes his frames: he keeps doing what he was doing, and the light bursts (the unused `shine` rows are gone from `platformer/hero.ts`).
- Tristan's drawn crescent is gone; the sheet's slash frames carry the arc. The Cutter now hits for the whole swing (not one frame), anything whose body overlaps the blade's reach as drawn (just behind him to 60 px in front, head height to his feet). Henry's flare also tests bodies, not centre points. Both games: `Runner.toolHits(box)`, `toolOn`; Skybridge's wisps and crawlers use the same boxes that hurt.
- `games/climbFoes.ts`: `Foes.box(f)` gives each critter's body measured from its sprite (rat 16x10, bat 16x14, cobra 15x14, slime 19x14, imp 44x30 off its wall, lurker grub 12x13); the same box hurts the boy (a pixel in from each edge) and takes the blade. Spiders take the blade over their legs too (20x14).
- Turning round: the sheet draws the running rows about 7 px forward of standing, and the figure was flipped about a fixed point, so it jumped across on every turn. Now each animation flips about the middle of the body (`heroMid`, torso and hips), and while left or right is held he keeps running through the turn instead of flashing a standing frame.
- Tidiness rules (`tools/lib/climb-lint.mjs`): gaps between rock at least 4 tiles (was 3), 4 clear tiles over every place to stand (was 3; a full jump is about 3.5). The generator follows them, with wall-kick shafts 4-5 wide (was 3-4), and stretches 7-50 were made again. The six story stretches were widened by taking out the rock that pinched (a cell at a time, kept only if the top, shard and every moss ring stayed reachable); in Twisting Roots the planks under the thorn slab moved down a row, in The Canopy a crumble stone moved up a row.
- Tests: `npm test` (all of it; climb-foes-test also checks the blade must touch a critter's box), random play on 5 stretches with every critter kind (no errors), a swing at 10-70 px from a rat in the game (hits to 62), a frame-by-frame run reversal (run frames all the way through).

### The Climb: Ryan's critter sprites (2026-12-13)

Ryan picked from his enemy sheets: the rat replaces the beetle, the bat, the cobra for the spitter, the spiked slime for the hopper (still bounces you: it's squishy), and a red floating imp (sent in chat) as the gust. The lurker keeps its code-drawn grub.
- `games/climbFoes.ts`: `SHEETS` says where each kind's frames are; `loadFoeSprites` cuts them and anchors each animation on the feet, middle or back of the head from all its frames together (no jitter). Rat runs, bat flaps, cobra idles then rears and spits, slime idles, crouches, rises, falls and lands, the imp hovers off its wall, puffs up for the warning and blows with its mouth wide. A kind with no sheet still uses its stand-in.
- Cobras sit on ledges now (they were wall pods): they turn to the boy as they rear, spit a glob along their row, and hurt to touch. The lint rule, the generator and the 44 generated stretches were changed to match (40 cobras moved onto the nearest ledge, 2 with no room left out). Hitboxes now fit the sprites (rat 16x10, slime a little wider). Goal texts and the hint name the new critters.
- Art (not in git): `drops/minigames/climb/pixel_foe_{rat,bat,cobra,slime,gust}.png`, pixel-exact like the other `pixel_` sheets. The slime sheet is the idle row with the jump rows under it.
- Tests: `npm test` (all of it; climb-foes-test now checks the cobra turns to the boy and spits along its row), screenshots of each critter in the game.

### The Climb: tidy maps, 50 stretches, six new critters (2026-12-13)

Ryan: some spots were too narrow and some hazards hung from nothing; then make about 50 levels ramping up, with placeholder enemies of different kinds that work together.
- `tools/lib/climb-lint.mjs` (run by climb-test): every gap between rock is at least 3 tiles across, every place to stand has 3 clear tiles above, hanging thorns, falling scrap, lurkers and spider threads hang from rock, thorns and walking critters stand on something, wall critters grow on a wall. The six story stretches were fixed by hand to pass (a rock slab over the floating thorns, scrap moved up under the rock, cramped blocks moved or trimmed) and reshaped again within the rules.
- `games/climbFoes.ts`: copper beetles walk their ledge (stomp one to bounce higher than a jump), soot bats flit across and back, seed spitters swell and spit seeds across the shaft, gloom hoppers crouch and leap at you (stompable), lurkers drop from the rock when you pass under and reel back up, gust blooms puff a warning and then blow you sideways (no harm). B shoos any of them for a few seconds; none is ever hurt. Pictures are code-drawn stand-ins (`foeFrames`), meant to be swapped for Ryan's sprites. Scrap dropped from high above now trickles grit into view first.
- `tools/climb-gen.mjs` makes `games/climbMoreLevels.ts`: levels 7-50 (arcade only; the story still plays the six), 41 to 96 rows tall, built from beats (zigzag ledges, wall-kick shafts, thorn runs, crumbling steps, plank ladders), shaped, with a shard shelf and moss rings. A new critter kind arrives every 4 stretches, then pairs meant to work together (spitters crossfiring, a gust blowing toward thorns or into a bat's path, a lurker over a hopper's ledge, scrap over beetles, two bats at two heights, seeds across a spider's thread, hoppers on crumbling rock). Each stretch is proven reachable and tidy before it's kept.
- `tools/climb-foes-test.mjs` (in `npm test`) checks each critter's behaviour on small maps; climb-test now runs its 50 searches on worker threads (about 30 s).
- Arcade numbering: Climb is now levels 6-55, so everything after it moves up by 44.
- Tests: `npm test` (all of it), random play with teleports next to every critter kind on 5 stretches (no errors), preview page check at phone size.

### The Climb: shaped rock and richer tile work (2026-12-13)

Ryan: get more creative with the Climb's tiles, not just rectangles.
- `platformer/terrain.ts`: rock near the air is broken lit stone, dark only deep inside; tops have rounded corners and turn grassy where a stretch is mossy (`look.moss`, more moss higher up the tree); undersides are the ragged ceiling edge with rounded ends; rock one tile thick is the floating ledge with its rounded ends; roots and loose chunks hang underneath. Planks are beams with proper ends, held up by wooden posts on T-brackets when rock is close below, otherwise by chains from above. The back wall gets faint scaffold frames.
- `games/climbLevels.ts`: all 6 stretches reshaped: jagged side walls, one-tile shelves out of the walls, overhanging lips, tapered and chipped blocks with hanging teeth, ledge stubs out of tall pillars. Every change was kept only if the stretch's top, shard and moss rings could all still be reached with the real moves (shaper kept outside the repo); nothing near a spider thread, scrap drop, ring, shard, start or the way out was touched.
- Tests: `npm test` (all of it; climb-test proves all 6), whole-map renders of every stretch, in-game screenshots.

### Platformers: no capes, double jump, softer gravity, wall slide turned, clearer hits (2026-12-13)

Ryan's notes after playing.
- `platformer/hero.ts`: the boys' capes are taken off (`capeMask`). Both sheets are the same drawing pixel for pixel, and Henry's cape is the only thing in its two golds, so his colours find the cape for both boys; the cape's outline goes too, and a new outline is drawn where it met the body. The two red-flash hurt frames (cape and all) are left out. `loadHeroes` cuts both boys once for every platformer.
- `platformer/physics.ts`: a double jump (one in the air, given back on the ground, a wall or a ledge); gravity 980 -> 880 with the jump trimmed 330 -> 315 so its height stays, for more time in the air.
- `platformer/runner.ts`: the wall slide faces away from the wall (back to it). The Cutter's reach covers an arc from over his head to his feet (spiders hang above), with a visible crescent; the lantern reaches a little further. A struck spider sparks and shoots up its thread. A puff of light under the feet on the double jump.
- Tests: `npm test` (climb-test and skybridge-test still pass without even using the double jump), in-browser: spider hit from below, single vs double jump height (54 vs 92 art px), wall slide frame, capes checked on every used frame of both boys.

### Skybridge Crossing (2026-12-13)

The Skybridge's minigame, built on the Climb's platformer core, replaces the stand-in picture.
- `games/skybridge.ts` (`# game: skybridge shards_collected`): run left to right across bridge fragments over the clouds, find the three beacon shards, then light the beacon gate. Cracked planks fall, light planks fade in and out on a beat (blinking first), planks slide or rise along their tracks, wind gusts push sideways (streaks warn first; feet on a plank hold better than a body in the air), shadow wisps drift in loops and shadow crawlers pad along planks (B shoos both; a jump on a crawler's head pops it). Falling into the clouds costs a heart and puts you back on the last safe plank; G-Mom's lantern posts give a heart back. Sky, clouds and planks are Ryan's painted skybridge art (`drops/minigames/skybridge`); shadows, shards, gate and posts are drawn in code.
- `games/skybridgeLevels.ts`: 4 stretches (First Fragments, Light Bridges, Windy Gaps, The Shadow Span), all played in the story. `tools/skybridge-test.mjs` (in `npm test`) proves every shard and the gate reachable; the search itself moved to `tools/lib/platform-search.mjs`, shared with `climb-test.mjs`.
- `platformer/physics.ts`: open sky below a map, moving planks that carry the hero, light and cracked plank cells, a sideways push for wind. `platformer/runner.ts`: what both platformers share (pad, physics steps, hero animation, hurt and respawn, the B tool, dots); `games/climb.ts` now builds on it.
- Story: the skybridge quest line now starts the game; Pipwick's retry tip matches it.
- Tests: `npm test` (all of it, including the new skybridge-test), in-browser checks of each stretch (every shard and the gate by teleport, gate refuses until all three), riding both kinds of moving plank, story line starts the game, preview page check at phone size.

### The Climb: stretches 4-6 (2026-12-13)

- `games/climbLevels.ts`: Falling Scrap, Twisting Roots and The Canopy added (longer routes, more droppers and crumbling rock, wall-kick shafts under hanging spikes). The story now plays all 6 stretches; arcade Climb is levels 6-11 again.
- Tests: `npm test` (all of it; climb-test proves the top and shard of all 6 reachable), in-browser smoke runs of stretches 4-6, preview page check at phone size.

### The Climb rebuilt as a side-view platformer (2026-12-13)

Ryan: the hand-over-hand climb felt like a "ladder climbing simulator"; make it a vertical platformer (navigation first, hazards, enemies) with his pixel tile sheets at their own size and the boys' old-build side-view sheets.
- `src/minigames/platformer/`: `physics.ts` (pure rules in 16 px art pixels: run, jump held higher, coyote time and jump buffer, wall slide and wall kick, ledge grab and pull-up, one-way planks with down + A to drop, crystal spikes, crumbling rock), `hero.ts` (cuts the used rows of `pixel_<who>.png`, swaps colours exactly: Tristan black and red, Henry blue shirt with his gold scarf), `terrain.ts` (draws a map from `tiles_main`/`tiles_back`: lit rock lip, side edges, inner stone, planks, spikes, back wall). Everything is drawn 4x with no smoothing (480 x 270 art pixels).
- `games/climb.ts` is new: one screen wide, scrolling up. Iron spiders bob on threads (B: Tristan's Cutter slash or Henry's lantern flare shoos them), scrap falls after a dust warning, crumbling rock falls a moment after it's stood on, moss rings give back a heart, spikes send you back to the last safe spot. Stars by hearts lost; one shard per stretch.
- `games/climbLevels.ts`: 3 stretches so far (Into the Trunk, Thorn Shafts, Spider Hollow), all played in the story. `tools/climb-test.mjs` (in `npm test`) searches each map with the real moves to prove the top and the shard can be reached.
- `drops.mjs`: `pixel_*.png` sheets stay lossless like `tiles_*.png`. Removed `climbTiles.ts` and `rig/climbFrames.ts` (the old climb's pieces).
- Story: the line after the game now says "Leaping from ledge to ledge".
- Tests: `npm test` (all of it, including svelte-check and the new climb-test), in-browser checks of running, wall slide and kick, ledge grab and pull-up frames, the slash, reaching the top, preview page check at phone size.

### Cuckoo Chaos replaces Pendulum Timing (2026-12-13)

Ryan found Pendulum Timing not fun, so the clocktower's second game is new.
- `games/cuckooChaos.ts` (`# game: cuckoo_chaos clock_cleared`): cuckoo-clock doors laid out like the pad. A B X Y sit in a diamond on the right; from hour 4 the d-pad's four open on the left. Flash a squirrel with its door's button before he pushes his acorn into the gears; leave the clock's cuckoo bird alone. Later hours open two doors at once and add peekers that duck and pop up at another door. 8 hours (story plays 5); one squirrel carries a light shard. Touch pad: stick + faces.
- Art is drawn in code for now; `minigames/cuckoo_chaos/{squirrel,squirrel_shard,squirrel_startled,cuckoo,acorn}` replace it when present.
- `games/pendulum.ts` removed from the game and the registry. Story: Dad's lines, the game knot, retry and victory text now tell of Bedimurk's acorn squirrels; `pendulum_swinging` is now `clock_cleared`.
- Tests: `npm test` (all of it, including svelte-check), a bot playing hours 1, 2, 4, 5 and 8 to a win, one flashing cuckoos (loses hearts) and one too slow (loses), preview page check at phone size.

### Climb: key poses with motion, old hold spacing (2026-12-13)

Ryan: every frame played back looked uneven, so use a few positions and let motion carry the move.
- Rows are back to 180 px apart. The painted boy is drawn at a fixed scale (0.6) and rests with both hands on one hold, as before.
- A climb shows 3 key poses from the cycle sheet (the reaching hand passing, opening at the next hold, closing on it) over 0.36 s. A leap across shows 2 from the jump sheet over 0.4 s with a small arc. The body glides on an eased path between resting poses, and the keys crossfade over it (0.05 s).
- ClimbPlayer is now a key-pose player (`move`, `rest`, `pose`).
- Tests: `npm test` (all of it, including svelte-check), a recorded run of climbs and leaps both ways, preview page check at phone size.

### Climb: continuous painted climbing for Tristan (2026-12-13)

Ryan said the 9 separate poses looked like "random frames" and wanted mocap continuity, with planted feet staying put until they lift.
- Two new sheets from his mocap references: `tristan_cycle` (5×2, one hand-over-hand move, 10 fps) and `tristan_jump` (3×3, a leap to the left). Both are in `tools/creatures.json` and are mirrored in code for the other hand or direction.
- `rig/climbFrames.ts` is now ClimbPlayer. Every frame lists hands and feet and which are planted. Planted ones lock to their spot on the wall, and each frame is placed from those locks (hands weigh more than feet), so the body moves as in the reference. Reaching hands land on their hold, and frames in the air follow an arc. Plays at 0.055 s a frame.
- Climbing is now hand over hand: one row per press, with hands on consecutive holds. Rows are 125 px apart for the painted boy (180 for the cutout rig, which Henry keeps until his sheets exist). After a side leap both hands share one hold.
- Falls, leaps up and climbing down still use the single hang pose from the first sheet; the ledge uses the mantle pose.
- Tests: `npm test` (all of it, including svelte-check), a page script that checks planted hands land on their holds (within about 10 px), filmstrips of each sequence in world space, and a preview page check at phone size.

### Climb: Tristan as painted key frames (2026-12-13)

Ryan wanted to try frame-by-frame climbing instead of the cutout rig. Nine poses were picked from his mocap reference videos, and he made Tristan's sheet from them.
- New sheet `drops/creatures/tristan_climb.png` (3×3) in `tools/creatures.json`: rest, reach right/left, pull up, high step, shuffle right/left, dead hang, mantle.
- `rig/climbFrames.ts`: the game still works out the hands (the procedural effectors). FrameClimber picks the pose for the moment, pins its hands' midpoint there, swings it with the pendulum, crossfades poses over 0.09 s, and the belt follows a critically damped spring so a swap never jerks the body.
- A boy without a climb sheet (Henry, for now) still climbs as the cutout rig.
- Tests: `npm test` (all of it, including svelte-check), Playwright screenshots and a recorded climb/shuffle run, preview page check at phone size.

### Gear Fit: show the sizes without words, new drive gear (2026-12-13)

Ryan said it wasn't obvious how the gear sizes fit together, didn't want a text readout (it's for kids), and found the hand crank ugly.
- Every peg where the gear in hand would mesh with the turning train shows a faint ghost of it, turning in step. Swapping sizes moves the spots.
- The cursor's ghost turns when it would mesh; gears it would clash with (and acorns) flash red.
- Tray sizes that fit somewhere right now glow.
- The hand crank is gone: the drive is a copper-red tinted gear with a glowing ember hub.
- Tests: `npm test` (all of it, including svelte-check), Playwright screenshots of wall 5 with each size held, preview page check at phone size.

### Clocktower minigames: Gear Fit and Pendulum Timing (2026-12-12)

Ryan picked Pendulum Timing for the second clocktower slot; Gear Fit is the design doc's main clocktower puzzle.
- **Gear Fit** (`# game: gear_fit gears_aligned`) replaces the falling-gears stand-in. A row-clearing falling-piece game would copy a famous game too closely.
  - Hang brass gears on Dad's 7×4 peg wall so the drive wheel's turn reaches the clock hands.
  - Medium gears mesh side by side. A small gear meshes with a medium gear above or below it, or with a large one beside it. Two large gears mesh corner to corner. Pairs that are too big clash (they can't be hung); pairs that are too small spin past each other.
  - Acorns block pegs, and an acorn-stuck gear jams any train that touches it.
  - Later walls have two clocks, and some have a short tray.
  - The rules are in `gearFitBoard.ts` (no drawing, so node runs them). The 32 walls are in `gearFitLevels.ts`. The story plays the first 8.
  - Each wall stores its par (fewest gears) and one answer. Stars are for gears used against par.
  - In easy mode, B points at the next gear of the answer, or at a hung gear that's in the way.
  - The shard sits on a peg off the best answer, where one extra gear would still turn.
  - Gears were going to have to turn the clock the right way, but on this wall every gear's direction is fixed by its column and size, so that rule was dropped.
  - `tools/gear-fit-test.mjs` (in `npm test`) replays every answer. With `--full` it proves par is the fewest.
- **Pendulum Timing** (`# game: pendulum pendulum_swinging`) replaces the steam pipes.
  - Press A as the pendulum swings through the mark. A ring closing onto the disc shows the beat.
  - Two count-in beats come first. A push off the beat or a missed beat costs a heart, and the swing sags.
  - There are 8 swings: steady, quicker, a sliding weight (tempo changes), two pendulums (A left, B right), then harder mixes. The story plays the first 5.
  - The active brother sends a pulse of light from his Cutter or lantern on each push.
  - Easy mode has 5 hearts, slower swings and a wider window.
- Story: Dad's lines in `region4_clocktower.ink` are rewritten for the peg wall, the acorns and the pendulum. `steam_flowing` is now `pendulum_swinging`.
- Ryan's art is in: `sheets/gears`, `sheets/clock_parts`, `sheets/lantern_time`, `minigames/gear_fit/pegboard` and `minigames/clocktower/interior`.
- Tests:
  - `npm test` passed.
  - `node tools/gear-fit-test.mjs --full` passed.
  - A bot hung the stored answers on walls 1, 6 and 32 and won each at par.
  - A timing bot won all 8 swings with no misses.
  - Both games start from the story at the right lines.

### Light Bounce: 44 gardens, Ryan's art (2026-12-12)

Ryan asked for "a ton more levels with ramping complexity".
- There are now 44 gardens. The eight hand-made ones come first, and the story plays only those (`storyLevels` in `MinigameDef`; the host stops there in story mode). The Minigames page has all 44, and it now scrolls to keep the picked level in view.
- The 36 new gardens come in six steps of six:
  1. Decoy prisms.
  2. Ice and rose glass.
  3. Two suns with both colours.
  4. Bigger boards with more ice.
  5. Five flowers.
  6. 11×7 boards with par 9 to 10.
- How they were made:
  - A generator (kept outside the repo) lays the beam's path first: lamp, prisms, flower, the flower bending the beam on to the next. Then it adds ice, glass, decoys and planters, and scrambles the prisms.
  - Only gardens the solver liked were kept: in par range, every ice block and glass pane in use, and nothing solved at the start.
  - From each pool I picked the highest par, preferring gardens where a bloomed flower must be turned.
- Each garden stores its par and one best solution (`solution`, cells in order). The game never searches on the handheld:
  - The hint follows the stored solution from wherever the player has got to.
  - The shard is placed from it.
  - The "stuck" check is gone. It can't happen: a bloom or a melt only ever opens new ways.
- `tools/light-bounce-test.mjs` replays every stored solution (fast, in `npm test`). With `--full` it also proves no shorter solution exists; that takes about a minute and was run.
- Ryan's art is in: `sheets/flowers` (flower A, the rose, and flower B, the blue star) and `sheets/light_bounce_props` (prism, ice block). Rose flowers use A, bluebells use B, and plain flowers are B warmed to gold. Flowers are drawn a little bigger.
- The turn card names each garden.
- The easy hint waits until the light has fully settled, including blooms that send light on to further flowers, so it never points at a wasted turn.
- Tests:
  - `npm test` passed.
  - `node tools/light-bounce-test.mjs --full` passed.
  - A play-through bot that only follows the easy hint won all 44 gardens at exactly par, with no page errors.

### Light Bounce, the conservatory's garden puzzle (2026-12-12)

Ryan picked Light Bounce for the conservatory's crystal match slot.
- New minigame `light_bounce` (`games/lightBounce.ts`), eight hand-made gardens, the brothers taking turns. A sunbeam crosses the frozen garden floor. Turn the glass prisms to bounce it onto every frozen flower. A flower blooms where the light reaches it, then becomes a prism that can be turned too.
- Later gardens add planters in the way, ice that melts in the light, and rose and blue glass that tint the beam. Rose flowers and bluebells only wake to their own colour; a dashed ring shows which colour a flower wants. The last garden has two suns.
- Controls: the d-pad picks a prism, A turns it a quarter turn, Y starts the garden over. In easy mode, B shows the next prism to turn. If the garden can no longer be solved, the bar says to press Y.
- Stars come from turns against the fewest possible (par). The light shard sits on a stretch of floor the beam only crosses near the end, and is taken when the light runs over it.
- The light grows out from where it changed, flowers bloom and ice melts when the light arrives, and the frozen conservatory behind the board thaws as flowers bloom.
- The rules and a breadth-first solver are in `games/lightBounceBoard.ts`; the gardens are in `games/lightBounceLevels.ts`. `tools/light-bounce-test.mjs` (now first in `npm test`) checks that every garden can be solved, isn't solved at the start, and prints its par.
- Ryan's prism, ice and flower pictures (`minigames/light_bounce/`) are used when present. They aren't brought in yet, so prisms, ice and flowers are drawn in code for now.
- Touch: `touchPad: "stickFaces"` gives the stick plus the face-button diamond. On touch screens the board fits between them.
- Story: `# game: light_bounce crystals_matched` replaces the crystal match stand-in. Mom's and Pipwick's setup lines, the retry lines and the victory line now describe bouncing sunlight onto frozen flowers instead of swapping crystals.
- Tests: `npm test` passed. A bot using the hint won all eight gardens at par with no page errors. The phone viewport check of the published preview had no errors or missing files.

### Crystal Song, the conservatory's memory song (2026-12-12)

- New minigame `crystal_song` (`games/crystalSong.ts`), five verses, the brothers taking turns. It plays in the conservatory where the crystal memory song stand-in picture was (`# game: crystal_song song_remembered`).
- Four crystals float in a diamond, each in the same spot as its button on the pad: Y gold (top), X blue (left), B red (right), A green (bottom). The crystals sing a tune and the player sings it back. Each round the tune grows by one note.
- Verse 3 brings long notes (hold the button until the ring fills); verse 4 brings two-crystal chords (press both together); verse 5 has both and is faster. A strip of gems under the crystals shows the tune's length, which notes are long or chords, and how far it has got. R1 plays the tune again.
- A slip costs a heart and the tune plays again. Stars: no slips 3, one or two 2. The light shard comes out of the gold crystal if the verse's last, longest tune is sung with no slip or replay.
- Each tune sung right melts frost: Ryan's frozen conservatory fades into the thawed one, the frost on the crystals thins and the conservatory lantern lights. The active brother points his Cutter or lantern at each crystal he sings, with a streak of light in its colour.
- Every crystal wears its button letter in a ring of its colour, lit as it sings (Ryan: the controller mapping wasn't obvious). On a PC with no controller, the keyboard key shows under it too.
- Easy mode: five hearts, slower tunes played twice, and a glimmer on the next crystal after a wait.
- `Sfx.sustain` is a held note that rings until let go. Games can ask for the face-button diamond on the touch pad (`touchPad: "faces"`).
- Art: `drops/sheets/crystals.png`, `drops/sheets/lantern_conservatory.png`, `drops/minigames/conservatory/frozen.png` and `thawed.png`, all from Ryan's PC.
- Tests: `npm test` passed. A bot won all five verses (and verse 1 in easy mode, and verse 5 after a slip) with no page errors. A phone viewport check of the published preview tapped the face pad, with no errors or missing files.
### Story figures: Henry (2026-12-14)

- Henry is a figure too, from Ryan's four sheets (`henry_heads`, `henry_heads_down`, `henry_armor_stances_1/_2` in `tools/creatures.json`, measured in `figureDef.ts`). His head is as big on screen as Tristan's while he stands at 0.82 of his height, so he reads as the younger brother. His lantern hangs from his belt in every stance. Only the boys get figures (Ryan): everyone else keeps static sprites.
- His cheering fist is the far arm, which his big head would hide, so a body can name a `front` outline that is cut cleanly and drawn again over the head. For Henry's cheer it traces the raised arm and its pauldron along the pauldron's rim (Ryan: a faded box didn't work).
- The lowered-eyes heads may have their own scale (`headDown`), as Henry's sheet drew them about 1.4% bigger.
- The preview page shows both boys facing and looking at each other; its first button switches to one boy alone.
- Tests: `npm test` passed. In the browser, both boys were checked in all six stances, Henry's looks, and in the game (realm scene: Henry looks up at Tristan while he speaks, no errors).

### Story figures: new level heads, head lower on the neck (2026-12-12)

- Ryan's new level-eyes head sheet for Tristan is in (`tristan_heads`, new pinned boxes). It draws the heads about 7% smaller than the lowered-eyes sheet, so each set has its own scale and neck point; the loader redraws the lowered-eyes heads to match the level ones (`headDown` in `figureDef.ts`, `refit`), so the rig treats both alike.
- Ryan said the head sat too high on the neck: it now sits about 17 px (body pixels) lower, with the jaw further down over the neck.
- Tests: `npm test` passed. In the browser, all six stances and every look (level, Henry, Pipwick, Dad) were checked.

### Story figures: long-necked bodies and neckless heads (2026-12-12)

- Ryan re-rendered Tristan's sheets so the bodies end in a long bare neck and the heads have no neck. The head now simply sits over the neck's flat top and turns about a point behind the jaw, so the two no longer need to match. The neck taper and the faded neck bottom are gone (`feathered`, `taper`).
- Remeasured in `figureDef.ts` and `tools/creatures.json` (new pinned boxes): neck tops, belt buckles and feet for all six stances, the head's pivot and eyes. Heights are evened on the neck top again (the second sheet is about 1.6% taller). The startled stance's neck is now upright, so its lean is dropped.
- Tests: `npm test` passed. In the browser, all six stances were checked side by side (head heights match) and the neck join at every look (level, Henry, Pipwick, Dad): the jaw covers the neck top at every tilt.

### Story figures on the stage, lowered-eyes heads, looking at the listener (2026-12-12)

- The story stage draws a figure in place of the still sprites wherever one is ready: same box, tint and mirroring, on a canvas (`src/ui/figures.ts`, `use:figure` in `App.svelte`). The canvas stays across changes of face, so feelings flow from one to the next. The director now passes each sprite's outfit and face (`SpriteCue`). Faces a figure can't show (sleepy, waving, presenting...) and characters without figure art keep their stills, and cast shadows aren't drawn on figures. Story faces with no head of their own show as the nearest feeling (proud → determined, annoyed/offended/angry → frustrated, sad → worried, thinking/arms-crossed → skeptical, shrug → unsure).
- Looking: a speaker looks at the nearest other character, and everyone else looks at the speaker. Someone clearly shorter brings in the lowered-eyes heads (`<who>_heads_down`, optional, Ryan's sheet for Tristan), which tip only a little more. Anyone level or taller gets the level heads, tipped (capped).
- Every stance is scaled so the neck stands the same height above the feet (`scale` in `figureDef.ts`). Ryan saw Tristan's height change between poses: the second stance sheet drew him about 4% taller, and the wide cheering stance about 1.6% shorter. Checked side by side, the head tops and eye lines now match across all six stances.
- Tristan's head is 27% bigger (head scale 0.85 → 1.08). Ryan said he looked like an adult and picked this from four sizes. His overall height is unchanged, so the body is a little smaller. The head's neck is then too thick for the body's, so the loader narrows it below the jaw to the stub's width (`taper` in `figureDef.ts`), easing in over a few rows.
- Tests: `npm test` passed. In the browser, the game was played from the start to the realm, where Tristan appears as a figure among the placeholder sprites and looks at Pipwick while he speaks. The preview page was checked.

### Story figures: stances instead of a limb rig (2026-12-12)

The limb rig "still doesn't look right" (Ryan). So each outfit now gets six whole headless bodies (stances), and a head per feeling goes on top.

- `FigureRig` (`engine/src/minigames/rig/figure.ts`) is rewritten. `FEELING` maps each feeling to a stance (relaxed, hips, cheer, shrug, startled, crossed) and a head tilt. A change of feeling crossfades the body with a small settle. The head crossfades and springs to the new neck point. The idle adds breathing, weight shift, head drift and blinks, and a talking nod runs while the character speaks. A few feelings get a kick (surprised jolts) or their own motion (laughing shake, cheering bounce).
- Sheets: `tristan_armor_stances_1` (relaxed, hips, cheer) and `_2` (shrug, startled, crossed), 1x3, in `tools/creatures.json`. The limb sheet `tristan_armor_body` is removed. A stance without art falls back to relaxed.
- Tests: `npm test` passed. Stances 1-3 were checked in the browser.

### Story rigs: Tristan proof (2026-12-12)

Ryan wants the story sprites as cutout rigs: one body per outfit, a head per feeling, body language per feeling, an idle, and smooth changes.

- New `FigureRig` (`engine/src/minigames/rig/figure.ts`), a canvas rig in 3/4 view facing right, with the far arm behind the body and the near arm in front, coming out from under its shoulder plate. Each of the 15 feelings has a stance (arms, hand piece, lean, shoulders, head tilt). The joints spring toward the stance, the head crossfades, and the hands crossfade. Some feelings have their own motion (a fist pump, a laughing shake, a tremble, a head scratch) or a kick at the start (surprised jolts back). The idle adds breathing, weight shift, head drift and blinks on heads that have one. A talking nod runs while the character speaks.
- `figureDef.ts`: measurements for `tristan_armor`, and `loadFigure`, which fades the bottom of each head's neck so it sinks into the collar.
- Parts sheets `tristan_heads` (4x4) and `tristan_armor_body` (4x3) are in `tools/creatures.json`. Cuts there lift the near shoulder plate off the torso and trim the armor off the upper arms, because this first sheet draws it twice.
- Preview page `figure-preview.html`, built with `npm run build:figures`.
- Not wired into the story stage yet.
- Tests: `npm test` passed. Every feeling was checked in the browser, with no page errors.
### Smoother loops (2026-12-14)

Ryan could hear the jump back in four loops: Clocktower, Conservatory, Sneaky and Tension.
- New loop points, from a finder that compares 12 s of music around each point (harmony, tone and rhythm) and also matches loudness, which the first finder ignored. Clocktower and Sneaky now jump to the same beat at the same volume. Tension now loops after its opening hit instead of looping the whole file. The Conservatory piece never repeats itself exactly, so it loops between two matching quiet passages and blends for 3 s (`blend` in `sound-tracks.json`).
- `npm run drops` levelled with ffmpeg's loudnorm, which quietly switches to riding the volume up and down on very dynamic music (the Conservatory, Library, Valley, realm and finale tracks). That made a loop's end quieter or louder than its start. It now makes one steady change of volume, with a limiter that holds peaks down by at most 6 dB.
- Straight from some files (Ogg Vorbis among them) the game's copy came out about 10 ms short, which put a loop's end out of step with its start. drops now decodes each sound to a plain copy first; every loop now ends exactly where it should.
- Tests: `npm test` passed. Ran `npm run drops` on all 55 picked files: every loop's end matches the music just before its start to within 0.2 ms, and every track lands within 0.2 LU of its target. Seam clips for the four tracks are on the listening page.

### Game sound and music (2026-12-13)

From Ryan's audio library and his music picks. Approved as one change: the sound tag, loop points, levelling, the Effects slider, minigame music, one shared audio output, and pause and sleep handling.
- New `# sound: name [volume]` tag plays an effect from `audio/sfx/` as the line shows. All 72 `// SOUND:` notes in the story are now tags (`whoosh` is `magic_whoosh`; the skybridge `enemy_hit` is `boss_hit`, because `enemy_hit` was only in the survival pack Ryan left out). The check lists missing effects.
- Music and ambience tags for Ryan's picks: storm night, Pipwick's arrival, the realm reveal, the Crossroads, the library, the valley (with the spider tension), Bedimurk's entrance and fight, the reunion with Henry, and the finale.
- `src/sound-tracks.json` holds loop points found by a loop finder (spectral match plus a sample-level refine), so tracks skip their intros when they repeat. `once` tracks (prologue, realm reveal, finale) play once. Effects can be cut short with `from`/`to`.
- `npm run drops` brings in `drops/sfx/` too, and now levels everything with two-pass loudnorm (music and effects -18 LUFS, ambience -26), trims silence off effects, bakes a 0.75 s crossfade into each loop seam, and encodes Ogg Opus (music 96k, ambience 64k, effects 64k mono). A changed entry in sound-tracks.json brings that track in again.
- One shared AudioContext (`engine/audioOut.ts`) for the story and the minigames, with a soft limiter on effects. It suspends while the game is hidden (the handheld sleeps or the app is switched) and resumes on the next press.
- The story opens the menu when the game goes to the background; music dims under the menu. Minigames pause when hidden.
- Settings has a new Effects level (default 0.8). Minigames use it instead of the Ambience level.
- Minigames play their own music and give the story's music back afterwards: Book Catch, The Climb and Vine Blaster each have a track, and the arcade menu has one (`arcadeMusic` in config). The Climb and Vine Blaster also play sampled jump, pickup, spider, shot and vine sounds, falling back to silence if a file is missing.
- Effects are cached (up to 20 MB) and preloaded per stretch of story; an effect that takes over a second to load is skipped rather than played late. Effects are silent while skipping.
- Tests: `npm test` passed (story-test, sprite, sheet, creature, check, svelte-check: 0 errors). Ran `npm run drops` on all 55 picked files (31 MB out, no notes). A browser run of the opening had no page errors and loaded the title, bedroom, rain, thunder and storm sounds.

### Vine Blaster: smaller boys (2026-12-12)

- From Ryan: the boys stand 290 px (Tristan) and 275 px (Henry) tall, down from 370 and 350. Their boots stay on the bough.
- Tests: `npm test` passed. Wave 2 was checked in the browser as both boys, with no page errors.

### The Climb: pixel tileset interior (2026-12-12)

Ryan sent two pixel tile sheets (16 px grid) for the inside of the trunk.
- New `games/climbTiles.ts` builds the interior from the sheets, cut in art pixels and blown up 3x with no smoothing:
  - The wall is cobble panels framed in iron, with the odd red sigil or cross-brace, between rough rock sides. It has old vines, girders and a chain on it, and repeats every 1152 px.
  - Holds are a small rock shelf, the same shelf flipped, or a plank on a wooden bracket. Cracked holds get one-pixel cracks. A broken hold is a bracket whose plank has snapped off.
  - The rest ring is a scaffold plank on three brackets, and the top is a long rock shelf. The light shard sits on a bracket.
- If the sheets aren't there, the painted interior is used as before.
- Drops: the sheets go in `drops/minigames/climb/` as `tiles_back.png` (the background set) and `tiles_main.png` (the main set). `npm run drops` keeps `tiles_*` sheets pixel-exact: lossless webp, never resized.
- Tests: `npm test` passed. The climb bot won stretch 2 with no page errors. Screenshots were checked of the climb, the rest ring, the cracked, broken and sparking holds, and the top shelf.

### The Climb: smoother torso (2026-12-12)

From Ryan's note that the motion was herky-jerky and the torso jumped around.
- The cause: the pose solve has hard limits (straight legs, lock-off, arm reach) that switch on and off as hands and boots let go and land. Those limits made the hips jump by up to about 50 px in a single frame.
- The hips now follow the solved pose with a critically damped spring, so they never jump or overshoot. The boots hold the hips steadily, including while they are stepping, so the limits no longer switch on and off.
- The lean into each reach is a spring kick instead of an instant tilt.
- Moves are a little slower. A reach takes 0.22 s (0.25 s in easy), up from 0.17 s (0.2 s). Moving across takes 0.28 s, up from 0.2 s. On a move across, the boots follow the hands sooner, so the legs no longer stretch into a split.
- Measured with a frame-by-frame trace (`/tmp/pw/track.cjs`): the biggest per-frame change in hip speed fell from about 90 px to under 10 px.
- Tests: `npm test` passed. The climb bot won stretch 3 as Tristan and stretch 1 as Henry with no page errors.

### The Climb: full-length legs in the crouch (2026-12-12)

From Ryan's note that the legs looked scaled down.
- `rig/boy.ts` is back to drawing every limb at its full length. The shortened "end-on" thighs are gone, so in a crouch the knees bend out to the sides instead.
- The crouch is a little higher: hips 0.6 of a leg above the boots, up from 0.5. This keeps the knees from splaying too wide.
- Tests: `npm test` passed. The climb bot won stretch 2 as Tristan and stretch 4 as Henry with no page errors. Frame captures of both boys were checked.

### The Climb: crouched on the wall (2026-12-12)

From Ryan's note that the climber looked like he was standing upright.
- His boots now rest on the hold right below the one his hands grip, so he hangs in a crouch with his hips low over his boots. This replaces the two-rows-below rule. To leave room for the crouch, rows are 180 px apart (was 150) and the boys are a little smaller (272 / 262 px, was 316 / 305).
- During a climb the boots step up right behind the hands. While they are planted, his hips can rise only until his legs are straight, and then his arms pull. With no hold under his boots he still hangs free on straight arms, and he eases between the two poses.
- `rig/boy.ts`: when a foot comes close to the hip, the knee goes forward toward the wall instead of only out to the side. The thigh, and a little the shin, are drawn shorter, as if seen end-on, so a crouch reads as a crouch from behind. Any limb shorter than its picture is now squeezed along its length. Legs that are nearly straight, as in Vine Blaster, look the same as before.
- Tests: `npm test` passed (svelte-check 0 errors). The leaping climb bot won stretches 1, 3, 4 and 6 as Tristan and stretch 2 as Henry, with no page errors. Frame captures were checked for both boys: crouch, reach, leap and free hang.

### The Climb: procedural climbing (2026-12-12)

From Uproom Games' procedural climbing dev log, which Ryan sent. Their system has hands, feet and root as separate effectors, a pendulum and springs for sway and impacts, braced and free-hanging poses, and jumps. What fits our 2D back-view rig is now in `games/climb.ts`:
- Limb timing: every hand and foot tweens from its last hold to the next, eased at both ends, with a mid-path arc (out from the body, then down onto the hold) and its own delay. A hand is open while it travels and closes on the hold.
- The root has its own tween, so a climb is a pull-up first, then the hand lets go and reaches. A lock-off limit keeps the lower hand at chest height or above, and arms can't over-stretch, so the body follows the hands.
- A pendulum hung from the hands swings the body: it rises a little at the ends of the swing, and the spine follows the swing. A sag spring dips him when a hand catches or a boot plants (with a puff of grit).
- Braced or free: with no hold under the boots (a broken hold two rows down, a fall, or just after a leap), the legs dangle on a second, lagging pendulum. The swing loosens until the boots find the wall again.
- New move: ▲ leaps past a broken hold to the good one above it. He crouches and pulls, flies with his arms overhead and legs trailing, then catches with a drop and a swing. Gold chevrons rising through the gap show when a leap is possible. It is in the controls list and the third stretch's hint.
- Tests: `npm test` passed (story, sprite, sheet and creature tests, plus svelte-check with 0 errors). A climb bot that leaps won all six stretches as Tristan and stretch 1 as Henry, with no page errors. Frame-by-frame captures were checked for the reach, the leap and the free hang.

### Minigames: pickup art from Ryan's sheet (2026-12-12)

- The pickups use Ryan's `minigame_pickups` sheet when it is cut, each trimmed to its item on load, and draw a little bigger (84 px on the climb's holds, 90 px in Vine Blaster's sky).
- Sheet cutter (`tools/lib/sheets.mjs`): every cut picture loses specks, blobs of fewer than 40 pixels, with a note saying how many pixels went. The pickup sheet had 22 (a few dots around Twin Spark and one by the Beacon Ward); Featherleaf's motes of light are bigger and stay.
- Tests: `npm test`, with a new speck test in `sheet-test.mjs`, all passed. Both games checked in the browser with the new art.

### Minigames: power-ups and nerfs (2026-12-12)

- `games/pickups.ts`: eight pickups shared by The Climb and Vine Blaster, with timed effects, badges under the hearts that drain as time runs out, and a call-out of the name when one is taken. Pictures come from the new `minigame_pickups` sheet (`tools/sheets.json`, prompt in the art doc) and are painted stand-ins until it is cut.
- The Climb: a Warding Rune (takes the next hurt, a missed hold included) or Featherleaf (quick hands for 9 s, and cracked holds don't crumble) sits on a hold in every stretch, two from the third. From the second stretch, Sticky Sap (slow hands for 5 s) and Gloom (the light shrinks for 6 s) sit on holds in rows with another way past. ▼ climbs down a hold: a column could lead into a dead end with no way back.
- Vine Blaster: a withered pod sometimes lets go a power-up (a Bramble Heart always does) that sinks slowly; shoot it to take it. Twin Spark (two shots at once), Quickfire (twice the fire rate), Beacon Ward (the next vine or spore that reaches the Beacon does no harm) and Flare Shard (half a Beacon Flare). From the second wave, Gloom Motes float across: shoot one and the aiming ring goes heavy and wanders for 5 s.
- Tests: `npm test`, all passed. Bot runs of Climb stretches 2, 4, 5 and 6 (with path planning, using ▼) and Vine Blaster waves 2 and 5 with no page errors; each pickup taken by hand in the browser.

### Minigames: calmer boy rigs, spiders that come back (2026-12-12)

From Ryan's look at the rigged boys.

- The Climb: the climber hangs with both hands on one hold and both boots on the hold two below. A climb step sends one hand up, the other follows onto the same hold, then the boots step up one after the other. The boys are a little smaller (316 and 305 px tall), which keeps the legs from folding.
- The Climb: a spider that lunged stayed where the lunge left it, often on top of the climber, while the game still thought it was on its hold further up, so touching it did nothing. Spiders now walk back to their hold after a lunge.
- Vine Blaster: the boys stand upright with straight legs and do not lean or turn their heads; only the arms move, held straight toward the aim (Tristan's two arms meet at the Cutter's grip). Arms hang straight at their sides while waiting. The boys are smaller (370 and 350 px).
- Tests: `npm test`, all passed. Bot runs of Climb stretch 3 and Vine Blaster waves 2 and 5 with no page errors; a scripted spider-above test bites and the spider returns home.

### Minigames: polish pass from Ryan's first play (2026-12-12)

- Book Catch: one book instead of two to swap between (the L1/R1 swap was confusing). A claps it shut: both halves swing up and meet, spine down, into an end-on closed book with a puff of light. The next runes show in a queue beside the medallion. Later shelves drop ink blots that glue the book shut for a moment when caught.
- The Climb: set pieces in the stretches (zigzags, a wave of sparks running up a column, a run of cracked holds beside a safe lane), cracked holds that crumble a moment after you grab them, scrap that rattles loose from above (dust, then a glint, then it falls), and a ring of moss halfway up the long stretches that stops a slide. The climber is a back-view rig (`rig/boy.ts`) whose hands reach hold to hold with an arc and whose boots stand on the holds below; he hangs from the higher hand. Reaching across at a spider makes it strike and then back off up its column, so a spider beside the only way up can no longer hold the climber forever.
- Vine Blaster: the boys stand on a bough from behind as back-view rigs and their arms follow the aiming ring (Tristan holds the Cutter out in both hands; Henry holds his lantern up and out to his right). Shots come from the Cutter's lens or the lantern's flame, in each brother's colour. New: spore spitters that stop and spit slow spores at the Beacon (shoot them down), the Beacon Flare (L1 when its meter is full: clears spores, hurts and pushes back every vine), and a final wave with Bramble Hearts that only open now and then. Withered vines now hang limp under real gravity and fade out instead of thrashing and shrinking back (`VineRig.limp`).
- Boy rigs: `rig/boy.ts` (two-bone arms and legs, elbows pick the down-and-out bend, own canvas for dimming and a rim light) and `rig/boyDef.ts` (measurements for Ryan's `tristan_back` and `henry_back` parts sheets, with a per-part resize because the sheet draws the head bigger and the limbs smaller than the torso; painted stand-ins if the pictures are missing). Both sheets are in `tools/creatures.json`.
- Cutter (`tools/lib/creatures.mjs`): cells ignore blobs cut by the cell's border that spill in from the next cell (the whole figure's boots reached into the hips cell), and each cut part is despeckled: stray blobs under 2% of the part, and smudges at the crop's edge, are cleared, with a note saying how many pixels went.
- Spider rig: an idle "tap" could pick no leg (the side was drawn again for every leg) and threw every frame, which froze the spiders and the Climb. Fixed.
- Tests: `npm test` (story, sprite, sheet and creature tests with new cases for spill and despeckle, check, svelte-check), all passed. Played every Climb stretch with a bot in the browser, and Vine Blaster waves 2 and 5 for about a minute each, with no page errors.

### Minigames: The Climb and Vine Blaster (2026-12-12)

The two Ironwood Valley games, in place of the picture stand-ins.

- The Climb (`games/climb.ts`): the trees are electrified outside, so the boys climb up inside the hollow trunk. L1 and R1 in turn pull up hand over hand, and ◀ ▶ moves across to another column of holds. Some holds have snapped off, some crackle with current (wait for them to go quiet), and metal spiders (the rigged spider) crawl out of crevices. A flashes the climber's light and sends them home: Henry's lantern lights all around him, Tristan's Sparkfire Cutter throws a beam further up. Glowing moss refills the light, and a light shard sits on a side branch. Six stretches, each ending at a ledge where the other brother takes over. Easy mode: no sparks, a missed hold only wobbles, slower spiders, and the light refills itself. The inside of the trunk is painted in code.
- Vine Blaster (`games/vineBlaster.ts`): the Beacon stands caged on the crown of the tree (the climb's trunk picture) and the rigged vines creep in from the sky. The stick moves the aiming ring, R2 fires the Cutter, and holding A charges a big shot, the only thing that stops the thick old vines. Hit vines recoil, then wither and shrink back. A vine that reaches the Beacon drains its light. Five waves, with tendrils and old vines added as they go; the Beacon frees itself across the game. A light shard drifts across the sky now and then.
- Story: `region2_valley.ink` plays `# game: climb` as the boys step into the trunk and `# game: vine_blaster vines_cleared` when Henry fires.
- Rigs: the spider's lit and shaded legs are pre-shaded copies instead of a canvas filter every frame (about 6 to 40 frames a second in the software-rendered test browser). The vine rig can hide its root clump and lists its joints for hit tests.
- Tests: `npm test` (story-test, sprite-test, sheet-test, creature-test, check, svelte-check) passed. Played in the dev build with Playwright: climbing, gaps, sparks, a spider bite and slide, the lantern and Cutter flashes, the ledge and stars card; all five vine waves with an auto-aimer, the charged shot, and losing a wave; and the story hand-off into The Climb.

### Minigames: the framework and Book Catch (2026-12-11)

Ryan: "let's start minigames". First the shared framework, then the first game, played in the story and from a new Minigames page.

- `# game: <id> [var]` pauses the story and plays a minigame once the line it is on has been read (put it at the END of the line; a tag on its own line attaches to the next line). A true/false variable gets `true` when the game ends, a number variable gets the stars won (0-3). Skipping from the pause menu still counts as cleared, so no one is ever stuck. `npm run check` reports an unknown game or an undeclared variable.
- `src/minigames/framework/`: the host (turn card, play, stars card, pause menu), the Codex-style HUD, merged input (gamepad, keys, touch pad), synthesised chimes (no sound files), and records (best stars, light shards, each brother's easy mode) kept with the persistent data.
- Every game has levels that alternate between Tristan and Henry on one handheld. On the turn card, Y toggles that brother's easy mode and X swaps who goes.
- Book Catch (`games/bookCatch.ts`): runes fall from the dark; the player slides the right book under each rune and snaps it shut. Five shelves, from three runes and one book to eight runes, two books and gusts of wind. Wired into Region 1 after Aunt Kayla explains the runes.
- The title menu has a Minigames page to replay any level. `npm run build:minigames` builds a standalone page for phone testing.
- Tests: `npm test` (story-test, sprite-test, sheet-test, creature-test, check, svelte-check) passed. Played in the dev build with Playwright: all five shelves, turn, pause, won and lost cards, the story hand-off from Region 1 and back, and touch taps at phone size.

### All open pull requests landed on main (2026-12-11)

GitHub tidy-up: every open pull request was still wanted, so all eleven are now on main. The story stack (#2, #3, #6 to #9) and the artwork (#10, which carried the art sheets of #4) merged as they were. The Codex look (#11), gamepad controls (#1) and the creature rigs (#5) were merged together here, because each clashed with main in this log and the README, and #5 also in `package.json` and `tools/drops.mjs`. Both `npm run sheets` and `npm run creatures` stay, `npm run drops` runs both cutters, and `npm test` now runs `sheet-test` and `creature-test`.

- Tests: `npm test` (story-test, sprite-test, sheet-test, creature-test, check, svelte-check) passed, and `vite build` built.

### People fit each room's scale (2026-12-11)

Ryan: in some rooms the characters were too large for the background, so they didn't sit in it naturally.

- `roomScale` in `src/config.ts` sets how big people are in each room, next to `spriteSize`. I picked each value by placing the room's usual cast at three sizes against the picture's doors, steps, furniture and trees. Big outdoor places (the library gate, the clocktower door, the conservatory steps) are 0.72. Rooms with furniture to measure against (Dad's workshop, the living room) are 0.85. A room not listed is 1.
- Someone smaller stands further back, so their feet move up the picture: `spriteRise` (0.35) times the step down in scale. This also keeps Pipwick's face above the text box.
- Tests: `npm test` (story-test, sprite-test, sheet-test, check, svelte-check), plus the 18 room screenshots taken again in the built preview.

### The Codex look for the interface (2026-12-11)

Ryan compared three UI styles in a mockup (https://claude.ai/artifact/1V9w7kC3Ks1v29pexYe2g3) and picked "Illuminated Codex": the interface is now pages of an illuminated book in place of the soft cream-and-mint cards.

- `theme.css` holds the new look: vellum pages framed in ink and gold leaf (`--paper`, `--frame`), ink text, oxblood for titles, and a wax seal (`--seal`) that marks what is chosen or waiting. The old variable names stay, so `--mint` is now gold leaf and `--coral` is oxblood.
- Fonts: Alegreya for reading and buttons, Cinzel for names and titles, and Cinzel Decorative for the game's name. Fredoka and Nunito are gone. The licences tool now lists a font once even when two of its files are imported.
- Dialogue box: wider and lower (150 px from each side), with text at 45 px for the handheld screen. The speaker's name hangs on a ribbon in their cast colour, deepened so it reads on vellum. Names in the text, and in History, are inked the same way. The "more to read" mark is the wax seal.
- Choices: wide vellum slips in the middle of the screen, above the box. The one pointed at (pointer, keys or gamepad) gets a gold-leaf frame, oxblood text and the seal.
- Title screen: a long page hangs down the left like a banner, with "Sparks *of the* Beacon" set large. The title and pause menus are lines on the page rather than buttons, with the seal beside the one pointed at.
- The Save, Load, History, Settings and Extras pages, and the quick buttons, follow the same look. The quick buttons' text is larger (25 px, was 21 px).
- Tests: `npm test` (story-test, sprite-test, sheet-test, check, svelte-check) passed. Screenshots of the title, dialogue, choices, pause, History, Save and Settings were checked in the dev build with the real art.

### Characters stand together as a group (2026-12-11)

From Ryan's look at the first full-cast moment in each of the 18 rooms: people stood like a police lineup. Grown-ups' heads touched the top of the screen, a group was spread across the whole width, and Bedimurk stood shoulder to shoulder with G-Mom.

- `spriteSize` is 0.68 (was 0.8), so the tallest grown-up has headroom.
- `spotsFor` (`src/engine/sprites.mjs`) now takes each person's size. It gives each figure room for its body plus a small gap, centres the group, and only squeezes it when it is wider than 86% of the picture. A pair stands together rather than at the edges. `STAGING` holds the numbers.
- `cast.json` takes `"apart": true`. Someone apart gets extra room from their neighbours; Bedimurk has it.
- Tests: `npm test` (story-test, sprite-test with new spacing checks, sheet-test, check, svelte-check), plus the 18 room screenshots taken again in the built preview.

### Sprites line up on their faces (2026-12-11)

From Ryan's look at the preview: when a character changed faces in place, the head jumped. The jumps came from sizes that differed between poses, and from some sprites being centred on their feet rather than their body.

- `engine/tools/sprite-anchors.json` records, for each of the 107 sprites, where the face is and how big that drawing is next to the character's neutral sprite. For the family, the head was found by matching it against the neutral head. For Pipwick and Bedimurk it is the nose, because their ears and snouts change too much between poses for that match. Every character was checked by overlaying each pose on the neutral one.
- `fitSprite` (`src/engine/sprites.mjs`) places a sprite with those measurements:
  - Its head is the same size as in the neutral sprite. The size is blended with the figure's height, so a sheet that drew bigger heads doesn't stretch the body too far.
  - Its face goes to the spot where that character's faces land on average.
  - It stands on the floor, moving up at most 40 px or down at most 45 px to keep the face in place. A crouch or a big lean therefore stays one.
- A sprite without measurements, or drawn again since it was measured, is placed as before, and `npm run drops` says so.
- The sprite canvas is now 1350×1580, with the figure's top at 125 and its feet at 1535 (was 1350×1500, 45 and 1455). The extra room above the head keeps arms thrown up from being cut off once faces are lined up. The placeholders were redrawn to match.
- A new phone page flips through every character's faces: https://claude.ai/artifact/Vk29KXfHJDSzSqr99E5ouV. It can show the placement before this change and a ghost of the neutral pose.

Tests: `npm test` (story-test, sprite-test with new `fitSprite` checks, sheet-test, check, svelte-check) all passed. `npm run drops` was re-run on the real art, and no sprite is cut off at the sides or top.

### Sprite fixes: nothing clipped, facing, Henry's size (2026-12-11)

From Ryan's look at the first art preview.

- Clipping: the sheet cuts dropped no pixels, but the sprite canvas (1800×3000) was too narrow for wide poses, so 14 sprites lost their sides when placed: five of Bedimurk's, Henry's pajamas `reaching`, and eight of Pipwick's. The canvas is now 1350×1500 (`CANVAS` in `sprites.mjs`), wide enough that no sprite touches an edge, and the placeholders were redrawn to match. The sprite folder also shrank from 43 MB to 20 MB.
- Soft edges: a cut now keeps faint pixels (hair wisps, glow) within 6 px of its figure, instead of cutting them off hard. Pixels that belong to a neighbouring figure are still left out.
- Facing: every sprite is drawn facing screen right. A sprite now turns to face the middle of the picture, so anyone right of centre is mirrored and a sprite in the exact middle keeps the drawn direction. The new `# look: left` / `# look: right` / `# look: auto` tag (or `# look: henry left`) overrides that until `auto`. Shadows mirror with their sprite, and a sprite walking off turns toward its exit. Saves now keep each character's look, so `SAVE_VERSION` is 2.
- Henry: his art draws his head bigger compared with his body than Tristan's (about 0.30 of his height against 0.25). His `height` is now 0.82 (was 0.95), so the two heads come out the same size on screen.

Tests: `npm test` (story-test, sprite-test with new `mirrored` checks, sheet-test with a new soft-edge case, check, svelte-check), all passed.

### The finished artwork comes in (2026-12-11)

Ryan made every picture in the art prompts doc: 58 sheets, 20 rooms, 2 full pictures and 16 minigame pictures. All of them match the doc and `sheets.json` (every sheet has the right number of figures on a see-through background).

- Sheet cutter: 9 sheets (Bedimurk's three, G-Mom 3, Henry armor 1 and 2, Henry pajamas 2, Mom 2, Uncle Ryan 1) have an arm, hand or tail reaching past the neighbour's edge, so there was no empty column between figures and they were split evenly, cutting off hands and leaving slivers of the neighbour. Cells are now found from the figures themselves: the largest pieces are the figures, loose bits join the nearest one, and each cut copies only its own figure's pixels. The old gap and even-split methods remain as fallbacks. All 58 sheets now cut cleanly.
- `npm run drops` brings in `drops/minigames/<game>/<name>.png` as see-through `assets/images/minigames/<game>/<name>.webp` (it skipped that folder before, so the minigame art had nowhere to go).
- A real picture now always wins over its `.svg` placeholder. Before, on a device that prefers non-Ogg audio, the placeholder could be picked over the new art.
- Bedimurk's `arms_crossed` face is now `arms-crossed`: the drop tool reads `<who>_<outfit>_<face>`, so an underscore inside a face was skipped. `checkSheets` now catches such names.
- Story: the boys wake up in their pajamas in the epilogue (there is no everyday art for them; they left home in pajamas). Faces with no art are swapped for the nearest made one: Uncle Ryan `annoyed` is `skeptical`/`frustrated`, and in the epilogue Henry `determined` and `unsure` are `happy` and `worried`, Tristan `smiling` is `happy`.
- Every picture the story asks for is now made; only music, ambience and the tunnel clip are still missing.
- Tested: `npm test` passes (story-test: 91 positions, the ending reached; sprite test; sheet test with a new overlapping-figures case; check; type check). Ran `npm run drops` on Ryan's real files here and looked over all 186 cut pictures; built and played the game in a browser with the art.

### Region 5: the Eternal Skybridge and the epilogue (2026-12-11)

- Story: `region5_skybridge.ink` is ported from the newer Ren'Py scripts: G-Mom and baby Logan, the shard quest, Bedimurk, his change of heart, the goodbye, the living-room epilogue and the closing card. The game now has a real ending.
- Bedimurk joins `cast.json` and wears his `robe` outfit (matching the `bedimurk_robe_*` art sheets); his faces use that sheet's poses.
- Minigames: the shard quest and the Bedimurk showdown are placeholder cards. `shards_collected` and `bedimurk_reached` are the variables they will set (true for now); both retry paths are in place. Keyboard hints in Pipwick's lines are dropped.
- Small fixes: Pipwick "hurried" instead of "floated" (he walks now); Bedimurk's "cape" is his robe; the light now forms a pair of glowing glasses for Bedimurk (the old text put light on glasses he never had); "let me EXTINGUISH you" is now "let me snuff out your light". The boys change back into everyday clothes for the epilogue.
- Not carried over: the arcade unlock at the end, and the skybridge's safety check (the Crossroads already only opens it with four beacons lit).
- Rooms: `skybridge_outside`, `skybridge`, `living_room` (placeholders).
- Tested: `npm test` passes (story-test: 91 positions, the ending reached; sprite test; check: 9 characters, 19 rooms; type check).

### Region 4: the Celestial Clocktower (2026-12-11)

- Story: `region4_clocktower.ink` is ported from the newer Ren'Py scripts: the unstable clocktower, meeting Dad, Bedimurk's acorns in the gearbox, the falling gears, the steam pipes, and Dad's advice before the goodbye. What the boys tell Dad, and whether Mom comes up, depends on which regions are already done. The region ends at the Crossroads with `clocktower_complete` set.
- Minigames: the falling gears and the steam pipes are placeholder cards. `gears_aligned` and `steam_flowing` are the variables they will set (true for now); both retry paths are in place. The keyboard hints from the Ren'Py intros are dropped.
- Known mismatch, kept as written: before the second minigame Dad describes a numbered-gear speed challenge, but the Ren'Py game then ran a pipe puzzle. The new minigame design decides which one it is.
- Rooms: `clocktower_outside`, `clocktower_inside`, `clocktower_hall` (placeholders).
- Tested: `npm test` passes (story-test: 91 positions, the one remaining ending (the skybridge stub) reached; sprite test; check; type check).

### Region 3: the Crystal Conservatory (2026-12-11)

- Story: `region3_conservatory.ink` is ported from the newer Ren'Py scripts: the gray dome, meeting Mom, Bedimurk's scratched crystals, the crystal match, the crystal song, and the goodbye. Mom's lines about the spiders only play if the valley is already done (`valley_complete`). The region ends at the Crossroads with `conservatory_complete` set.
- Minigames: the crystal match and the crystal memory song are not rebuilt yet. Placeholder cards stand in for both. `crystals_matched` and `song_remembered` are the variables they will set; until then both are true. Both retry paths are in place. The Ren'Py difficulty menu is dropped; the new minigames will handle difficulty themselves.
- Rooms: `conservatory_outside_dark`, `conservatory_outside`, `conservatory_inside_dark`, `conservatory_inside` (placeholders; the old single `conservatory` placeholder is removed).
- The boys' placeholder sprites are regenerated in their new name colours.
- Tested: `npm test` passes (story-test: 69 positions, 4 endings reached; sprite test; check; type check).

### The story follows the newer Ren'Py scripts (2026-12-11)

Ryan shared a later version of the Ren'Py scripts (the project files' `sparksgame_newshare.zip`). It replaces Sparks-Final as the source for the story.

- The boys are now called the *Luminari* (was "Twin Sparks").
- Act 1 now goes straight to the library; the old Act 2 cliff scene is gone from the newer scripts, so `act2.ink` is removed.
- Library: Aunt Kayla now tells the boys about Bedimurk, the raccoon who drained the lantern. Small wording fixes.
- Valley: re-ported from the newer text (new Uncle Ryan meeting, Bedimurk's vines, the hollow electrified trees, the Sparkfire Cutter). One line was softened for young players ("trying to kill us" is now "out to get us").
- New `hub.ink`: the Crossroads. After the library the boys pick the valley, conservatory or clocktower in any order; once all four lanterns are lit, Pipwick offers the Eternal Skybridge. `region4_clocktower.ink` and `region5_skybridge.ink` are stubs until they are ported.
- Name colours follow the newer scripts: Tristan red, Henry light blue.
- Not carried over: the arcade (replaying minigames) waits for the minigames to be rebuilt.
- Tested: `npm test` passes (story-test: 58 positions, 4 endings reached).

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

### Gamepad controls (2026-12-10)

For the Retroid Pocket Flip 2, the game can be played with a gamepad alone (`src/shell/gamepad.ts`, standard mapping). The buttons do what their keyboard keys do; README.md lists them. A held direction repeats. Up and down now also reach the volume sliders, and left and right change them. When the pad is in use, the focused button is always outlined. Android also sends the d-pad as arrow keys, so a press that comes both ways at once counts only once.

- Tested: `npm test` passes. In a browser with a simulated gamepad: the d-pad focuses New game and A starts the game; A moves through lines; the d-pad and A pick a choice; Start opens the menu and B closes it; X turns auto-play on. Not tested on the device itself.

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
