// A room's moving picture: a silent video that loops over the room's still ("rooms/<room>" under assets/clips).
//
// The still is always there underneath, so a loop that is missing, slow to load or won't play costs nothing.

/** Fades the video in once it has a frame to show, and holds it while `playing` is false or the game is out of sight. */
export function loop(el: HTMLVideoElement, playing: boolean) {
  let on = playing;
  const shown = () => (el.style.opacity = "1");
  // Any earlier and an empty video box would cover the still.
  if ("requestVideoFrameCallback" in el) el.requestVideoFrameCallback(shown);
  else (el as HTMLVideoElement).addEventListener("timeupdate", shown, { once: true });

  const run = () => {
    if (on && !document.hidden) void el.play().catch(() => {});
    else el.pause();
  };
  document.addEventListener("visibilitychange", run);
  run();

  return {
    update(now: boolean) {
      on = now;
      run();
    },
    destroy() {
      document.removeEventListener("visibilitychange", run);
      // Lets go of the decoder at once; a handheld has only a few.
      el.pause();
      el.removeAttribute("src");
      el.load();
    },
  };
}
