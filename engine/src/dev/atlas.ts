// The map behind the dev page ("jump anywhere"): every scene of the story, every line, choice and minigame in it, and
// a checkpoint for each that Director.load can start from.
//
// Nothing here is written down by hand. The story is played without a screen down every branch, by the real director's
// own reading and staging, so each checkpoint holds what a player arriving there would have: the variables, the choices
// used up, the room, who is there, in which outfit, and the music.

import { Story } from "inkjs";
import type { Config } from "../config";
import type { ClipLibrary } from "../engine/clips";
import type { ClipPool } from "../engine/clipPool";
import { Director, type CastEntry, type DirectorUI, type Line } from "../engine/director";
import type { MediaLibrary } from "../engine/media";
import type { Checkpoint, Scene } from "../engine/saves";
import type { Sound } from "../engine/sound";

/** A place in a scene to start from. */
export interface Moment {
  kind: "line" | "choice" | "game" | "clip";
  /** The line, or the choices on offer. */
  text: string;
  /** The minigame that follows the line, or the film it plays. */
  id?: string;
  at: Checkpoint;
}

/** A scene as it is with these lanterns lit. */
export interface Entry {
  /** The story's "<region>_complete" variables that are true, in the order the script declares them. */
  lit: string[];
  at: Checkpoint;
}

export interface AtlasScene {
  /** "knot.stitch", or "knot" for what comes before a knot's first stitch. */
  id: string;
  knot: string;
  stitch: string;
  /** The minigames it plays, by id. */
  games: string[];
  entries: Entry[];
}

/** The variables that say a region is finished. */
const PROGRESS = /_complete$/;
/** Far more than the story needs: only there so a mistake in the script can't hang the page. */
const MAX_WALKS = 3000, MAX_LINES = 1000;

/** The ink runtime's commands around a tag (inkjs/engine/ControlCommand: CommandType). */
const BEGIN_TAG = 24, END_TAG = 25;

const nothing = () => new Proxy({}, { get: () => () => {} });
const copy = (scene: Scene): Scene => structuredClone(scene);
const sceneOf = (path: string) => path.split(".").slice(0, 2).filter((part) => !/^\d+$|^[cg]-|^\$/.test(part)).join(".");

/** What the ink runtime holds about its place in the script, as far as next() looks. */
interface InkObject {
  value?: unknown;
  content?: unknown[];
  commandType?: number;
  isConditional?: boolean;
  hasVariableTarget?: boolean;
  pushesToStack?: boolean;
  targetPointer?: InkPointer;
}
type InkContainer = InkObject & { content: unknown[] };
interface InkPointer {
  isNull: boolean;
  index: number;
  path: { toString(): string } | null;
  container: InkContainer | null;
  Resolve(): InkObject | null;
}

export class Atlas extends Director {
  private music = "";
  private ambience = "";
  /** The last line spoken, as a save would show it. */
  private last = "";
  private map: Promise<AtlasScene[]> | null = null;

  constructor(json: string, cast: Record<string, CastEntry>, media: Pick<MediaLibrary, "image">, names: string[], unlocked: (id: string) => boolean, cfg: Config) {
    const story = new Story(json);
    story.BindExternalFunction("unlocked", unlocked, true);
    story.BindExternalFunction("has_picture", (name: string) => media.image(name) !== null, true);
    super(story, cast, nothing() as ClipLibrary, { image: (name: string) => media.image(name), imagesStarting: () => [] } as unknown as MediaLibrary,
      nothing() as ClipPool, nothing() as Sound, nothing() as DirectorUI, cfg);
    for (const name of names) if (!this.nameOf(name)) this.setName(name, "Sam");
    story.onError = (message) => console.warn(`[atlas] ${message}`);
  }

  /** Every scene, in the order they are first met, with every set of lanterns it can be reached with. Worked out once. */
  scenes(): Promise<AtlasScene[]> {
    return (this.map ??= this.explore());
  }

  /** Everything in a scene to start from, in the order it is played. */
  moments(scene: AtlasScene, entry: Entry): Moment[] {
    const out: Moment[] = [];
    const told = new Set<string>();
    this.walk(entry.at, scene.id, (moment) => {
      // Branches that meet again tell the same lines twice.
      const key = `${moment.kind}|${moment.text}`;
      if (told.has(key)) return;
      told.add(key);
      out.push(moment);
    }, () => {});
    return out;
  }

