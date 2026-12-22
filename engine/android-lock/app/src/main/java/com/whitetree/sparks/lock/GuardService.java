package com.whitetree.sparks.lock;

import android.app.admin.DeviceAdminService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.wifi.WifiManager;
import android.os.BatteryManager;
import android.widget.Toast;

/**
 * Watches two things behind the game while the lock is on: Wi-Fi (Android can switch it back on by itself near a
 * known network) and the battery (its usual warning is a notification, which the lock hides).
 */
public class GuardService extends DeviceAdminService {
    private static final int[] WARN_AT = {15, 10, 5};

    private int warned = 100;
    private final BroadcastReceiver watcher = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (!Lock.isOn(context)) return;
            if (WifiManager.WIFI_STATE_CHANGED_ACTION.equals(intent.getAction())) {
                if (intent.getIntExtra(WifiManager.EXTRA_WIFI_STATE, 0) == WifiManager.WIFI_STATE_ENABLED) Lock.wifi(context, false);
            } else battery(intent);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        IntentFilter filter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
        filter.addAction(WifiManager.WIFI_STATE_CHANGED_ACTION);
        registerReceiver(watcher, filter);
    }

    private void battery(Intent intent) {
        int percent = percent(intent);
        if (intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0 || percent > WARN_AT[0]) {
            warned = 100;
            return;
        }
        for (int i = WARN_AT.length - 1; i >= 0; i--) {
            if (percent > WARN_AT[i]) continue;
            if (warned > WARN_AT[i]) {
                warned = WARN_AT[i];
                Toast.makeText(this, "The battery is at " + percent + "%. Time to plug in the charger!", Toast.LENGTH_LONG).show();
            }
            return;
        }
    }

    static int percent(Intent battery) {
        return Math.round(100f * battery.getIntExtra(BatteryManager.EXTRA_LEVEL, 100) / Math.max(1, battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100)));
    }

    @Override
    public void onDestroy() {
        unregisterReceiver(watcher);
        super.onDestroy();
    }
}
