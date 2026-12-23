// Gamepad input, for handhelds such as the Retroid Pocket. Reads the standard gamepad mapping and turns buttons into
// the same actions the keyboard has. Polled once a frame; a held direction repeats like a held key.
//
//   D-pad / left stick   move between buttons (left/right also nudge a volume slider); up from the text reaches the
//                        reading bar (Auto, Skip, Hide, Log, Menu)
//   A                    press the focused button, else go on to the next line
//   B                    close the open panel or menu
//   Start                open or close the menu
//   X                    auto-play on or off
//   Y                    hide the interface
//   L1                   history
//   R1                   skip read text on or off
//   R2 (held)            skip read text while held
//
// Android sends the d-pad (and sometimes A and B) as key presses as well as gamepad buttons. A press that arrives
// both ways within a moment is only acted on once: see `fromKeyboard`.
//
// Edge on an Xbox may hand the controller to the page as keys named "GamepadA", "GamepadDPadUp" and so on instead of
// through the Gamepad API. Those keys are read as the same actions, but only while no gamepad shows up in the API, so
// a press never counts twice: see `padKeyAction`.

export type PadAction =
  | "up" | "down" | "left" | "right"
  | "confirm" | "back" | "menu" | "auto" | "hide" | "history" | "skip"
  | "skipHoldStart" | "skipHoldEnd";

/** Standard-mapping button index -> action. */
const BUTTONS: Record<number, PadAction> = {
  0: "confirm", 1: "back", 2: "auto", 3: "hide", 4: "history", 5: "skip", 9: "menu",
  12: "up", 13: "down", 14: "left", 15: "right",
};
const HOLD_SKIP = 7;
/** An Xbox controller's gamepad id (by name, XInput, or Microsoft's USB vendor id). */
const XBOX = /xbox|xinput|045e/i;
const DIRECTIONS = new Set<PadAction>(["up", "down", "left", "right"]);
const STICK_DEADZONE = 0.55;
const REPEAT_DELAY_MS = 380;
const REPEAT_EVERY_MS = 110;
/** A key press and a pad press for the same thing this close together are one press. */
const SAME_PRESS_MS = 150;

/** The keyboard key that Android may also send for an action. */
const KEY_FOR: Partial<Record<PadAction, string>> = {
  up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", confirm: "Enter", back: "Escape",
};

/** Edge's names for controller keys (Xbox), by action. The left stick arrives as the d-pad's keys' twins. */
const PAD_KEYS: Record<string, PadAction> = {
  GamepadA: "confirm", GamepadB: "back", GamepadX: "auto", GamepadY: "hide",
  GamepadLeftShoulder: "history", GamepadRightShoulder: "skip", GamepadMenu: "menu",
  GamepadDPadUp: "up", GamepadDPadDown: "down", GamepadDPadLeft: "left", GamepadDPadRight: "right",
  GamepadLeftThumbstickUp: "up", GamepadLeftThumbstickDown: "down",
  GamepadLeftThumbstickLeft: "left", GamepadLeftThumbstickRight: "right",
};

/** True when the Gamepad API can see a controller: then its keys are echoes and are ignored. */
export function padConnected(): boolean {
  for (const pad of navigator.getGamepads?.() ?? []) if (pad?.connected) return true;
  return false;
}

/**
 * The action a controller key stands for, when the controller only reaches the page as keys (Edge on an Xbox may do
 * this). Null for any other key, or when the Gamepad API already reports the controller.
 */
export function padKeyAction(event: KeyboardEvent): PadAction | null {
  const action = PAD_KEYS[event.key];
  if (!action || padConnected()) return null;
  document.documentElement.classList.add("pad", "xbox"); // only Edge on an Xbox sends the controller as keys
  return action;
}

const lastPad = new Map<string, number>();
const lastKey = new Map<string, number>();

/**
 * Call for every keydown before acting on it. Returns false when the same press already came in from the gamepad, so
 * the key should be ignored.
 */
export function fromKeyboard(event: KeyboardEvent): boolean {
  const now = performance.now();
  if (!event.isTrusted) return true;
  lastKey.set(event.key, now);
  return now - (lastPad.get(event.key) ?? -Infinity) > SAME_PRESS_MS;
}

/** Start reading gamepads; `act` is called once per press (and on repeat for held directions). */
export function watchGamepads(act: (action: PadAction) => void): void {
  const held = new Map<PadAction, number>(); // action -> when it next repeats
  let skipHeld = false;

  const fire = (action: PadAction, now: number) => {
    const key = KEY_FOR[action];
    if (key) {
      if (now - (lastKey.get(key) ?? -Infinity) <= SAME_PRESS_MS) return; // Android already sent it as a key
      lastPad.set(key, now);
    }
    document.documentElement.classList.add("pad");
    act(action);
  };

  const poll = (now: number) => {
    const pads = navigator.getGamepads?.() ?? [];
    const down = new Set<PadAction>();
    let skipNow = false;
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      pad.buttons.forEach((button, index) => {
        if (button.pressed && BUTTONS[index]) down.add(BUTTONS[index]);
      });
      // Button names on screen follow the pad in hand: LB/RB on an Xbox controller, L1/R1 on a handheld.
      if (pad.buttons.some((b) => b.pressed)) document.documentElement.classList.toggle("xbox", XBOX.test(pad.id));
      if (pad.buttons[HOLD_SKIP]?.pressed) skipNow = true;
      const [x = 0, y = 0] = pad.axes;
      if (y < -STICK_DEADZONE) down.add("up");
      if (y > STICK_DEADZONE) down.add("down");
      if (x < -STICK_DEADZONE) down.add("left");
      if (x > STICK_DEADZONE) down.add("right");
    }

    for (const action of down) {
      const repeatAt = held.get(action);
      if (repeatAt === undefined) {
        held.set(action, now + REPEAT_DELAY_MS);
        fire(action, now);
      } else if (DIRECTIONS.has(action) && now >= repeatAt) {
        held.set(action, now + REPEAT_EVERY_MS);
        fire(action, now);
      }
    }
    for (const action of held.keys()) if (!down.has(action)) held.delete(action);

    if (skipNow !== skipHeld) {
      skipHeld = skipNow;
      act(skipNow ? "skipHoldStart" : "skipHoldEnd");
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);

  // A touch or click means the pad is put down for now: stop drawing its focus ring.
  window.addEventListener("pointerdown", () => document.documentElement.classList.remove("pad"));
}
