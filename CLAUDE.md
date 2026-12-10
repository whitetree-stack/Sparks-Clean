# Working on this project

This is a family-friendly story game for children. Everything in it must be suitable for young players: no violence beyond storybook mischief, nothing frightening without comfort, no romance, no rude language.

## Layout

- `story/`: the ink story (`main.ink`) and the characters (`cast.json`). The story is the source of truth for what happens.
- `engine/`: the game. `src/engine/director.ts` plays the story and lists every tag it understands at the top; `src/ui/` draws the screen; `src/config.ts` holds the settings; `tools/` holds the command-line tools.
- `drops/`: where new media is put before `npm run drops`. Not in git.
- `CHANGE_LOG.md`: every change, newest first.

## Rules

- Pictures (other than the placeholder `.svg` drawings), video and sound are not committed. They live on disk only.
- Run `npm test` from `engine/` after changing the story or the engine. It ends with the type check; all of it must pass.
- A new tag needs three things: the director (`readTags` and `stage`), `TAGS` and the scan in `tools/lib/story.mjs`, and the table in `README.md`.
- Saves hold the scene (`Scene` in `src/engine/saves.ts`). If its shape changes, bump `SAVE_VERSION`.
- Log every change in `CHANGE_LOG.md`, and say there which tests were run.
