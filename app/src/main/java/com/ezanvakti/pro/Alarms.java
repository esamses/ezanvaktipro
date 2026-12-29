package com.ezanvakti.pro;

import android.app.*;
import android.content.*;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Vakit listesini saklar ve sıradaki olay için tek bir kesin alarm kurar. */
final class Alarms {
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("ezan", Context.MODE_PRIVATE); }

    static void save(Context c, String json) {
        prefs(c).edit().putString("list", json).apply();
        if (!prefs(c).contains("done")) prefs(c).edit().putLong("done", System.currentTimeMillis()).apply();
        next(c);
        PrayerWidget.refresh(c);
    }

    static JSONArray list(Context c) {
        try { return new JSONArray(prefs(c).getString("list", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }

    static void next(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, AlarmReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        long now = System.currentTimeMillis();
        JSONArray a = list(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            long at = o.optLong("at");
            if (at <= now) continue;
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            return;
        }
    }

    static String channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        int raw = c.getResources().getIdentifier("ezan", "raw", c.getPackageName());
        String id = raw != 0 ? "ezan_dosya" : "ezan";
        Uri sound = raw != 0 ? Uri.parse("android.resource://" + c.getPackageName() + "/raw/ezan")
                : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        NotificationChannel ezan = new NotificationChannel(id, "Ezan vakti", NotificationManager.IMPORTANCE_HIGH);
        ezan.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
        ezan.enableVibration(true);
        nm.createNotificationChannel(ezan);
        nm.createNotificationChannel(new NotificationChannel("hatirlatma", "Hatırlatmalar", NotificationManager.IMPORTANCE_HIGH));
        return id;
    }

    static void show(Context c, JSONObject o) {
        String ch = channels(c);
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, o.optBoolean("ezan") ? ch : "hatirlatma")
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(o.optString("title"))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build();
        c.getSystemService(NotificationManager.class).notify((int) (o.optLong("at") / 60000), n);
    }
}
