package com.whitetree.sparks.lock;

import android.app.admin.DevicePolicyManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.UserManager;
import android.provider.Settings;
import android.util.Log;
import android.webkit.WebView;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Turns the handheld into a machine that only plays the game, and back again. Needs to be Android's "device owner"
 * (adb shell dpm set-device-owner com.whitetree.sparks.lock/.AdminReceiver). Everything on() changes, off() undoes.
 */
final class Lock {
    static final String GAME = "com.whitetree.sparks";
    private static final String TAG = "SparksLock";

    /**
     * What nobody can do while locked. Installing over adb stays possible on purpose, so the game can be updated.
     * The restrictions are Android's own; those newer than the device's Android are left out in restrictions().
     */
    private static List<String> restrictions() {
        List<String> list = new ArrayList<>(Arrays.asList(
            UserManager.DISALLOW_SAFE_BOOT, // safe mode would start without this app
            UserManager.DISALLOW_FACTORY_RESET,
            UserManager.DISALLOW_ADD_USER,
            UserManager.DISALLOW_MODIFY_ACCOUNTS,
            UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES,
            UserManager.DISALLOW_CONFIG_WIFI,
            UserManager.DISALLOW_CONFIG_BLUETOOTH, // a controller paired beforehand keeps working
            UserManager.DISALLOW_CONFIG_TETHERING));
        if (Build.VERSION.SDK_INT >= 33) {
            list.add(UserManager.DISALLOW_CHANGE_WIFI_STATE);
            list.add(UserManager.DISALLOW_WIFI_DIRECT);
        }
        return list;
    }

