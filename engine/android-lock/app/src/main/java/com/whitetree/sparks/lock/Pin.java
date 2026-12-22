package com.whitetree.sparks.lock;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** The grown-ups' PIN: kept only as a salted hash, with a growing wait after wrong guesses. */
final class Pin {
    static final int MIN = 4, MAX = 8;
    private static final int FREE_TRIES = 5;
    private static final long WAIT = 60_000, LONGEST_WAIT = 15 * 60_000;

    private Pin() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("pin", Context.MODE_PRIVATE);
    }

    static boolean isSet(Context c) {
        return prefs(c).contains("hash");
    }

    static void set(Context c, String pin) {
        if (!pin.matches("\\d{" + MIN + "," + MAX + "}")) throw new IllegalArgumentException("the PIN must be 4 to 8 digits");
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        prefs(c).edit().clear()
            .putString("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString("hash", Base64.encodeToString(hash(pin, salt), Base64.NO_WRAP))
            .commit();
    }

    static boolean check(Context c, String pin) {
        SharedPreferences p = prefs(c);
        if (!isSet(c) || waitLeft(c) > 0) return false;
        byte[] salt = Base64.decode(p.getString("salt", ""), Base64.NO_WRAP);
        byte[] right = Base64.decode(p.getString("hash", ""), Base64.NO_WRAP);
        if (MessageDigest.isEqual(right, hash(pin, salt))) {
            p.edit().remove("wrong").remove("until").commit();
            return true;
        }
        int wrong = p.getInt("wrong", 0) + 1;
        SharedPreferences.Editor e = p.edit().putInt("wrong", wrong);
        if (wrong >= FREE_TRIES) {
            long wait = Math.min(LONGEST_WAIT, WAIT << Math.min(10, wrong - FREE_TRIES));
            e.putLong("until", System.currentTimeMillis() + wait);
        }
        e.commit();
        return false;
    }

    /** Milliseconds until another guess is allowed. Capped, so a clock that jumped back can't shut a grown-up out. */
    static long waitLeft(Context c) {
        long left = prefs(c).getLong("until", 0) - System.currentTimeMillis();
        return Math.max(0, Math.min(LONGEST_WAIT, left));
    }

    private static byte[] hash(String pin, byte[] salt) {
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(new PBEKeySpec(pin.toCharArray(), salt, 60_000, 256)).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
