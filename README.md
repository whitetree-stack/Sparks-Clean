# Sparks of the Beacon

Tristan and Henry are carried into the Lantern Realm to relight its five guardian lanterns. Built on a starter for a family-friendly, choice-driven story game: characters stand in painted rooms, talk, and the player chooses what happens. The story is written in [ink](https://www.inklestudios.com/ink/); the game runs in a browser while you work and is packaged as a Windows program for release.

The story so far is Act 1 and the opening of Act 2, ported from the Ren'Py version. Placeholder drawings stand in for the art until the real pictures are dropped in, so it runs as soon as it is set up.

## Set up

You need [Node.js](https://nodejs.org) 22 or newer, and [ffmpeg](https://ffmpeg.org) on the PATH for bringing in pictures, video and sound.

```
cd engine
npm install
npm run dev
```

Then open http://localhost:1420. The page reloads when you change the story.

## Where things are

| Folder | What it holds |
|---|---|
| `story/main.ink` | The story. It can `INCLUDE` other `.ink` files in the same folder. |
| `story/cast.json` | The characters: an id, a name, a colour for their name tab, how tall they stand, and `"apart": true` for someone who keeps a little apart from the group (Bedimurk), and `stills`: an outfit that borrows another's still sprites (Henry's `squire`, his armor before he has his lantern, borrows `armor`'s). |
| `drops/` | Where you put new pictures, videos and sound. Not published. |
| `engine/assets/` | What the game plays. Filled by `npm run drops`. |
| `engine/src/dev/` | Dev mode: the page that jumps anywhere in the game. |
| `engine/src/config.ts` | The game's title and its settings (sprite size, how big people are in each room, fades, title picture). |
| `engine/src/ui/theme.css` | Colours, fonts and the look of buttons and boxes (the "Codex" look: vellum, ink, gold leaf and a wax seal). |

## Writing the story

A line a character says starts with their name: `Pip: Hello!`. A line with no name is narration. Choices are ink choices. What appears on screen is set with tags, written after `#` on a line or on a line of their own just above it.

| Tag | What it does |
|---|---|
| `# room: kitchen` | Go to a place. The picture is `rooms/kitchen_<time>`, or `rooms/kitchen` if there is none for the time of day. Nobody is there until you say who. |
| `# time: evening` | The time of day, for the rooms' pictures. Starts as `day`. |
| `# with: pip, mo` | Who is here now, left to right. `# with: nobody` clears the room. |
| `# enter: mo` / `# exit: mo` | Someone arrives or leaves. |
| `# wear: pip raincoat` | A change of outfit. Starts as `everyday`. |
| `# face: happy` | The speaker's face from this line on. `# face: mo sad` sets someone else's. Starts as `neutral`. |
| `# look: left` | Which way the speaker faces: `left`, `right`, or `auto`. `# look: mo right` sets someone else's. Sprites are drawn facing right; on `auto` (the start) everyone listening turns to face whoever is speaking, and the speaker faces whoever they are talking with: someone the line calls by name ("Thanks, Dad!"), else the last other person to speak or walk in, else the nearest. In `story/cast.json`, `pair` marks people who go about together and look past each other to whoever else is in the conversation, and `also` lists what else they are called ("boys"). On narration they turn to whoever comes in, or keep looking at the same person. `npm run staging` prints the whole story with who faces where. |
| `# picture: kite` | A full picture over the room (`pictures/kite`). `# picture: none` takes it down. `# picture: kite, map, none` shows the first of them that is made, so a scene can be written before its art. `# picture: rooms/attic` shows a room's picture this way, with nobody in it. |
| `# item: kite mo` | An object, floating large beside someone while they talk about it (`items/kite`). It rises out of whoever has it, glides over when the next tag gives it to someone else, and sinks back when it is put away. The name is optional: without one it floats down in the middle. Several objects show side by side (`# item: kite map mo`). `# item: none` puts them away, and so do another room, a full picture, a choice and a minigame. An object with no picture yet is left out. |
| `# item: kite mo held` | The same object, small and true to size, in Mo's open hand. On a later line `# item: kite mo` brings it up large in the middle of the picture while everyone else dims (use a line nobody speaks), and when it is put away it fades off. Mo needs a face with an open, upturned hand (`hands` in `src/config.ts`, which also has `holds`: how each object sits in a hand). |
| `# clip: fireworks` | Plays a video once (`clips/story/fireworks`), then returns to the room. |
| `# music: morning 3` | Music, fading over 3 seconds. `# music: stop` ends it. |
| `# ambience: rain` | The same, for background sound. |
| `# sound: thunder 0.8` | A sound effect, once, as the line shows (`audio/sfx/thunder`). The number is its volume, 0 to 1 (1 if left out). Put several on one line to layer them. |
| `# wait: 1.5` | A pause before the line. |
| `# push: 10` | A slow push in on the picture and the characters, over 10 seconds. It holds there until the picture changes. Between pushes the camera drifts slowly by itself (`cameraDrift` in `config.ts`). |
| `# tunnel: 3` | A fall down a tunnel of light, drawn in code: rings of runes rush past, at full speed after 3 seconds. It lasts its line; the next line bursts it into white and fades it away over the new scene. |
| `# shake: 0.6` | The scene shakes, from 0 (a tremble) to 1 (a quake). 0.6 if left out. |
| `# flash: gold` | The screen flashes a colour, white if none is given. A strength from 0 to 1 may follow. |
| `# burst: gold pipwick` | A ring of light with sparks flying out: a colour, and where: `left`, `middle`, `right`, or a character on screen (it comes from their chest). A strength may follow. |
| `# sparkles: blue` | Sparkles drift down over the whole scene. |
| `# smoke: blue middle` | A puff of coloured smoke, placed like a burst. |
| `# unlock: kite The red kite` | Adds something to the Extras page: an id, then its title. |
| `# name: player What's your name?` | Asks the player for a name and keeps it in that ink variable (`VAR player = ""`). |
| `# game: book_catch` | Plays a minigame (`engine/src/minigames/registry.ts`) once the line it is on has been read; put it at the end of that line. The story waits until the game is done. Nothing can block it, because a level that goes wrong is tried again. |
| `# game: vine_blaster vines_cleared` | The same, and keeps the result in that ink variable: `true` once done for a true/false variable, or the stars won for a number. |
| `# silent` | The line is a note in the script; the player never sees it. |

Inside a line, `*word*` gives emphasis and `~word~` a sing-song wave.

The effect colours are white, gold, blue, green, red, purple, silver and pink. Each place also has a little life of its own drawn over it (dust, fireflies, glints, motes, drifting pages, snow or embers), set per room in `roomLife` in `config.ts`. Nothing shakes or drifts when the system asks for less motion.

## Pictures

- **Sprites** are named `<who>_<outfit>_<face>`, for example `pip_everyday_happy.png`, with a see-through background and the whole figure in the picture. Every character needs at least `<who>_everyday_neutral`. A face or outfit that is not made falls back to the neutral face, then the everyday outfit.
- **Close-up sprites** are for the ending, where the family stands in the bedroom doorway and looks at the player. They are the `home` outfit (`mom_home_neutral.png`): one person from the head to the knees, as large as possible, running straight off the bottom of the picture. They are used in the rooms in `closeRooms` in `config.ts`. `engine/tools/closeups.json` holds how tall each person would be, head to feet, in their picture's own pixels; it sets their true sizes next to each other. A picture made again needs measuring again (ask Claude).
- **Rooms** are named for the place, with the time of day after it if there is more than one: `garden.png`, `garden_evening.png`. Wide pictures, 16:9.
- **Moving rooms** (optional): `drops/loops/<room>.mp4`, a video made from the room's picture and named after it (`garden.mp4`, `garden_evening.mp4`). It loops silently behind the characters, over the still, which shows until the video is ready or if it can't play. The camera in the video must not move, or the characters seem to slide. `npm run drops` hides the join by melting the last 1.5 s into the first, so make it 6 s or longer. `engine/tools/loops.json` can cut a video or shorten its melt, for one that ends as it began. It comes in as `engine/assets/clips/rooms/<room>.webm`.
- **Full pictures** go in `drops/pictures/` under any name.
- **Sheets** are one generated picture holding several related images (a character's faces, an object's states), made together so they match. Put a sheet in `drops/sheets/` under its name from `engine/tools/sheets.json`, which lists each sheet's rows, columns and the file each cell becomes (left to right, then top to bottom). `npm run drops` cuts it up first, every cell to the same size. Each cell is one figure with any loose bits beside it, so an arm or tail that reaches past a neighbour still comes out whole and clean; if two figures touch, it falls back to the empty space between them, then an even split, and says so. A flat background colour is cut away if the sheet isn't see-through. A sprite sheet can have twins in the same layout: `<sheet>_down.png` (the characters looking down, shown when they face someone shorter), `<sheet>_talk.png` and `<sheet>_down_talk.png` (mouths open, shown while they speak). Only the mouth is taken from a talking twin and laid over its closed-mouth sprite. Two settings in `engine/src/config.ts` decide what is used: `talkingMouths` (off: faces hold still during a line) and `lookDown`, the list of stills whose `_down` picture only moves the eyes. A `_down` picture that isn't listed is ignored, because a redrawn head jumps when it swaps in.
- **Items** are the objects the story shows with `# item:`: `drops/items/<name>.png`, one object with a see-through background, trimmed to its edges as it comes in.
- **Minigame pictures** go in `drops/minigames/<game>/<name>.png` (backdrops, cloud layers, and the objects the sheets make). They come in as `assets/images/minigames/<game>/<name>.webp`, still see-through.

Put them in `drops/rooms/`, `drops/sprites/`, `drops/pictures/`, `drops/items/`, `drops/minigames/`, `drops/videos/`, `drops/loops/`, `drops/music/`, `drops/ambience/` or `drops/sfx/`, then run `npm run drops` from `engine/`. Sprites stand on the same floor line. A character's sprites are lined up on their faces, so swapping faces in a scene doesn't make the head jump: `engine/tools/sprite-anchors.json` records where each sprite's face is and how big it is drawn next to the neutral sprite. A sprite drawn again needs measuring again (ask Claude). Until then it is scaled from head to feet and centred on its feet, and `npm run drops` says so.

## Sound

- **Music** goes in `drops/music/`, **background sound** in `drops/ambience/`, and **sound effects** in `drops/sfx/`, named as the story calls them (`# music: hub` is `drops/music/hub.mp3`). Any format ffmpeg reads.
- `npm run drops` levels them so nothing is suddenly loud or quiet (music and effects to -18 LUFS, background sound to -26) with one steady change of volume, so the music keeps its own loud and soft parts, trims silence off effects, and makes small Ogg Opus files for the phone.
- `engine/src/sound-tracks.json` says how each track loops. `loop` and `to` are seconds in the original file: it plays to `to`, then goes back to `loop`, and drops blends the last 0.75 s into the moment before `loop` so the jump isn't heard (`blend` sets a longer one, for music that never quite repeats). `once: true` plays a track once and stops (a reveal that shouldn't repeat). `from` and `to` cut an effect short. A track with no entry loops whole. Changing an entry brings that track in again on the next `npm run drops`.
- Minigames play their own music (`music` in the game's definition, named `game_<name>` so far) and go back to the story's music afterwards. The arcade plays `arcadeMusic` from `config.ts`.
- **Voices** go in `drops/voice/`, one file per spoken line, named as the voice sheet names them: `<who>_<8 letters>.mp3`, such as `pipwick_3ed454b5.mp3`, or `narrator_...` for narration. The 8 letters are the start of the SHA-1 of the line exactly as the game shows it (with the `Name: ` in front), so a line whose words change needs a new clip; the old one is simply not used. `npm run voice-sheet -- --out <folder>` writes the sheet: every voiced line with its file name, who says it, the scene and the lines around it. Each line's delivery for Eleven v4 (audio tags such as `[whispers, sleepy]`) is kept in `engine/tools/voice-tags.json` by file name and goes in the sheet's `tagged` column; the tags never change the file name, and `npm test` checks a tagged line still has the same words. Everyone is voiced, Tristan and Henry included. A line with no clip is read in silence. `npm run drops` levels voices to -16 LUFS, makes them mono, and ends each with a short fade and 0.15 s of quiet.
- A spoken line plays as it comes up and stops when you move on; music and background sound dip under it. Auto-play waits for the voice to finish. Hold the Light's family helpers shout their line from the same folder.
- Settings has a level each for Voices, Videos, Music, Ambience and Effects. Effects covers `# sound:` and the minigames' sounds.
- Music dims under the menu, and everything stops when the game goes to the background (the handheld sleeps or you switch apps). A minigame pauses itself too.

### Minigame creatures

Minigame creatures are cut-out puppets: a few still parts that the code moves (legs that step and plant, a body that leans and bobs). All of a creature's parts come from one generated **parts sheet**, put in `drops/creatures/<name>.png`. `npm run drops` cuts it into `engine/assets/images/creatures/<name>/` using the grid, crop boxes and extra cuts listed in `engine/tools/creatures.json`. The rig (`engine/src/minigames/rig/`) is measured against those crops, so a regenerated sheet needs re-measuring. Rigs so far: the spider, the vine and Pipwick. To watch them, run `npm run dev` and open `/rig-preview.html`.

## Commands (run from `engine/`)

| Command | What it does |
|---|---|
| `npm run dev` | Play in the browser while you work. |
| `npm run voice-sheet -- --out <folder>` | Writes the voice sheet: a CSV of every voiced line with the file name its clip needs, and one CSV per voice. |
| `npm run save-check -- <build>` | Checks that saves made with an older build (a branch, tag or commit) still load in the current story: each loads exactly or restarts its scene; fails if any would go back to the very start. |
| `npm run check` | Reads the story: reports tags the engine does not know, characters missing from `cast.json`, and pictures or sounds the story asks for that are not in the game yet. |
| `npm test` | Plays every branch of the story without a screen, runs the engine's own tests, the check above and the type check. |
| `npm run drops` | Brings in what is in `drops/`. Add `-- --dry` to see what it would do. |
| `npm run sheets` | Only cuts the sheets in `drops/sheets/` (`npm run drops` does this too). |
| `npm run creatures` | Cuts only the creature parts sheets (`npm run drops` does this too). |
| `npm run placeholders` | Redraws the placeholder pictures for the example story. |
| `npm run build` | Builds the web version into `engine/dist/`. `npm run serve` plays it. |
| `npm run site` | Builds the game as a private website for a TV browser (Edge on an Xbox) into `engine/release-site/`. `-- --deploy` puts it on Cloudflare Pages behind a password. See "On an Xbox" below. |
| `npm run release` | Builds the Windows program into `engine/release/` (needs Rust). |
| `npm run privacy` | Looks through what would be published for anything that identifies you. |

## In the game

Click, Enter or Space moves on. Number keys pick a choice. Esc opens the menu (save, load, history, settings). F5 quick-saves and F9 quick-loads. A turns auto-play on, S skips text already read, H hides the interface.

With a gamepad (the game is played on a Retroid Pocket Flip 2, or in Edge on an Xbox): the d-pad or left stick moves between buttons, and left and right also change a volume. A presses the button or moves on, B closes the menu or a panel, and Start opens the menu. X turns auto-play on, Y hides the interface, L1 opens the history, R1 turns skipping on, and holding R2 skips while held. During a film the buttons at the top right are put away; Start still opens the menu, and A skips a film seen before.

### Dev mode

While the Flip 2 is unlocked (Sparks Lock off), the title page and the pause menu have a "Dev mode" button. It opens a page for jumping to any scene, line, choice or minigame level: A starts there, L1 and R1 switch between the story and the minigames, L2 and R2 change chapter, and X changes which lanterns are already lit. `npm run dev` always has it; the web builds never do.

From the first jump nothing is kept: saves, settings and stars stay in memory (`src/shell/sandbox.ts`), and leaving dev mode loads the game afresh with the real ones. Films and unread lines can be skipped there.

The page's list is worked out from the script by playing it (`src/dev/atlas.ts`), so new scenes turn up by themselves. A clearer name for one goes in `SCENES` in `src/dev/DevPage.svelte`. The Android app tells the game whether the device is locked (`/device.json` in `MainActivity.java`); no clear answer counts as locked.

## On an Xbox

The game can be played in Microsoft Edge on an Xbox, with the Xbox controller, as a private website.

On itch.io (the simplest): `npm run site -- --itch` writes `engine/release-site/itch.zip`. Make a new project of kind HTML, upload the zip and tick "This file will be played in the browser", set the viewport to 1920 x 1080, tick "Click to launch in fullscreen" and "Fullscreen button", and set Visibility to Restricted with a password. itch takes at most 1,000 files, so once the voices are in they need packing.

On Cloudflare Pages, behind the game's own password page:

1. Once: make a free Cloudflare account. Then, from `engine/`: `npm run site -- --deploy`. The first time, a browser opens to sign in to Cloudflare. The address is printed at the end (`https://sparks-<random>.pages.dev`; the name is kept in `release-site/project.txt`).
2. Once: set the password, then upload again so it takes effect: `cd release-site`, `npx wrangler pages secret put SITE_PASSWORD --project-name <the project>`, then `npm run site -- --skip-build --deploy`. Case and spaces don't matter when it is typed. Until a password is set, anyone with the address can play.
3. On the Xbox, open Edge, go to the address, type the password once (it is remembered for about a year), and pin the page to Home.

In the hosted build (`src/shell/site.ts`): B never leaves the page (a spare history entry takes the browser's Back, and leaving asks first), the game goes fullscreen at the first press the browser allows, and the browser is asked to keep the saves. A controller that Edge hands over as keys (`GamepadA` and so on) works too. Saves live in that browser on that console.
