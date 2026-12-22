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
| `story/cast.json` | The characters: an id, a name, a colour for their name tab, how tall they stand, and `"apart": true` for someone who keeps a little apart from the group (Bedimurk). |
| `drops/` | Where you put new pictures, videos and sound. Not published. |
| `engine/assets/` | What the game plays. Filled by `npm run drops`. |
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
| `# look: left` | Which way the speaker faces: `left`, `right`, or `auto`. `# look: mo right` sets someone else's. Sprites are drawn facing right; on `auto` (the start) everyone listening turns to face whoever is speaking, and the speaker faces the nearest other character; on narration they keep the way they faced. |
| `# picture: kite` | A full picture over the room (`pictures/kite`). `# picture: none` takes it down. |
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
- **Rooms** are named for the place, with the time of day after it if there is more than one: `garden.png`, `garden_evening.png`. Wide pictures, 16:9.
- **Full pictures** go in `drops/pictures/` under any name.
- **Sheets** are one generated picture holding several related images (a character's faces, an object's states), made together so they match. Put a sheet in `drops/sheets/` under its name from `engine/tools/sheets.json`, which lists each sheet's rows, columns and the file each cell becomes (left to right, then top to bottom). `npm run drops` cuts it up first, every cell to the same size. Each cell is one figure with any loose bits beside it, so an arm or tail that reaches past a neighbour still comes out whole and clean; if two figures touch, it falls back to the empty space between them, then an even split, and says so. A flat background colour is cut away if the sheet isn't see-through. A sprite sheet can have twins in the same layout: `<sheet>_down.png` (the characters looking down, shown when they face someone shorter), `<sheet>_talk.png` and `<sheet>_down_talk.png` (mouths open, shown while they speak). Only the mouth is taken from a talking twin and laid over its closed-mouth sprite, so the two swap without anything else moving.
- **Minigame pictures** go in `drops/minigames/<game>/<name>.png` (backdrops, cloud layers, and the objects the sheets make). They come in as `assets/images/minigames/<game>/<name>.webp`, still see-through.

Put them in `drops/rooms/`, `drops/sprites/`, `drops/pictures/`, `drops/minigames/`, `drops/videos/`, `drops/music/`, `drops/ambience/` or `drops/sfx/`, then run `npm run drops` from `engine/`. Sprites stand on the same floor line. A character's sprites are lined up on their faces, so swapping faces in a scene doesn't make the head jump: `engine/tools/sprite-anchors.json` records where each sprite's face is and how big it is drawn next to the neutral sprite. A sprite drawn again needs measuring again (ask Claude). Until then it is scaled from head to feet and centred on its feet, and `npm run drops` says so.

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
| `npm run check` | Reads the story: reports tags the engine does not know, characters missing from `cast.json`, and pictures or sounds the story asks for that are not in the game yet. |
| `npm test` | Plays every branch of the story without a screen, runs the engine's own tests, the check above and the type check. |
| `npm run drops` | Brings in what is in `drops/`. Add `-- --dry` to see what it would do. |
| `npm run sheets` | Only cuts the sheets in `drops/sheets/` (`npm run drops` does this too). |
| `npm run creatures` | Cuts only the creature parts sheets (`npm run drops` does this too). |
| `npm run placeholders` | Redraws the placeholder pictures for the example story. |
| `npm run build` | Builds the web version into `engine/dist/`. `npm run serve` plays it. |
| `npm run site` | Builds the game as a private website for a TV browser (Edge on an Xbox) into `engine/release-site/`. `-- --deploy` puts it on Cloudflare Pages behind a password. See "On an Xbox" below. |
| `npm run flip-lock` | Locks the Flip 2 to the game over USB, or unlocks it: `-- check`, `setup`, `lock`, `unlock`, `remove`. See "Locking the Flip 2" below. |
| `npm run release` | Builds the Windows program into `engine/release/` (needs Rust). |
| `npm run privacy` | Looks through what would be published for anything that identifies you. |

## In the game