    private Lock() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("lock", Context.MODE_PRIVATE);
    }

    private static DevicePolicyManager dpm(Context c) {
        return c.getSystemService(DevicePolicyManager.class);
    }

    private static ComponentName admin(Context c) {
        return new ComponentName(c, AdminReceiver.class);
    }

    private static ComponentName home(Context c) {
        return new ComponentName(c, "com.whitetree.sparks.lock.Home");
    }

    static boolean isOwner(Context c) {
        return dpm(c).isDeviceOwnerApp(c.getPackageName());
    }

    static boolean isOn(Context c) {
        return prefs(c).getBoolean("on", false) && isOwner(c);
    }

    static boolean gameInstalled(Context c) {
        return c.getPackageManager().getLaunchIntentForPackage(GAME) != null;
    }

    static void on(Context c) {
        if (!isOwner(c)) throw new IllegalStateException("this app is not the device owner yet");
        if (!gameInstalled(c)) throw new IllegalStateException("the game is not installed");
        DevicePolicyManager dpm = dpm(c);
        ComponentName admin = admin(c);
        prefs(c).edit().putBoolean("on", true).commit();

        // Only these two apps can be on the screen. The Home button leads to our panel; holding power still offers Power off.
        dpm.setLockTaskPackages(admin, new String[] {c.getPackageName(), GAME});
        dpm.setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_HOME | DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS);

        // This app is the home screen, so it is what starts when the device does.
        c.getPackageManager().setComponentEnabledSetting(home(c), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        IntentFilter filter = new IntentFilter(Intent.ACTION_MAIN);
        filter.addCategory(Intent.CATEGORY_HOME);
        filter.addCategory(Intent.CATEGORY_DEFAULT);
        dpm.addPersistentPreferredActivity(admin, filter, home(c));

        attempt("keyguard", () -> dpm.setKeyguardDisabled(admin, true)); // open the lid: straight back to the game
        attempt("status bar", () -> dpm.setStatusBarDisabled(admin, true));
        if (Build.VERSION.SDK_INT >= 33) attempt("toasts", () -> dpm.setPermissionGrantState(admin, c.getPackageName(),
            android.Manifest.permission.POST_NOTIFICATIONS, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED));

        if (!prefs(c).contains("wifi")) prefs(c).edit().putBoolean("wifi", c.getSystemService(WifiManager.class).isWifiEnabled()).commit();
        wifi(c, false);
        for (String r : restrictions()) attempt(r, () -> dpm.addUserRestriction(admin, r));
        suspendOthers(c);
    }

    static void off(Context c) {
        if (!isOwner(c)) return;
        DevicePolicyManager dpm = dpm(c);
        ComponentName admin = admin(c);
        prefs(c).edit().putBoolean("on", false).commit();

        for (String r : restrictions()) attempt(r, () -> dpm.clearUserRestriction(admin, r));
        Set<String> suspended = prefs(c).getStringSet("suspended", new HashSet<>());
        attempt("unsuspend", () -> dpm.setPackagesSuspended(admin, suspended.toArray(new String[0]), false));
        attempt("keyguard", () -> dpm.setKeyguardDisabled(admin, false));
        attempt("status bar", () -> dpm.setStatusBarDisabled(admin, false));
        if (prefs(c).getBoolean("wifi", false)) wifi(c, true);
        prefs(c).edit().remove("wifi").remove("suspended").commit();

        dpm.clearPackagePersistentPreferredActivities(admin, c.getPackageName());
        c.getPackageManager().setComponentEnabledSetting(home(c), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        dpm.setLockTaskPackages(admin, new String[0]); // ends lock task mode if it is running
    }

    /** Unlocks and gives up the device owner role for good; the app can then be uninstalled like any other. */
    @SuppressWarnings("deprecation") // the replacement is a factory reset
    static void remove(Context c) {
        if (!isOwner(c)) return;
        off(c);
        dpm(c).clearDeviceOwnerApp(c.getPackageName());
    }

    /** Apps can't switch Wi-Fi since Android 10, except the device owner. */
    @SuppressWarnings("deprecation")
    static void wifi(Context c, boolean on) {
        attempt("wifi", () -> {
            if (!c.getSystemService(WifiManager.class).setWifiEnabled(on)) Log.w(TAG, "Wi-Fi did not switch " + (on ? "on" : "off"));
        });
    }

    /** BluetoothAdapter.STATE_ON or STATE_OFF, or something else while it is switching. */
    static int bluetoothState(Context c) {
        BluetoothAdapter adapter = c.getSystemService(BluetoothManager.class).getAdapter();
        return adapter == null ? BluetoothAdapter.STATE_OFF : adapter.getState();
    }

    /** Since Android 13 only the device owner may do this. Android remembers it over a restart. */
    @SuppressWarnings({"deprecation", "MissingPermission"})
    static void bluetooth(Context c, boolean on) {
        attempt("bluetooth", () -> {
            if (Build.VERSION.SDK_INT >= 31) dpm(c).setPermissionGrantState(admin(c), c.getPackageName(),
                android.Manifest.permission.BLUETOOTH_CONNECT, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
            BluetoothAdapter adapter = c.getSystemService(BluetoothManager.class).getAdapter();
            if (adapter == null || !(on ? adapter.enable() : adapter.disable())) Log.w(TAG, "Bluetooth did not switch " + (on ? "on" : "off"));
        });
    }

    /** A second fence behind lock task mode: every other app with an icon is frozen. Settings stays, for the way back. */
    private static void suspendOthers(Context c) {
        PackageManager pm = c.getPackageManager();
        Set<String> others = new HashSet<>();
        for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), PackageManager.MATCH_DISABLED_COMPONENTS)) {
            others.add(r.activityInfo.packageName);
        }
        others.removeAll(Arrays.asList(c.getPackageName(), GAME, "com.android.settings"));
        PackageInfo webView = WebView.getCurrentWebViewPackage(); // the game runs in it, and it can be Chrome itself
        if (webView != null) others.remove(webView.packageName);
        Set<String> all = new HashSet<>(prefs(c).getStringSet("suspended", new HashSet<>()));
        all.addAll(others);
        prefs(c).edit().putStringSet("suspended", all).commit(); // first, so off() always knows what to thaw
        attempt("suspend", () -> {
            String[] refused = dpm(c).setPackagesSuspended(admin(c), others.toArray(new String[0]), true);
            if (refused.length > 0) Log.i(TAG, "Not frozen (Android needs them): " + Arrays.toString(refused));
        });
    }

    /** Settings is closed while locked, so the computer sets the clock (it has no Wi-Fi to get the time from). */
    static void setClock(Context c, long millis) {
        if (!isOwner(c)) throw new IllegalStateException("this app is not the device owner yet");
        dpm(c).setAutoTimeEnabled(admin(c), false); // Android refuses a set time while it keeps its own
        if (!dpm(c).setTime(admin(c), millis)) throw new IllegalStateException("the clock could not be set");
    }

    static int brightness(Context c) {
        return Settings.System.getInt(c.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, 128);
    }

    static void setBrightness(Context c, int value) {
        attempt("brightness", () -> {
            dpm(c).setSystemSetting(admin(c), Settings.System.SCREEN_BRIGHTNESS_MODE, String.valueOf(Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL));
            dpm(c).setSystemSetting(admin(c), Settings.System.SCREEN_BRIGHTNESS, String.valueOf(value));
        });
    }

    static void goHome(Context c) {
        c.startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    /** One policy the device refuses must not stop the others (or the unlocking). */
    private static void attempt(String what, Runnable run) {
        try {
            run.run();
        } catch (RuntimeException e) {
            Log.w(TAG, what + " was refused", e);
        }
    }
}
