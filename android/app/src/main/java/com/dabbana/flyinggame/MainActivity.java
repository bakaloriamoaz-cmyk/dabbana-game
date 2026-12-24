package com.dabbana.flyinggame;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

/** Shows the game (assets/index.html, one self-contained file) on the whole screen. */
public class MainActivity extends Activity {
    private static final String GAME = "file:///android_asset/index.html";
    /** By now the game is on screen even on a slow phone, or the phone's browser engine is too old for it. */
    private static final long STARTED_MS = 8000;

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(AudioManager.STREAM_MUSIC); // the volume keys belong to the game, also before its first sound

        if (Build.VERSION.SDK_INT >= 28) { // draw beside the camera too
            WindowManager.LayoutParams look = getWindow().getAttributes();
            look.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(look);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }

        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // no engine on this phone, or it is being updated right now
            askForUpdate();
            return;
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // the best scores
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false); // the game in the assets stays reachable
        settings.setTextZoom(100);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebViewClient(new GameClient());
        setContentView(web);
        web.loadUrl(GAME);
        web.postDelayed(this::checkStarted, STARTED_MS);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    /** The page is told that it is hidden, and the game pauses itself. */
    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            WebView old = web;
            web = null;
            setContentView(new View(this));
            old.destroy();
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    @SuppressWarnings("deprecation") // Android 11 has the newer way, but shows the buttons again when the player comes back
    private void hideBars() {
        View root = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 31) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = root.getWindowInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** Pauses a run, then goes to the menu, and leaves the app from there. */
    private void back() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("!!window.dabbanaBack && dabbanaBack()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    @SuppressWarnings({"deprecation", "MissingSuperCall"}) // Android 12 and older
    public void onBackPressed() {
        back();
    }

    private void checkStarted() {
        if (web == null) return;
        web.evaluateJavascript("!!document.querySelector('canvas')", there -> {
            if (!"true".equals(there)) askForUpdate();
        });
    }

    private void askForUpdate() {
        if (isFinishing()) return;
        PackageInfo engine = Build.VERSION.SDK_INT >= 26 ? WebView.getCurrentWebViewPackage() : null;
        String id = engine == null ? "com.google.android.webview" : engine.packageName;
        new AlertDialog.Builder(this)
                .setMessage(R.string.old_engine)
                .setCancelable(false)
                .setPositiveButton(R.string.update, (dialog, which) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id)));
                    } catch (ActivityNotFoundException ignored) {
                        // a phone without Google Play
                    }
                    finish();
                })
                .setNegativeButton(R.string.close, (dialog, which) -> finish())
                .show();
    }

    private class GameClient extends WebViewClient {
        /** The game has no links, so nothing may lead away from it. */
        @Override
        @SuppressWarnings("deprecation") // the newer form is not called before Android 7
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return true;
        }

        /** Short of memory, Android may stop the page alone: start it again instead of closing the app. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == web) recreate();
            return true;
        }
    }
}
