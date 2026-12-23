/** The game's name and tuning knobs. Change a value, save, and the page reloads. */
export const config = {
  /** Shown on the title screen. */
  title: "Sparks of the Beacon",

  /** A clip that loops, without sound, on the title screen: "<folder>/<name>" under assets/clips, or "" for none. */
  titleClip: "story/title_loop",
  /** The picture under it, by its name under assets/images ("pictures/title"), or "" for none: seen until the clip's
   * first frame is ready, or all along if the clip is missing. Best a still of the clip, so the change doesn't show. */
  titleImage: "pictures/title",
  /** The game's name as lettered art (see-through), shown on the title page in place of the typed name; "" or a
   * missing picture falls back to `title` set in the theme's --fancy font. Ryan's lockup is in SwashingtonJF, an
   * Adobe Fonts face that can't be bundled, so it comes in as a picture. */
  titleLogo: "pictures/title_logo",
  /** Music for the title screen, by its name under assets/audio/music, or "" for none. */
  titleMusic: "title",
  /** Music on the Minigames page, by its name under assets/audio/music, or "" for none. A game names its own track. */
  arcadeMusic: "arcade",

  /** The ink variable that holds the player's own name; it sits on a tab above the choices. "" for no tab (the heroes are Tristan and Henry). */
  playerVariable: "",

  /** The outfit a character wears until the story says otherwise ("# wear: pip raincoat"). */
  defaultOutfit: "everyday",
  /** The face a character has when a line gives none. */
  defaultFace: "neutral",
  /** The time of day until the story sets one ("# time: evening"). A room's picture is rooms/<room>_<time>, else rooms/<room>. */
  defaultTime: "day",

  /** A change of place or time of day: the picture fades to black and the next one fades up, this long in all. */
  sceneFadeMs: 1200,
  /** Another picture of the same place: the new one dissolves in over the old. */
  shotDissolveMs: 500,

  /**
   * A still changing face or pose is swapped for the new picture in one frame, never two at once (Ryan 2026-12-22: they
   * showed on top of each other), and takes this long to settle into it with a small give at the knees. 0 for none.
   */
  spriteSettleMs: 260,
  /**
   * Who is drawn as a figure (whole-body stances with a head per feeling, src/ui/figures.ts) where they have one; everyone
   * else is drawn from still sprites, one picture per face. Ryan 2026-12-16: the boys keep their figures.
   */
  figures: ["tristan", "henry"] as string[],
  /**
   * Swap in the open-mouth pictures (_talk) in time with the voice. Off (Ryan 2026-12-22, "looks awful"): faces hold
   * still while someone speaks. The generated mouths don't match their faces well enough, and some smear them.
   */
  talkingMouths: false,
  /**
   * A still looks down (its <face>_down sprite) at whoever it faces when they are shorter than this part of its own
   * height (story/cast.json), the way the figures lower their eyes.
   */
  lookDownBelow: 0.9,
  /**
   * The stills whose _down picture may be used: those where only the eyes moved. The others were drawn with a bigger
   * or bent head, which jumps when the two swap. To add one, overlay it on its still: the heads' outlines must match.
   */
  lookDown: [
    "kayla_everyday_annoyed", "kayla_everyday_cheering", "kayla_everyday_neutral", "kayla_everyday_presenting",
    "kayla_everyday_shrug", "kayla_everyday_surprised", "kayla_everyday_waving",
    "gmom_everyday_presenting", "gmom_everyday_shrug", "gmom_everyday_waving",
  ] as string[],
  /**
   * The stills with an open, upturned hand, for an object held out ("# item: kite mo held"): the middle of the palm, in
   * the picture's own pixels (1350 x 1580). Measure again when a picture is made again.
   */
  hands: {
    kayla_everyday_presenting: [1032, 494],
    kayla_everyday_presenting_down: [1032, 490],
  } as Record<string, [number, number]>,
  /**
   * How an object sits in a hand: its height in those same pixels, and how far down it the hand is (0 its top, 1 its
   * bottom). hangs: it dangles by its strap, behind the fingers. One not listed rests on the palm at the default size.
   */
  holds: {
    default: { tall: 170, grip: 0.95 },
    pouch: { tall: 200, grip: 0.83 },
    lantern: { tall: 370, grip: 0.07, hangs: true },
  } as Record<string, { tall: number; grip: number; hangs?: boolean }>,
  /** How tall a character stands, in picture heights. 0.68 leaves the tallest grown-up some headroom; about 1.9 frames from the waist up. */
  spriteSize: 0.68,
  /** Where the feet stand, as a fraction of the picture's height from the top. Past 1 the legs run off the bottom. */
  spriteFloor: 0.97,
  /**
   * How big people are in each room, next to spriteSize, so they fit the room's own scale: a giant gate or a vast hall
   * makes them smaller. Someone smaller stands further back, so their feet move up the picture by spriteRise for each
   * whole step down in scale. A room not listed is 1. Keyed by the room's name in "# room:".
   */
  roomScale: {
    bedroom: 0.8,
    realm_vista: 0.78,
    realm_closeup: 0.78,
    realm_cliff: 0.78,
    library_outside: 0.72,
    library_inside: 0.78,
    crossroads: 0.78,
    valley_edge: 0.78,
    valley: 0.8,
    valley_canopy: 0.78,
    valley_canopy_dark: 0.78,
    conservatory_outside: 0.72,
    conservatory_outside_dark: 0.72,
    conservatory_inside: 0.8,
    conservatory_inside_dark: 0.8,
    clocktower_outside: 0.72,
    clocktower_hall: 0.85,
    clocktower_inside: 0.75,
    skybridge_outside: 0.78,
    skybridge: 0.82,
    living_room: 0.85,
  } as Record<string, number>,
  spriteRise: 0.35,
  /**
   * Rooms seen up close: the ending's doorway. People there wear their close-up sprites (closeUpOutfits), stand hips
   * up in the frame at true sizes, look out at the player (never mirrored) and step forward as they come in.
   * size and floor work like spriteSize and spriteFloor for a whole figure; the floor is far below the picture.
   * span is how much of the width a full row may use, from the middle of the first person to the middle of the last.
   */
  closeRooms: {
    bedroom_door: { size: 1.2, floor: 1.625, span: 0.66 },
    bedroom_window: { size: 1.45, floor: 1.8, span: 0.66 },
  } as Record<string, { size: number; floor: number; span: number }>,
  /** Outfits drawn from the head to the knees rather than head to foot (tools/closeups.json). */
  closeUpOutfits: ["home"] as string[],
  /** Someone too small for that framing comes nearer, in front of everyone: where across the picture (the middle when alone), then size and floor as above. */
  closeInFront: {
    logan: { x: 0.36, size: 1.05, floor: 1.435 },
  } as Record<string, { x: number; size: number; floor: number }>,
  /**
   * A little life in each place, drawn over the picture (src/ui/effects.ts): dust, fireflies, glints, motes, pages,
   * snow or embers, optionally with a colour ("dust blue"). Keyed by "<room>_<time>" or the room; a room not listed has
   * none, and nor does a full picture.
   */
  roomLife: {
    bedroom_night: "dust blue",
    bedroom: "dust",
    realm_vista: "motes",
    realm_closeup: "motes",
    realm_cliff: "motes",
    library_outside: "motes",
    library_inside: "pages",
    crossroads: "motes",
    valley_edge: "fireflies",
    valley: "fireflies",
    valley_canopy: "fireflies",
    conservatory_outside: "glints",
    conservatory_outside_dark: "glints blue",
    conservatory_inside: "glints",
    conservatory_inside_dark: "glints blue",
    clocktower_outside: "dust",
    clocktower_hall: "dust",
    clocktower_inside: "embers",
    skybridge_outside: "motes",
    skybridge: "motes silver",
    living_room: "dust",
  } as Record<string, string>,
  /** The camera drifts slowly over each picture (a few percent, over half a minute), as if held by hand. */
  cameraDrift: true,
  /** How far sprites take on the room picture's colour and brightness: 0 as drawn, 1 fully. */
  spriteTint: 0.25,

  /** Video elements kept alive. About 5 on a PC; try 2 or 3 on a phone. */
  poolSize: 3,
  /** A clip coming up over the picture. */
  dissolveMs: 250,
  /** Audio crossfade at a hard cut. */
  audioFadeMs: 30,
  /** Volume of the clips' own audio, 0 to 1. */
  clipVolume: 1,
  /** Seconds for the music to change, and to fade to silence. */
  musicFade: { change: 2, toSilence: 0.8 },
};

export type Config = typeof config;