Click, Enter or Space moves on. Number keys pick a choice. Esc opens the menu (save, load, history, settings). F5 quick-saves and F9 quick-loads. A turns auto-play on, S skips text already read, H hides the interface.

With a gamepad (the game is played on a Retroid Pocket Flip 2, or in Edge on an Xbox): the d-pad or left stick moves between buttons, and left and right also change a volume. A presses the button or moves on, B closes the menu or a panel, and Start opens the menu. X turns auto-play on, Y hides the interface, L1 opens the history, R1 turns skipping on, and holding R2 skips while held.

## Locking the Flip 2

**Sparks Lock** (`engine/android-lock/`) is a small app of its own that turns the handheld into a machine that only plays the game. The game's app is not changed by it. The Android lock workflow builds it and tries it on an Android 13 emulator (`engine/tools/android/lock-test.sh`).

While locked, the device starts straight into the game. Other apps, Settings, the notification shade, recent apps, Wi-Fi and safe mode are all closed off. The volume buttons, sleep, charging and Power off (hold the power button) work as usual. The Home button opens a small panel with brightness, sound and the battery level.

**To lock it.** Remove every account in Settings > Passwords & accounts (Android refuses otherwise; no factory reset is needed). Pair any Bluetooth controller first. Turn on USB debugging, plug the device in, then from `engine/`:

1. `npm run apk -- --lock` fetches Sparks Lock and signs it (once).
2. `npm run flip-lock -- check` says what is in the way. It changes nothing.
3. `npm run flip-lock -- setup` installs Sparks Lock, presses the switch for Retroid's side bar (it would otherwise still slide out over the game) and opens Sparks Lock. Choose a PIN on the device and press "Lock to the game".

The side bar's switch doesn't answer while locked. If `lock` says the bar is still on, run `unlock` and then `lock`.

**To get back in.** Press Home in the game, hold L1 and R1 for 3 seconds (or a finger on the title), type the PIN and choose "Unlock the device". Open Sparks Lock to lock it again. The same screen turns Bluetooth off and on without unlocking, to let go of headphones or have them back. From the computer that set it up: `npm run flip-lock -- unlock`, and `lock`.

**To undo it for good.** `npm run flip-lock -- remove`, or "Remove the lock for good" in Sparks Lock once it is unlocked. The game and its saves stay. If the PIN is forgotten and no computer is trusted, the recovery menu's factory reset still works, and erases everything.

The game can be updated while locked: `adb install -r` as usual. After updating Sparks Lock itself, run `npm run flip-lock -- lock` right away: the update itself ends lock mode. `-- clock` sets the clock from the computer's, since the device has no internet to get the time from.

## On an Xbox

The game can be played in Microsoft Edge on an Xbox, with the Xbox controller, as a private website.

On itch.io (the simplest): `npm run site -- --itch` writes `engine/release-site/itch.zip`. Make a new project of kind HTML, upload the zip and tick "This file will be played in the browser", set the viewport to 1920 x 1080, tick "Click to launch in fullscreen" and "Fullscreen button", and set Visibility to Restricted with a password. itch takes at most 1,000 files, so once the voices are in they need packing.

On Cloudflare Pages, behind the game's own password page:

1. Once: make a free Cloudflare account. Then, from `engine/`: `npm run site -- --deploy`. The first time, a browser opens to sign in to Cloudflare. The address is printed at the end (`https://sparks-<random>.pages.dev`; the name is kept in `release-site/project.txt`).
2. Once: set the password, then upload again so it takes effect: `cd release-site`, `npx wrangler pages secret put SITE_PASSWORD --project-name <the project>`, then `npm run site -- --skip-build --deploy`. Case and spaces don't matter when it is typed. Until a password is set, anyone with the address can play.
3. On the Xbox, open Edge, go to the address, type the password once (it is remembered for about a year), and pin the page to Home.

In the hosted build (`src/shell/site.ts`): B never leaves the page (a spare history entry takes the browser's Back, and leaving asks first), the game goes fullscreen at the first press the browser allows, and the browser is asked to keep the saves. A controller that Edge hands over as keys (`GamepadA` and so on) works too. Saves live in that browser on that console.