  private async explore(): Promise<AtlasScene[]> {
    const found = new Map<string, AtlasScene>();
    const been = new Set<string>();
    const queue: { id: string; at: Checkpoint }[] = [];
    const enter = (id: string, at: Checkpoint) => {
      const { key, lit } = this.situation(at);
      if (been.has(`${id}|${key}`)) return;
      been.add(`${id}|${key}`);
      queue.push({ id, at });
      const [knot, stitch = ""] = id.split(".");
      let scene = found.get(id);
      if (!scene) found.set(id, (scene = { id, knot, stitch, games: [], entries: [] }));
      if (!scene.entries.some((entry) => entry.lit.join() === lit.join())) scene.entries.push({ lit, at });
    };

    this.story.ResetState();
    const start = this.mark();
    enter(this.next().id, start);
    for (let walks = 0; queue.length > 0 && walks < MAX_WALKS; walks++) {
      const { id, at } = queue.shift()!;
      const scene = found.get(id)!;
      const { places, games } = this.walk(at, id, null, enter);
      for (const game of games) if (!scene.games.includes(game)) scene.games.push(game);
      // With these lanterns the scene only sends the story on: nowhere to start from.
      if (places === 0) scene.entries = scene.entries.filter((entry) => entry.at !== at);
      if (walks % 10 === 9) await new Promise((done) => setTimeout(done)); // let the page breathe
    }
    // Chapters as a player first meets them, and the scenes inside each as they are written.
    const order = this.order(), knots = [...new Set([...found.values()].map((scene) => scene.knot))];
    const place = (scene: AtlasScene) => knots.indexOf(scene.knot) * 1000 + order.indexOf(scene.id);
    for (const scene of found.values()) scene.entries.sort((a, b) => a.lit.length - b.lit.length);
    return [...found.values()].filter((scene) => scene.entries.length > 0).sort((a, b) => place(a) - place(b));
  }

  /** Every scene the script has, in its order, reached or not. */
  order(): string[] {
    type Named = { namedContent: Map<string, unknown> };
    const named = (of: unknown) => [...((of as Named).namedContent ?? new Map())].filter(([name]) => !/^([cg]-|global decl)/.test(name));
    return named(this.story.mainContentContainer).flatMap(([knot, inside]) => [knot, ...named(inside).map(([stitch]) => `${knot}.${stitch}`)]);
  }

  /**
   * Play one scene down every branch. `tell` hears each moment, `leave` each scene it leads to. Returns how many places
   * there are to start from, and the games it plays.
   */
  private walk(from: Checkpoint, id: string, tell: ((moment: Moment) => void) | null, leave: (id: string, at: Checkpoint) => void): { places: number; games: Set<string> } {
    const games = new Set<string>();
    let places = 0;
    const picked = new Set<string>();
    const offered: string[][] = [];
    const branches: { at: Checkpoint; pick?: { key: string; index: number } }[] = [{ at: from }];
    const reset = (at: Checkpoint) => {
      this.story.state.LoadJson(at.ink);
      this.scene = copy(at.scene);
      [this.music, this.ambience, this.last] = [at.music, at.ambience, at.label];
    };
    while (branches.length > 0) {
      const { at: start, pick } = branches.pop()!;
      // Each answer is followed once; a question that comes round again goes on with the ones left.
      if (pick && picked.has(pick.key)) continue;
      reset(start);
      if (pick) {
        picked.add(pick.key);
        this.story.ChooseChoiceIndex(pick.index);
      }
      let first = start === from && !pick;
      for (let n = 0; this.story.canContinue && n < MAX_LINES; n++) {
        const next = this.next();
        // Kept only where it is needed: writing out the story's state is what takes the time here.
        const at = tell || !next.sure || next.id !== id ? this.mark() : null;
        const text = this.story.Continue()?.trim() ?? "";
        const here = next.sure ? next.id : sceneOf(this.story.state.previousPathString ?? "") || next.id;
        if (here !== id && !first) {
          leave(here, at!);
          break;
        }
        first = false;
        const line = this.readTags(text, this.story.currentTags ?? []);
        this.follow(line);
        if (line.text && !line.silent) this.last = line.text;
        if (line.game || line.clip || (text && !line.silent)) places++;
        if (tell && at) {
          if (line.game) tell({ kind: "game", text, id: line.game.id, at });
          else if (line.clip) tell({ kind: "clip", text: line.silent ? "" : text, id: line.clip, at });
          else if (text && !line.silent) tell({ kind: "line", text, at });
        }
        if (line.ask) this.setName(line.ask.variable, this.nameOf(line.ask.variable) || "Sam");
        if (line.game) {
          games.add(line.game.id);
          // Lost, if the story minds, is a branch of its own.
          if (typeof this.story.variablesState[line.game.variable] === "boolean") {
            this.setResult(line.game, { cleared: false, stars: 0 });
            branches.push({ at: this.mark() });
          }
          this.setResult(line.game, { cleared: true, stars: 3 });
        }
      }
      if (this.story.canContinue || this.story.currentChoices.length === 0) continue;
      const at = this.mark();
      const asked = sceneOf(this.story.currentChoices[0].sourcePath);
      if (asked !== id) {
        leave(asked, at); // a scene that opens on its question
        continue;
      }
      places++;
      const keys = this.story.currentChoices.map((choice) => choice.sourcePath);
      // The same question with some answers used up is not a new place to start.
      if (!offered.some((before) => keys.every((key) => before.includes(key)))) {
        offered.push(keys);
        tell?.({ kind: "choice", text: this.story.currentChoices.map((choice) => choice.text).join("  /  "), at });
      }
      for (let index = keys.length - 1; index >= 0; index--) branches.push({ at, pick: { key: keys[index], index } }); // the first is on top
    }
    return { places, games };
  }

