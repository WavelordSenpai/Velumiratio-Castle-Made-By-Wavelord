package com.wavelord.velumiratio;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    public static final int REQ_OVERLAY = 1001;
    public static final int REQ_PERMS = 1002;
    public static final String PREFS = "velumiratio_overlay_prefs";
    private static final String KEY_ASKED_OVERLAY = "asked_overlay_once";

    private static WeakReference<MainActivity> sInstance = new WeakReference<>(null);
    private boolean pendingMinimizeAfterPermission = false;

    public static void finishIfRunning() {
        MainActivity act = sInstance.get();
        if (act != null) {
            act.runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        act.finishAndRemoveTask();
                    } else {
                        act.finishAffinity();
                    }
                } catch (Exception ignored) {
                }
            });
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        sInstance = new WeakReference<>(this);
        attachBridge();
        requestRuntimePermissionsIfNeeded();
        promptOverlayOnFirstLaunch();
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleBuddyIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        sInstance = new WeakReference<>(this);
        attachBridge();
        hideBuddyOverlay();
        handleBuddyIntent(getIntent());
    }

    private void attachBridge() {
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
            }
        } catch (Exception ignored) {
        }
    }

    private void requestRuntimePermissionsIfNeeded() {
        List<String> missing = new ArrayList<>();
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.RECORD_AUDIO);
        }
        if (Build.VERSION.SDK_INT >= 33
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (!missing.isEmpty()) {
            ActivityCompat.requestPermissions(
                    this,
                    missing.toArray(new String[0]),
                    REQ_PERMS
            );
        }
    }

    private void promptOverlayOnFirstLaunch() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
            if (!prefs.getBoolean(KEY_ASKED_OVERLAY, false)) {
                prefs.edit().putBoolean(KEY_ASKED_OVERLAY, true).apply();
                openOverlayPermissionSettings(false);
            }
        }
    }

    private void openOverlayPermissionSettings(boolean minimizeAfter) {
        pendingMinimizeAfterPermission = minimizeAfter;
        Toast.makeText(this, "Turn ON Allow display over other apps", Toast.LENGTH_LONG).show();
        try {
            Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName())
            );
            startActivityForResult(intent, REQ_OVERLAY);
        } catch (Exception e) {
            pendingMinimizeAfterPermission = false;
            Toast.makeText(this, "Could not open overlay settings", Toast.LENGTH_SHORT).show();
        }
    }

    private void handleBuddyIntent(Intent intent) {
        if (intent == null) return;
        if (intent.getBooleanExtra("openBuddy", false)) {
            intent.removeExtra("openBuddy");
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                try {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(
                                "if(window.skipSplash)window.skipSplash();if(window.buddyOpen)window.buddyOpen();",
                                null
                        );
                    }
                } catch (Exception ignored) {
                }
            }, 300);
        }
    }

    private void minimizeToBubbleInternal() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            openOverlayPermissionSettings(true);
            return;
        }
        startBuddyService();
        moveTaskToBack(true);
        Toast.makeText(this, "Buddy is floating - drag or tap anytime", Toast.LENGTH_SHORT).show();
    }

    private void startBuddyService() {
        try {
            Intent i = new Intent(this, FloatingBuddyService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(i);
            } else {
                startService(i);
            }
        } catch (Exception e) {
            Toast.makeText(this, "Buddy error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    private void hideBuddyOverlay() {
        try {
            Intent i = new Intent(this, FloatingBuddyService.class);
            i.setAction(FloatingBuddyService.ACTION_HIDE);
            startService(i);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            @NonNull String[] permissions,
            @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_OVERLAY) {
            boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || Settings.canDrawOverlays(this);
            if (granted) {
                Toast.makeText(this, "Overlay enabled - Buddy ready", Toast.LENGTH_SHORT).show();
                if (pendingMinimizeAfterPermission) {
                    pendingMinimizeAfterPermission = false;
                    startBuddyService();
                    moveTaskToBack(true);
                }
            } else {
                pendingMinimizeAfterPermission = false;
                Toast.makeText(
                        this,
                        "Overlay permission off - using in-app floating bubble",
                        Toast.LENGTH_SHORT
                ).show();
            }
        }
    }

    public class AndroidBridge {
        @JavascriptInterface
        public boolean hasOverlayPermission() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || Settings.canDrawOverlays(MainActivity.this);
        }

        @JavascriptInterface
        public void requestOverlayPermission() {
            runOnUiThread(() -> openOverlayPermissionSettings(false));
        }

        @JavascriptInterface
        public boolean hasAudioPermission() {
            return ContextCompat.checkSelfPermission(
                    MainActivity.this,
                    Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestAudioPermission() {
            runOnUiThread(() -> ActivityCompat.requestPermissions(
                    MainActivity.this,
                    new String[]{Manifest.permission.RECORD_AUDIO},
                    REQ_PERMS
            ));
        }

        @JavascriptInterface
        public void minimizeToBubble() {
            runOnUiThread(MainActivity.this::minimizeToBubbleInternal);
        }

        @JavascriptInterface
        public void returnToApp() {
            runOnUiThread(() -> {
                hideBuddyOverlay();
                Intent i = new Intent(MainActivity.this, MainActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_SINGLE_TOP
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                startActivity(i);
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> {
                hideBuddyOverlay();
                finishIfRunning();
                android.os.Process.killProcess(android.os.Process.myPid());
            });
        }
    }
}
