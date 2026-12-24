package com.wavelord.velumiratio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class FloatingBuddyService extends Service {
    public static final String ACTION_HIDE = "com.wavelord.velumiratio.ACTION_HIDE_BUDDY";
    private static final String CH = "buddy_channel";
    private static final int NOTIF_ID = 1001;

    private FloatingBuddy buddy;

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_HIDE.equals(intent.getAction())) {
            tearDownOverlay();
            return START_NOT_STICKY;
        }
        try {
            Notification notif = makeNotification();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception ignored) {
            stopSelf();
            return START_NOT_STICKY;
        }
        showBubble();
        return START_STICKY;
    }

    private void tearDownOverlay() {
        if (buddy != null) {
            buddy.hide();
            buddy = null;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private Notification makeNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CH,
                    "Velumiratio's Castle Buddy",
                    NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        return new NotificationCompat.Builder(this, CH)
                .setContentTitle("Velumiratio's Castle Buddy is floating")
                .setContentText("Tap the bubble for Return to App, Talk to AI, or Exit App")
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentIntent(pi)
                .setOngoing(true)
                .build();
    }

    private void showBubble() {
        if (buddy != null) return;
        buddy = new FloatingBuddy(this, this::tearDownOverlay);
        buddy.show();
    }

    @Override
    public void onDestroy() {
        if (buddy != null) {
            buddy.hide();
            buddy = null;
        }
        super.onDestroy();
    }
}
