package com.whitetree.sparks.lock;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * The way in from a computer that the device already trusts (tools/flip-lock.mjs):
 *   adb shell am broadcast -n com.whitetree.sparks.lock/.AdbReceiver -a LOCK | UNLOCK | REMOVE | CLOCK | STATUS
 * LOCK takes "--es pin 1234" to set the PIN at the same time, CLOCK takes "--el ms <Unix time in milliseconds>".
 */
public class AdbReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = String.valueOf(intent.getAction());
        String pin = intent.getStringExtra("pin");
        try {
            switch (action) {
                case "LOCK":
                    if (!Lock.isOwner(context)) throw new IllegalStateException("this app is not the device owner yet");
                    if (pin != null) Pin.set(context, pin);
                    if (!Pin.isSet(context)) throw new IllegalStateException("choose a PIN first");
                    boolean wasOn = Lock.isOn(context);
                    Lock.on(context);
                    if (!wasOn) Lock.goHome(context); // re-applying the rules leaves the game alone
                    break;
                case "UNLOCK":
                    Lock.off(context);
                    Lock.goHome(context);
                    break;
                case "REMOVE":
                    Lock.remove(context);
                    Lock.goHome(context);
                    break;
                case "CLOCK":
                    Lock.setClock(context, intent.getLongExtra("ms", 0));
                    break;
                case "STATUS":
                    break;
                default:
                    throw new IllegalArgumentException("unknown command " + action);
            }
            answer(0, "owner=" + Lock.isOwner(context) + " locked=" + Lock.isOn(context) + " pin=" + Pin.isSet(context));
        } catch (RuntimeException e) {
            answer(1, "failed: " + e.getMessage());
        }
    }

    private void answer(int code, String text) {
        if (isOrderedBroadcast()) setResult(code, text, null);
    }
}
