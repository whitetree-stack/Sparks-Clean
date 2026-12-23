package com.whitetree.sparks;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.res.AssetManager;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * The whole app: a full-screen WebView playing the web build of the game from the APK's assets/www folder.
 *
 * The files are served from a made-up https address so the page is a secure context (saves, Web Audio and fetch all
 * behave as on the web). Android's WebView does not pass gamepads to the page, so the buttons and sticks are read
 * here and handed to a stand-in navigator.getGamepads() (see PAD_SHIM), in the standard mapping the game expects.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";

    /** Runs before the game's own scripts: a gamepad in the standard mapping that this activity keeps up to date. */
    private static final String PAD_SHIM = "<script>(function(){"
        + "var b=[];for(var i=0;i<17;i++)b.push({pressed:false,touched:false,value:0});"
        + "var pad={id:'Android gamepad',index:0,connected:false,mapping:'standard',timestamp:0,buttons:b,axes:[0,0,0,0]};"
        + "navigator.getGamepads=function(){return [pad.connected?pad:null];};"
        + "window.__padButton=function(i,v){var x=b[i];if(!x)return;x.value=v;x.pressed=v>0.5;x.touched=v>0;"
        + "pad.connected=true;pad.timestamp=performance.now();};"
        + "window.__padAxes=function(x,y,rx,ry){pad.axes[0]=x;pad.axes[1]=y;pad.axes[2]=rx;pad.axes[3]=ry;"
        + "pad.connected=true;pad.timestamp=performance.now();};"
        // Lid shut or another app in front: tell the game the page is hidden, whatever WebView itself reports.
        + "var hidden=false;"
        + "Object.defineProperty(document,'hidden',{configurable:true,get:function(){return hidden;}});"
        + "Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return hidden?'hidden':'visible';}});"
        + "window.__setHidden=function(h){if(h===hidden)return;hidden=h;document.dispatchEvent(new Event('visibilitychange'));};"
        + "window.__key=function(k){var o={key:k,code:k,bubbles:true};"
        + "window.dispatchEvent(new KeyboardEvent('keydown',o));window.dispatchEvent(new KeyboardEvent('keyup',o));};"
        + "})();</script>";

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("json", "application/json");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg");
        TYPES.put("webp", "image/webp");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("ogg", "audio/ogg");
        TYPES.put("opus", "audio/ogg");
        TYPES.put("mp3", "audio/mpeg");
        TYPES.put("webm", "video/webm");
        TYPES.put("mp4", "video/mp4");
        TYPES.put("txt", "text/plain");
    }

    /** Android key code -> standard-mapping button. */
    private static final Map<Integer, Integer> BUTTONS = new HashMap<>();
    static {
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_A, 0);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_B, 1);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_X, 2);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_Y, 3);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_L1, 4);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_R1, 5);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_L2, 6);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_R2, 7);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_SELECT, 8);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_START, 9);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_THUMBL, 10);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_THUMBR, 11);
        BUTTONS.put(KeyEvent.KEYCODE_DPAD_UP, 12);
        BUTTONS.put(KeyEvent.KEYCODE_DPAD_DOWN, 13);
        BUTTONS.put(KeyEvent.KEYCODE_DPAD_LEFT, 14);
        BUTTONS.put(KeyEvent.KEYCODE_DPAD_RIGHT, 15);
        BUTTONS.put(KeyEvent.KEYCODE_BUTTON_MODE, 16);
    }

    private WebView web;
    /** Last values sent for the hat (d-pad as axes) and analog triggers, so only changes are passed on. */
    private float hatX, hatY, trigL, trigR;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            window.getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        web = new WebView(this);
        web.setBackgroundColor(0xff000000);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        // Android draws its default focus highlight (a see-through white wash, about 30%) over a view focused with the
        // d-pad; the game view always has the pad's focus, so the whole game looked washed out on the Flip 2.
        web.setDefaultFocusHighlightEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost()); // never leave the game
            }
        });
        setContentView(web);
        immersive();
        if (state != null) web.restoreState(state);
        else web.loadUrl(HOME);
    }

    /** A file from assets/www for the made-up address; anything else is refused. */
    private WebResourceResponse serve(WebResourceRequest request) {
        if (!HOST.equals(request.getUrl().getHost())) return new WebResourceResponse("text/plain", "utf-8", 404, "Not here", null, null);
        String path = request.getUrl().getPath();
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        if (path.equals("/device.json")) return device();
        String file = "www" + path;
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase();
        String type = TYPES.containsKey(ext) ? TYPES.get(ext) : "application/octet-stream";
        Map<String, String> headers = new HashMap<>();
        headers.put("Access-Control-Allow-Origin", "*");
        headers.put("Cache-Control", "no-cache");
        try {
            AssetManager assets = getAssets();
            InputStream in = assets.open(file, AssetManager.ACCESS_STREAMING);
            if (ext.equals("html")) in = withShim(in);
            return new WebResourceResponse(type, type.startsWith("text/") || ext.equals("json") ? "utf-8" : null, 200, "OK", headers, in);
        } catch (IOException missing) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    /** Asked by the game before it offers the dev page (src/shell/device.ts). */
    private WebResourceResponse device() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        byte[] answer = ("{\"locked\":" + locked() + "}").getBytes(StandardCharsets.UTF_8);
        return new WebResourceResponse("application/json", "utf-8", 200, "OK", headers, new ByteArrayInputStream(answer));
    }

    /**
     * Whether Sparks Lock holds the device. Android lists the apps the lock allows from the moment it goes on until it
     * is unlocked, so this is right even before the lock has put the game on the screen. Any doubt counts as locked.
     */
    private boolean locked() {
        try {
            return getSystemService(ActivityManager.class).getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE
                || getSystemService(DevicePolicyManager.class).isLockTaskPermitted(getPackageName());
        } catch (RuntimeException e) {
            return true;
        }
    }

    /** The page with PAD_SHIM put first in its head. */
    private static InputStream withShim(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        in.close();
        String html = out.toString("UTF-8");
        int head = html.indexOf("<head>");
        html = head >= 0 ? html.substring(0, head + 6) + PAD_SHIM + html.substring(head + 6) : PAD_SHIM + html;
        return new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8));
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    private static boolean fromPad(int source) {
        return (source & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
            || (source & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
            || (source & InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        // Back (a button or the gesture) opens and closes the game's menu instead of leaving the app.
        if (code == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP) js("window.__key&&__key('Escape')");
            return true;
        }
        Integer button = BUTTONS.get(code);
        if (button != null && (fromPad(event.getSource()) || code >= KeyEvent.KEYCODE_BUTTON_A)) {
            if (event.getRepeatCount() == 0) {
                boolean down = event.getAction() == KeyEvent.ACTION_DOWN;
                js("window.__padButton&&__padButton(" + button + "," + (down ? 1 : 0) + ")");
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!fromPad(e.getSource()) || e.getAction() != MotionEvent.ACTION_MOVE) return super.dispatchGenericMotionEvent(e);
        StringBuilder code = new StringBuilder();
        code.append("if(window.__padAxes){__padAxes(")
            .append(e.getAxisValue(MotionEvent.AXIS_X)).append(',')
            .append(e.getAxisValue(MotionEvent.AXIS_Y)).append(',')
            .append(e.getAxisValue(MotionEvent.AXIS_Z)).append(',')
            .append(e.getAxisValue(MotionEvent.AXIS_RZ)).append(");");
        // Some pads send the d-pad as a hat and the triggers as axes, not keys.
        float hx = Math.round(e.getAxisValue(MotionEvent.AXIS_HAT_X)), hy = Math.round(e.getAxisValue(MotionEvent.AXIS_HAT_Y));
        if (hx != hatX) {
            code.append("__padButton(14,").append(hx < 0 ? 1 : 0).append(");__padButton(15,").append(hx > 0 ? 1 : 0).append(");");
            hatX = hx;
        }
        if (hy != hatY) {
            code.append("__padButton(12,").append(hy < 0 ? 1 : 0).append(");__padButton(13,").append(hy > 0 ? 1 : 0).append(");");
            hatY = hy;
        }
        float l = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
        float r = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        if (l != trigL) { code.append("__padButton(6,").append(l).append(");"); trigL = l; }
        if (r != trigR) { code.append("__padButton(7,").append(r).append(");"); trigR = r; }
        code.append('}');
        js(code.toString());
        return true;
    }

    private void immersive() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @Override
    protected void onPause() {
        js("window.__setHidden&&__setHidden(true)");
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        js("window.__setHidden&&__setHidden(false)");
        immersive();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
