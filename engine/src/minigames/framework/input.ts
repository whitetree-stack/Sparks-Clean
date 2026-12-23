// Everything a minigame reads from the player, merged into one state per frame: the gamepad (standard mapping, as
// the Retroid Pocket Flip 2 reports it), the keyboard (for testing on a PC) and the on-screen touch pad (for phones).
//
//   Pad                 Keyboard              What games use it for
//   d-pad / left stick  arrows or WASD        move, steer, aim
//   A                   Space, Enter, J       act: snap, flash, fire
//   B                   Backspace, K          cancel
//   X                   U                     a second action (switch player on a turn card)
//   Y                   I                     easy mode on a turn card
//   L1 / R1             Q / E                 climb hand over hand, swap books
//   L2 / R2             1 / Shift or L        held actions (R2: fire)
//   Start               Escape, P             pause
//
// A press that Android sends both as a key and as a pad button lands in the same merged state, so it counts once.
// Edge on an Xbox may send the controller as keys ("GamepadA", "GamepadDPadUp"...) instead; they land there too.
//
// Buttons go by the letter printed on them. Where each letter sits differs between pads: see FACES.

export type Button = "a" | "b" | "x" | "y" | "l1" | "r1" | "l2" | "r2" | "start" | "up" | "down" | "left" | "right";

const PAD: Record<number, Button> = { 0: "a", 1: "b", 2: "x", 3: "y", 4: "l1", 5: "r1", 6: "l2", 7: "r2", 9: "start", 12: "up", 13: "down", 14: "left", 15: "right" };
const KEYS: Record<string, Button> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "a", Enter: "a", NumpadEnter: "a", KeyJ: "a", Backspace: "b", KeyK: "b", KeyU: "x", KeyI: "y",
  KeyQ: "l1", KeyE: "r1", Digit1: "l2", ShiftLeft: "r2", ShiftRight: "r2", KeyL: "r2", Escape: "start", KeyP: "start",
};
/** Edge's controller keys (Xbox), read by `event.key`. The left stick comes as the d-pad. */
const PAD_KEYS: Record<string, Button> = {
  GamepadA: "a", GamepadB: "b", GamepadX: "x", GamepadY: "y", GamepadLeftShoulder: "l1", GamepadRightShoulder: "r1",
  GamepadLeftTrigger: "l2", GamepadRightTrigger: "r2", GamepadMenu: "start",
  GamepadDPadUp: "up", GamepadDPadDown: "down", GamepadDPadLeft: "left", GamepadDPadRight: "right",
  GamepadLeftThumbstickUp: "up", GamepadLeftThumbstickDown: "down", GamepadLeftThumbstickLeft: "left", GamepadLeftThumbstickRight: "right",
};
const DEAD = 0.22;

export type Spot = "top" | "left" | "right" | "bottom";

/**
 * The letter at each spot of the face-button diamond, for games that lay things out like the pad. The Flip 2 has X at
 * the top and A on the right; an Xbox controller (only the hosted web build is played with one) has Y and B there.
 */
export const FACES: Record<Spot, "a" | "b" | "x" | "y"> = import.meta.env.VITE_SITE
  ? { top: "y", left: "x", right: "b", bottom: "a" }
  : { top: "x", left: "y", right: "a", bottom: "b" };

/** The key shown for each face button on a PC without a pad (one of those in KEYS). */
export const FACE_KEYS = { a: "Space", b: "K", x: "U", y: "I" } as const;

export class Input {
  /** Held this frame. */
  readonly down = new Set<Button>();
  private before = new Set<Button>();
  private keys = new Set<Button>();
  /** Pressed since the last frame, even if already let go: a quick tap still counts once. */
  private latched = new Set<Button>();
  /** The touch pad's buttons and stick, set by the overlay. */
  readonly touch = { buttons: new Set<Button>(), x: 0, y: 0 };
  /** Left stick (or d-pad, keys, touch stick) from -1 to 1, y down. */
  x = 0;
  y = 0;
  /** True once a gamepad has been seen: the cards show pad buttons rather than keys. */
  padSeen = false;
  /** Not polled yet. */
  private fresh = true;

  private onKey = (event: KeyboardEvent, held: boolean) => {
    const button = KEYS[event.code] ?? PAD_KEYS[event.key];
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (held) {
      this.keys.add(button);
      this.latched.add(button);
    } else this.keys.delete(button);
  };
  private keydown = (event: KeyboardEvent) => this.onKey(event, true);
  private keyup = (event: KeyboardEvent) => this.onKey(event, false);
  private blur = () => this.keys.clear();

  constructor() {
    window.addEventListener("keydown", this.keydown, true);
    window.addEventListener("keyup", this.keyup, true);
    window.addEventListener("blur", this.blur);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.keydown, true);
    window.removeEventListener("keyup", this.keyup, true);
    window.removeEventListener("blur", this.blur);
  }

  /** The touch pad presses a button; it counts for at least one frame however quickly it is let go. */
  touchDown(button: Button, on: boolean): void {
    if (on) {
      this.touch.buttons.add(button);
      this.latched.add(button);
    } else this.touch.buttons.delete(button);
  }

  /** Read everything once, at the start of a frame. */
  poll(): void {
    this.before = new Set(this.down);
    this.down.clear();
    for (const button of this.keys) this.down.add(button);
    for (const button of this.touch.buttons) this.down.add(button);
    for (const button of this.latched) this.down.add(button);
    this.latched.clear();
    let sx = 0, sy = 0;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad || !pad.connected) continue;
      this.padSeen = true;
      pad.buttons.forEach((b, i) => {
        if (PAD[i] && (b.pressed || b.value > 0.5)) this.down.add(PAD[i]);
      });
      const [ax = 0, ay = 0] = pad.axes;
      if (Math.hypot(ax, ay) > Math.hypot(sx, sy)) [sx, sy] = [ax, ay];
    }
    if (Math.hypot(this.touch.x, this.touch.y) > Math.hypot(sx, sy)) [sx, sy] = [this.touch.x, this.touch.y];
    const mag = Math.hypot(sx, sy);
    if (mag > DEAD) {
      // Rescaled past the dead zone, so a gentle push is a gentle move.
      const k = Math.min(1, (mag - DEAD) / (1 - DEAD)) / mag;
      this.x = sx * k;
      this.y = sy * k;
      // The stick also works as a d-pad for games that step.
      if (sx < -0.5) this.down.add("left");
      if (sx > 0.5) this.down.add("right");
      if (sy < -0.5) this.down.add("up");
      if (sy > 0.5) this.down.add("down");
    } else {
      this.x = (this.down.has("right") ? 1 : 0) - (this.down.has("left") ? 1 : 0);
      this.y = (this.down.has("down") ? 1 : 0) - (this.down.has("up") ? 1 : 0);
      const m = Math.hypot(this.x, this.y);
      if (m > 1) { this.x /= m; this.y /= m; }
    }
    // A button still held from before the game opened (the A that moved the story on) isn't a new press.
    if (this.fresh) {
      this.fresh = false;
      this.before = new Set(this.down);
    }
  }

  /** Went down this frame. */
  pressed(button: Button): boolean {
    return this.down.has(button) && !this.before.has(button);
  }

  /** Came up this frame. */
  released(button: Button): boolean {
    return !this.down.has(button) && this.before.has(button);
  }

  held(button: Button): boolean {
    return this.down.has(button);
  }
}
