package com.whitetree.sparks.lock;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.bluetooth.BluetoothAdapter;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.media.AudioManager;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.GridLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.function.IntConsumer;
import java.util.function.IntSupplier;

/**
 * The home screen of the locked device. It starts the game straight away at power-on and whenever the game stops.
 * The Home button brings up a small panel (keep playing, brightness, sound, battery). Holding L1 and R1 there, or a
 * finger on the title, asks for the grown-ups' PIN. While the lock is off, the app's icon opens the setup instead.
 */
public class HomeActivity extends Activity {
    private static final long HOLD = 3000;
    /**
     * Just after power-on Android applies its theme and rebuilds every open screen, twice, which would restart the game
     * in its first seconds. So the title stays up until this long has passed without a rebuild (each one starts it over).
     */
    private static final long SETTLE = 9000, JUST_STARTED = 120_000;
    private static final long RETRY = 4000, SLOW_RETRY = 15_000;
    private static final int GOLD = 0xffe8c27a, CREAM = 0xfff4ead2, DIM = 0xffa9a4b8;

    private enum Screen { NONE, PANEL, PIN, GROWN_UPS, SETUP }

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable openPin = () -> askPin("Grown-ups: type the PIN", this::checkPin);
    private final Runnable play = this::play;
    private Screen screen = Screen.NONE;
    private boolean l1, r1;
    /** Quick returns from the game in a row: after three there is a longer pause, so a broken game can't flicker. */
    private int quickReturns;
    private long launchedAt;
    /** The panel is up because the game stopped, not because Home was pressed: the game is to be tried again. */
    private boolean stopped;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setBackgroundDrawable(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {0xff0f1430, 0xff2a2350}));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // The Home button, pressed in the game.
        if (Lock.isOn(this) && intent.hasCategory(Intent.CATEGORY_HOME) && screen == Screen.NONE && launchedAt > 0) panel(null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        immersive();
        if (!Lock.isOn(this)) {
            if (screen != Screen.PIN) setup();
            return;
        }
        if (getSystemService(ActivityManager.class).getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_NONE) startLockTask();
        if (screen == Screen.SETUP) screen = Screen.NONE;
        if (screen != Screen.NONE) { // the lid was closed and opened on one of our screens, or Home was pressed there
            if (screen == Screen.PANEL && stopped) handler.postDelayed(play, RETRY); // onPause cancelled the last try
            return;
        }
        if (launchedAt == 0 && SystemClock.elapsedRealtime() < JUST_STARTED) {
            show(page("Sparks of the Beacon"), null);
            handler.removeCallbacks(play);
            handler.postDelayed(play, SETTLE);
            return;
        }
        quickReturns = launchedAt > 0 && SystemClock.elapsedRealtime() - launchedAt < 20_000 ? quickReturns + 1 : 0;
        if (quickReturns >= 3) {
            panel("The game stopped. Let's try again!");
            handler.postDelayed(play, SLOW_RETRY);
        } else play();
    }

    @Override
    protected void onPause() {
        l1 = r1 = false;
        handler.removeCallbacks(openPin);
        handler.removeCallbacks(play);
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        // The game came up over the panel some other way than "Keep playing" (over adb): next time, start afresh.
        if (screen == Screen.PANEL && getSystemService(PowerManager.class).isInteractive()) screen = Screen.NONE;
    }

    /**
     * Starts the game, and tries again every few seconds for as long as this screen is still in front: while the game is
     * being updated it can't be started, and nothing else would open it afterwards.
     */
    private void play() {
        screen = Screen.NONE;
        launchedAt = SystemClock.elapsedRealtime();
        handler.removeCallbacks(play);
        handler.postDelayed(play, RETRY); // onPause, when the game comes up, cancels it
        Intent game = getPackageManager().getLaunchIntentForPackage(Lock.GAME);
        if (game != null) {
            setContentView(new View(this));
            try {
                startActivity(game, ActivityOptions.makeBasic().setLockTaskEnabled(true).toBundle());
                return;
            } catch (RuntimeException e) {
                Log.w("SparksLock", "The game can't start yet", e);
            }
        }
        LinearLayout page = page("Sparks of the Beacon");
        page.addView(text("Just a moment\u2026", 18, CREAM));
        show(page, null);
    }

    // ---- Screens ----

    private void panel(String note) {
        screen = Screen.PANEL;
        stopped = note != null;
        quickReturns = 0;
        LinearLayout page = page("Sparks of the Beacon");
        if (note != null) page.addView(text(note, 18, CREAM));
        Button play = button("Keep playing", this::play);
        page.addView(play);
        AudioManager audio = getSystemService(AudioManager.class);
        int loudest = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        page.addView(slider("Brightness", () -> levelOf(Lock.brightness(this)), v -> Lock.setBrightness(this, brightnessAt(v))));
        page.addView(slider("Sound", () -> Math.round(10f * audio.getStreamVolume(AudioManager.STREAM_MUSIC) / loudest),
            v -> audio.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(v * loudest / 10f), 0)));
        page.addView(text(batteryLine(), 16, DIM));
        page.addView(text("To turn it off, hold the power button.", 16, DIM));
        show(page, play);
    }

    private void askPin(String title, java.util.function.Consumer<String> done) {
        screen = Screen.PIN;
        LinearLayout page = page(title);
        TextView dots = text("", 30, CREAM);
        StringBuilder typed = new StringBuilder();
        page.addView(dots);
        GridLayout keys = new GridLayout(this);
        keys.setColumnCount(3);
        View first = null;
        for (String k : new String[] {"1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "OK"}) {
            Button b = button(k, () -> {
                if (k.equals("OK")) done.accept(typed.toString());
                else if (k.equals("Clear")) typed.setLength(0);
                else if (typed.length() < Pin.MAX) typed.append(k);
                dots.setText("\u25CF ".repeat(typed.length()).trim());
            });
            GridLayout.LayoutParams p = new GridLayout.LayoutParams();
            p.width = dp(110);
            p.height = dp(48);
            p.setMargins(dp(4), dp(3), dp(4), dp(3));
            keys.addView(b, p);
            if (k.equals("5")) first = b;
        }
        page.addView(keys, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        show(page, first);
    }

    private void checkPin(String pin) {
        if (Pin.check(this, pin)) {
            grownUps();
            return;
        }
        long wait = Pin.waitLeft(this);
        askPin(wait > 0 ? "Too many tries. Wait " + (wait + 59_999) / 60_000 + " min." : "That isn't it. Try again.", this::checkPin);
    }

    private void choosePin(Runnable then) {
        askPin("Choose a PIN (4 to 8 digits)", pin -> {
            if (pin.length() < Pin.MIN) choosePin(then);
            else askPin("Type it once more", again -> {
                if (!again.equals(pin)) choosePin(then);
                else {
                    Pin.set(this, pin);
                    then.run();
                }
            });
        });
    }

    private void grownUps() {
        screen = Screen.GROWN_UPS;
        LinearLayout page = page("For grown-ups");
        Button back = button("Back to the game", this::play);
        page.addView(back);
        page.addView(bluetoothButton());
        page.addView(button("Unlock the device", () -> {
            Lock.off(this);
            startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        }));
        page.addView(button("Change the PIN", () -> choosePin(this::grownUps)));
        page.addView(text("Turning Bluetooth off disconnects headphones and wireless controllers.\n"
            + "Unlocking brings back Settings, Wi-Fi and the other apps. To lock again, open Sparks Lock.", 16, DIM));
        show(page, back);
    }

    /** The way to let go of paired headphones, or to have them (or a controller) back, without unlocking. */
    private Button bluetoothButton() {
        Runnable[] refresh = {null};
        Button b = button("", () -> {
            int state = Lock.bluetoothState(this);
            if (state != BluetoothAdapter.STATE_ON && state != BluetoothAdapter.STATE_OFF) return; // still switching
            Lock.bluetooth(this, state == BluetoothAdapter.STATE_OFF);
            handler.postDelayed(refresh[0], 300);
        });
        refresh[0] = () -> {
            int state = Lock.bluetoothState(this);
            boolean settled = state == BluetoothAdapter.STATE_ON || state == BluetoothAdapter.STATE_OFF;
            b.setText(!settled ? "Bluetooth: one moment\u2026" : state == BluetoothAdapter.STATE_ON ? "Turn Bluetooth off" : "Turn Bluetooth on");
            handler.removeCallbacks(refresh[0]);
            if (b.isAttachedToWindow()) handler.postDelayed(refresh[0], 500); // it can also change by itself
        };
        refresh[0].run();
        b.post(refresh[0]);
        return b;
    }

    private void setup() {
        screen = Screen.SETUP;
        LinearLayout page = page("Sparks Lock");
        View first = null;
        if (!Lock.isOwner(this)) {
            page.addView(text("Not set up yet. Connect the device to the computer and run:\nnpm run flip-lock -- setup", 18, CREAM));
        } else if (!Lock.gameInstalled(this)) {
            page.addView(text("Install the game first.", 18, CREAM));
        } else {
            page.addView(text("Locks this device to the game: no other apps, no Settings, no Wi-Fi.\n"
                + "To get back in: press Home in the game, hold L1 and R1 for 3 seconds, and type the PIN.", 18, CREAM));
            Runnable lock = () -> {
                Lock.on(this);
                screen = Screen.NONE;
                Lock.goHome(this);
                finish();
            };
            page.addView(first = button("Lock to the game", Pin.isSet(this) ? lock : () -> choosePin(lock)));
            if (Pin.isSet(this)) page.addView(button("Change the PIN", () -> choosePin(this::setup)));
            page.addView(button("Remove the lock for good", () -> {
                Lock.remove(this);
                setup();
            }));
        }
        show(page, first);
    }

    // ---- Buttons and touch ----

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        switch (e.getKeyCode()) {
            case KeyEvent.KEYCODE_BUTTON_L1:
            case KeyEvent.KEYCODE_BUTTON_R1:
                if (e.getKeyCode() == KeyEvent.KEYCODE_BUTTON_L1) l1 = down;
                else r1 = down;
                if (e.getRepeatCount() == 0) {
                    handler.removeCallbacks(openPin);
                    if (l1 && r1 && screen == Screen.PANEL) handler.postDelayed(openPin, HOLD);
                }
                return true;
            case KeyEvent.KEYCODE_BUTTON_A:
                if (down && e.getRepeatCount() == 0 && getCurrentFocus() != null) getCurrentFocus().performClick();
                return true;
            case KeyEvent.KEYCODE_BUTTON_B:
            case KeyEvent.KEYCODE_BACK:
                if (!down) back();
                return true;
            default:
                return super.dispatchKeyEvent(e);
        }
    }

    private void back() {
        if (Lock.isOn(this)) play();
        else if (screen == Screen.PIN) setup();
        else finish();
    }

    // ---- Drawing ----

    private LinearLayout page(String title) {
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER);
        page.setPadding(dp(32), dp(12), dp(32), dp(12));
        TextView heading = text(title, 28, GOLD);
        heading.setTypeface(Typeface.SERIF, Typeface.BOLD);
        heading.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN && screen == Screen.PANEL) handler.postDelayed(openPin, HOLD);
            if (e.getAction() == MotionEvent.ACTION_UP || e.getAction() == MotionEvent.ACTION_CANCEL) handler.removeCallbacks(openPin);
            return true;
        });
        page.addView(heading);
        return page;
    }

    private void show(View page, View focus) {
        if (screen != Screen.NONE) handler.removeCallbacks(play);
        setContentView(page);
        immersive();
        if (focus != null) focus.post(focus::requestFocus);
    }

    private TextView text(String s, int size, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setTypeface(Typeface.SERIF);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(5), 0, dp(5));
        return t;
    }

    private Button button(String label, Runnable action) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(20);
        b.setTextColor(CREAM);
        b.setTypeface(Typeface.SERIF);
        b.setFocusableInTouchMode(true); // the d-pad's place stays visible after a touch
        b.setDefaultFocusHighlightEnabled(false);
        StateListDrawable back = new StateListDrawable();
        back.addState(new int[] {android.R.attr.state_focused}, plate(0xff5a4a8c, GOLD));
        back.addState(new int[0], plate(0xff2b2650, 0xff5d5680));
        b.setBackground(back);
        b.setOnClickListener(v -> action.run());
        // A touch only takes the focus the first time round; act on it straight away instead.
        b.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) v.requestFocus();
            else if (e.getAction() == MotionEvent.ACTION_UP) v.performClick();
            return true;
        });
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(380), dp(50));
        p.setMargins(0, dp(5), 0, dp(5));
        b.setLayoutParams(p);
        return b;
    }

    /** A 10-step setting: left and right on the d-pad, or a tap on its left or right half. */
    private Button slider(String name, IntSupplier get, IntConsumer set) {
        Button b = button("", () -> {});
        int[] level = {get.getAsInt()};
        IntConsumer change = by -> {
            level[0] = Math.max(0, Math.min(10, level[0] + by));
            if (by != 0) set.accept(level[0]);
            b.setText(name + "   \u25C2 " + "\u25A0".repeat(level[0]) + "\u25A1".repeat(10 - level[0]) + " \u25B8");
        };
        change.accept(0);
        b.setOnKeyListener((v, code, e) -> {
            if (code != KeyEvent.KEYCODE_DPAD_LEFT && code != KeyEvent.KEYCODE_DPAD_RIGHT) return false;
            if (e.getAction() == KeyEvent.ACTION_DOWN) change.accept(code == KeyEvent.KEYCODE_DPAD_LEFT ? -1 : 1);
            return true;
        });
        b.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) v.requestFocus();
            else if (e.getAction() == MotionEvent.ACTION_UP) change.accept(e.getX() < v.getWidth() / 2f ? -1 : 1);
            return true;
        });
        return b;
    }

    /** Eyes notice small changes in the dark most, so the steps are squared. The lowest is still readable. */
    private static int brightnessAt(int level) {
        return Math.max(8, Math.round(255 * level * level / 100f));
    }

    private static int levelOf(int brightness) {
        return (int) Math.round(10 * Math.sqrt(brightness / 255.0));
    }

    private String batteryLine() {
        Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b == null) return "";
        boolean plugged = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
        return "Battery: " + GuardService.percent(b) + "%" + (plugged ? ", plugged in" : "");
    }

    private GradientDrawable plate(int fill, int line) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(10));
        d.setStroke(dp(2), line);
        return d;
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
}
