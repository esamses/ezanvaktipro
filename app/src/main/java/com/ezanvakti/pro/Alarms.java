package com.ezanvakti.pro;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Vakit listesini saklar ve sıradaki olay için güvenli kesin alarm kurar. */
final class Alarms {
    static final String CH_EZAN = "ezan";
    static final String CH_PRE = "vakit_oncesi";
    static final String CH_REM = "hatirlatma";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ezan", Context.MODE_PRIVATE);
    }

    static void save(Context c, String json) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor ed = p.edit().putString("list", json);
        if (!p.contains("done")) {
            ed.putLong("done", System.currentTimeMillis());
        }
        ed.apply();
        next(c);
        PrayerWidget.refresh(c);
    }

    static void saveCity(Context c, String city) {
        if (city != null && !city.trim().isEmpty()) {
            prefs(c).edit().putString("city", city.trim()).apply();
            PrayerWidget.refresh(c);
        }
    }

    static String city(Context c) {
        return prefs(c).getString("city", "İstanbul");
    }

    static JSONArray list(Context c) {
        try {
            return new JSONArray(prefs(c).getString("list", "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    static boolean canScheduleExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    static void next(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(
                c, 1,
                new Intent(c, AlarmReceiver.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        am.cancel(pi);

        long now = System.currentTimeMillis();
        JSONArray a = list(c);
        long earliest = Long.MAX_VALUE;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            long at = o.optLong("at");
            if (at > now && at < earliest) {
                earliest = at;
            }
        }
        if (earliest == Long.MAX_VALUE) return;

        try {
            if (canScheduleExact(c)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, earliest, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, earliest, pi);
            }
        } catch (SecurityException se) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, earliest, pi);
        }
    }

    static String channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return CH_EZAN;

        int raw = c.getResources().getIdentifier("ezan", "raw", c.getPackageName());
        String ezanId = raw != 0 ? "ezan_dosya" : CH_EZAN;
        Uri sound = raw != 0
                ? Uri.parse("android.resource://" + c.getPackageName() + "/raw/ezan")
                : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);

        NotificationChannel ezan = new NotificationChannel(
                ezanId, "Ezan Vakti", NotificationManager.IMPORTANCE_HIGH);
        ezan.setDescription("Namaz vakti girdiğinde çalan ezan/alarm bildirimi");
        ezan.setSound(sound, new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        ezan.enableVibration(true);
        ezan.setVibrationPattern(new long[]{0, 400, 200, 400});
        nm.createNotificationChannel(ezan);

        NotificationChannel pre = new NotificationChannel(
                CH_PRE, "Vakit Öncesi Hatırlatma", NotificationManager.IMPORTANCE_HIGH);
        pre.setDescription("Namaz vaktinden seçtiğiniz dakika önce hatırlatma");
        pre.enableVibration(true);
        nm.createNotificationChannel(pre);

        NotificationChannel rem = new NotificationChannel(
                CH_REM, "Özel Hatırlatmalar", NotificationManager.IMPORTANCE_HIGH);
        rem.setDescription("Eklediğiniz günlük özel hatırlatmalar");
        rem.enableVibration(true);
        nm.createNotificationChannel(rem);

        return ezanId;
    }

    static void show(Context c, JSONObject o) {
        String title = o.optString("title", "Ezan Vakti Pro");
        String body = o.optString("body", "");
        boolean isEzan = o.optBoolean("ezan", false);
        boolean isPre = o.optBoolean("pre", false);
        if (body.isEmpty()) {
            if (isEzan) {
                body = city(c) + " · " + o.optString("time", "");
            } else if (isPre) {
                body = "Hazırlanmak için hatırlatma";
            } else {
                body = "Ezan Vakti Pro hatırlatması";
            }
        }
        int id = (int) ((o.optLong("at", System.currentTimeMillis()) / 1000L) & 0x7FFFFFFF);
        showRaw(c, title, body, isEzan ? "ezan" : isPre ? "pre" : "rem", id);
    }

    static void showRaw(Context c, String title, String body, String kind, int id) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        String ezanCh = channels(c);
        String channelId = "ezan".equals(kind) ? ezanCh : ("pre".equals(kind) ? CH_PRE : CH_REM);

        PendingIntent open = PendingIntent.getActivity(
                c, 0,
                new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder nb = new Notification.Builder(c, channelId)
                .setSmallIcon(R.drawable.ic_stat_ezan)
                .setColor(0xFF0C4033)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setCategory("ezan".equals(kind) ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER)
                .setContentIntent(open)
                .setAutoCancel(true);

        try {
            nm.notify(id, nb.build());
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS izni verilmediyse sessizce geç
        }
    }
}
