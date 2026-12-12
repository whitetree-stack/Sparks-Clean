// The hand-made gardens of Light Bounce, easiest first. The key to the letters is in lightBounceBoard.ts.
// tools/light-bounce-test.mjs checks each one: it can be solved, it isn't solved already, and its par (fewest turns).

export interface Garden {
  name: string;
  rows: string[];
  /** Said on the turn card. */
  goal: string;
}

export const GARDENS: Garden[] = [
  {
    name: "The First Bed",
    goal: "Turn the prism so the sunbeam reaches the frozen flower. A flower in bloom bends the light too!",
    rows: [
      ">.../....",
      ".........",
      ".........",
      "....g...f",
    ],
  },
  {
    name: "The Fern Walk",
    goal: "Two prisms this time. Follow the beam and turn each one.",
    rows: [
      ">../.....",
      ".........",
      "...\\../..",
      ".........",
      ".g....f..",
    ],
  },
  {
    name: "The Planters",
    goal: "Planters stop the light. Find a way around them.",
    rows: [
      ">..../..#",
      ".#.......",
      "..#......",
      "\\..../..f",
      ".......#.",
      "g...#....",
    ],
  },
  {
    name: "The Frozen Path",
    goal: "Ice blocks the way, but sunlight melts it. Shine on the ice first.",
    rows: [
      "v....#...",
      ".........",
      "/...i../.",
      ".........",
      "#..g...f.",
      ".........",
    ],
  },
  {
    name: "The Lily Ring",
    goal: "Bloomed flowers are prisms you can turn. Use them to reach the rest.",
    rows: [
      "...v.....",
      ".........",
      "f..g.../.",
      ".........",
      ".f.....g.",
      ".........",
    ],
  },
  {
    name: "The Rose Arbour",
    goal: "Rose flowers wake only in rose light. Send the beam through the rose glass.",
    rows: [
      ">./......",
      "..P......",
      "g./...q..",
      ".........",
      ".........",
      "......p..",
    ],
  },
  {
    name: "Two Suns",
    goal: "Two sunbeams, rose and bluebell flowers. Each needs its own colour.",
    rows: [
      ">.C../...",
      ".........",
      "....id...",
      "#........",
      "....\\.P.<",
      ".q..\\....",
    ],
  },
  {
    name: "The Heart of the Garden",
    goal: "Every trick at once: ice, glass, two suns and a ring of flowers.",
    rows: [
      "v....f..v",
      ".........",
      "/..i.\\..P",
      ".........",
      ".....Cq.\\",
      "...#.....",
      "...d.\\g..",
    ],
  },
];