  /**
   * The scene the next line is in. Ink stands where the last line ended, often on a divert to the next scene, so plain
   * diverts are followed. Not sure when the script decides first ("{ won: -> a | -> b }").
   */
  private next(): { id: string; sure: boolean } {
    let at = (this.story.state as unknown as { currentPointer: InkPointer }).currentPointer;
    const step = (container: InkContainer, index: number) => Object.assign(Object.create(Object.getPrototypeOf(at)) as InkPointer, { container, index });
    let sure = false;
    for (let hops = 0; hops < 100 && !at.isNull; hops++) {
      const object = at.Resolve(), { container, index } = at, last = (container?.content.length ?? 0) - 1;
      if (object?.content?.length) at = step(object as InkContainer, 0);
      else if (object?.commandType === BEGIN_TAG) {
        // Tags alone say nothing: "# picture: none" may stand right before the divert.
        const end = container!.content.findIndex((o, i) => i > index && (o as InkObject).commandType === END_TAG);
        if (end === -1 || end >= last) break;
        at = step(container!, end + 1);
      } else if (typeof object?.value === "string" && !object.value.trim() && index < last) at = step(container!, index + 1);
      else if (object && !object.isConditional && !object.hasVariableTarget && !object.pushesToStack && object.targetPointer) at = object.targetPointer;
      else {
        sure = typeof object?.value === "string";
        break;
      }
    }
    return { id: sceneOf(at.path?.toString() ?? ""), sure };
  }

  /** What makes arriving in a scene different: the variables, and where the script goes back to. */
  private situation(at: Checkpoint): { key: string; lit: string[] } {
    // Ink saves only the variables that differ from what the script declares.
    const { variablesState = {}, flows = {} } = JSON.parse(at.ink) as { variablesState?: Record<string, unknown>; flows?: Record<string, { callstack?: unknown }> };
    return {
      // The runtime numbers its threads as it goes; the count says nothing about the place.
      key: JSON.stringify([variablesState, Object.values(flows).map((flow) => flow.callstack)], (name, value: unknown) => (/^thread(Index|Counter)$/.test(name) ? undefined : value)),
      lit: Object.keys(variablesState).filter((name) => PROGRESS.test(name) && variablesState[name] === true),
    };
  }

  /** Nobody is watching. */
  protected render(): number {
    return 0;
  }

  private follow(line: Line): void {
    if (line.music) this.music = line.music.name;
    if (line.ambience) this.ambience = line.ambience.name;
    this.stage(line);
  }

  private mark(): Checkpoint {
    return { ink: this.story.state.toJson(), knot: "", label: this.last, music: this.music, ambience: this.ambience, scene: copy(this.scene) };
  }
}
