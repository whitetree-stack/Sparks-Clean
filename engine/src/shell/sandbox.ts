// The dev page's promise: nothing done after a jump is kept. Once this is on, everything the game would write (saves,
// settings, stars, best times) stays in memory (storage.ts) until the page is loaded again, which is how dev mode is
// left. Reads still find what is really there, so real saves can be loaded and looked at.

export const sandbox = { on: false };
