// Crystal Song's verses: the story's five, then 25 more for the Minigames page. Half of those are made up afresh each
// time, like the story's; the others are real songs that children know, picked because their first lines need only four
// notes. All the songs are old ones that belong to everybody.

/** One note of a tune: one crystal, or two at once (a chord); long notes are held. Crystals count bottom, right, left, top. */
export interface Note {
  k: number[];
  long: boolean;
  /** A breath after it, where the line of a song ends. */
  rest?: boolean;
}

export interface Verse {
  goal: string;
  /** Notes in the first round's tune and the last's: each round adds one (or `grow`). */
  from: number;
  to: number;
  grow?: number;
  /** Seconds per beat when the crystals sing. */
  beat: number;
  /** Long notes and two-crystal chords per tune, once the tune is long enough. */
  held: number;
  chords: number;
  /** The long notes and chords can come anywhere, not just in the part the first round plays. */
  spread?: boolean;
  /** What the bottom, left, right and top crystals sing, low to high, in steps of the chime scale (0 is C, then D E G A, C again). */
  tuning?: [number, number, number, number];
  /** A real song: a letter for each crystal (a bottom, x left, b right, y top, whatever the pad calls them), "~" for a long note, "-" for a breath; and how many notes each round plays. */
  song?: { notes: string; rounds: number[] };
}

const LETTERS = "abxy";

/** Read a song's notes. */
export function readSong(notes: string): Note[] {
  return notes.split(" ").map((n) => {
    const [, keys, long, rest] = /^([abxy]{1,2})(~?)(-?)$/.exec(n) ?? [];
    if (!keys) throw new Error(`Not a note: "${n}"`);
    return { k: [...keys].map((c) => LETTERS.indexOf(c)), long: !!long, rest: !!rest };
  });
}

/** How many notes each round plays. */
export function roundsOf(v: Verse): number[] {
  if (v.song) return v.song.rounds;
  const out: number[] = [];
  for (let n = v.from; n < v.to; n += v.grow ?? 1) out.push(n);
  return [...out, v.to];
}

export const VERSES: Verse[] = [
  { goal: "Listen to the crystals, then sing their tune back. Each crystal sits where its button is on the pad, and wears its letter.", from: 3, to: 5, beat: 0.62, held: 0, chords: 0 },
  { goal: "Longer tunes. Every tune you sing back grows by one note.", from: 4, to: 6, beat: 0.56, held: 0, chords: 0 },
  { goal: "Some notes are long! Hold the button until the ring fills.", from: 3, to: 6, beat: 0.56, held: 1, chords: 0 },
  { goal: "Some notes are two crystals at once. Press both together.", from: 4, to: 6, beat: 0.52, held: 0, chords: 1 },
  { goal: "The whole song: long notes, two-at-once notes, and faster.", from: 5, to: 7, beat: 0.48, held: 1, chords: 1 },
];

/** The story sings these; the Minigames page goes on to the rest. */
export const STORY_VERSES = VERSES.length;

/** A real song. The notes on offer: C D E G unless `tuning` says otherwise. */
const song = (goal: string, beat: number, notes: string, rounds: number[], tuning: Verse["tuning"] = [0, 1, 2, 3]): Verse => {
  const read = readSong(notes);
  return { goal, beat, from: rounds[0], to: read.length, held: read.filter((n) => n.long).length, chords: 0, tuning, song: { notes, rounds } };
};
/** C E G A, for the songs that skip about. */
const SKIP: Verse["tuning"] = [0, 2, 3, 4];
/** G below, then C D E. */
const LOW: Verse["tuning"] = [-2, 0, 1, 2];

VERSES.push(
  song("The crystals know a real song! Twinkle, Twinkle, Little Star.", 0.5, "a a b b y y b~", [3, 5, 7], SKIP),
  { goal: "Deep, sleepy bells. They sing slowly tonight.", from: 4, to: 7, beat: 0.64, held: 0, chords: 0, tuning: [-5, -3, -2, 0] },
  song("Jingle Bells! Sing it all the way.", 0.44, "b b b- b b b- b y a x b~", [3, 6, 11]),
  { goal: "Quick little bells, high up in the frost.", from: 4, to: 7, beat: 0.42, held: 0, chords: 0, tuning: [5, 6, 7, 9] },
  song("Old MacDonald had a farm…", 0.48, "b b b a x x a~", [3, 5, 7], [-2, -1, 0, 1]),
  { goal: "Hold on! There are two long notes in this one.", from: 5, to: 7, beat: 0.52, held: 2, chords: 0 },
  song("Up on the housetop, the reindeer pause!", 0.46, "b b y b x- a x b~", [3, 5, 8], SKIP),
  { goal: "Two pairs to press together. Listen for the big notes.", from: 5, to: 7, beat: 0.52, held: 0, chords: 2, tuning: [0, 2, 3, 5] },
  song("Silent Night. Nice and slow, and hold the long notes.", 0.6, "b y b x~- b y b x~", [4, 8], SKIP),
  { goal: "This tune grows by two notes every time!", from: 3, to: 7, grow: 2, beat: 0.5, held: 0, chords: 0 },
  song("Charge! Six notes, as quick as a trumpet.", 0.32, "a x b y- b y~", [3, 4, 6], [-2, 0, 2, 3]),
  song("Au clair de la lune: a French song, for Aunt Kayla.", 0.46, "a a a x b- x- a b x x a~", [4, 6, 11]),
  { goal: "A long one and a double one, faster now.", from: 5, to: 7, beat: 0.44, held: 1, chords: 1, spread: true, tuning: [-1, 0, 1, 3] },
  song("A campfire song: Kumbaya. Everybody join in!", 0.5, "a x b b b- y y b~", [3, 5, 8], SKIP),
  { goal: "Mountain bells! Two at once, over and over.", from: 5, to: 7, beat: 0.5, held: 0, chords: 3, spread: true, tuning: [-2, 0, 2, 3] },
  song("Jolly old Saint Nicholas, lean your ear this way!", 0.44, "b b b b x x x- a a a a b~", [4, 7, 12]),
  { goal: "Quick as a squirrel! Catch the whole tune.", from: 5, to: 8, beat: 0.36, held: 0, chords: 0 },
  song("The Clocktower's bells, ringing half past.", 0.56, "x y b a~- x b y x~", [4, 8], LOW),
  { goal: "Sing and hold: three long notes in one tune.", from: 5, to: 8, beat: 0.46, held: 3, chords: 0, spread: true, tuning: [0, 1, 3, 4] },
  song("Mary Had a Little Lamb.", 0.44, "b x a x b b b- x x x- b y y~", [7, 10, 13]),
  song("Rain, rain, go away! Come again another day.", 0.48, "b x b b x- b b x y b b x~", [5, 8, 12], SKIP),
  { goal: "It grows by two, and it's in a hurry.", from: 4, to: 8, grow: 2, beat: 0.4, held: 0, chords: 1, spread: true },
  song("Auld Lang Syne, to ring in the New Year.", 0.5, "a x x x y- b x b~", [3, 5, 8], LOW),
  { goal: "Long notes, double notes and quick ones, all mixed up.", from: 5, to: 8, beat: 0.4, held: 2, chords: 2, spread: true, tuning: [-2, 0, 1, 3] },
  { goal: "The crystals' greatest song. Nine notes, for a true Songkeeper!", from: 6, to: 9, beat: 0.42, held: 2, chords: 2, spread: true },
);
