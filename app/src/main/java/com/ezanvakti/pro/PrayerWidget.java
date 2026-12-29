package com.ezanvakti.pro;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class PrayerWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        String city = Alarms.city(c);
        v.setTextViewText(R.id.city, city);
        v.setTextViewText(R.id.name, "Vakitler bekleniyor");
        v.setTextViewText(R.id.sub, "Güncellemek için dokunun");
        v.setTextViewText(R.id.time, "--:--");
        v.setTextViewText(R.id.next_after, "");

        long now = System.currentTimeMillis();
        JSONArray a = Alarms.list(c);
        JSONObject first = null;
        JSONObject second = null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null || !o.optBoolean("prayer")) continue;
            long at = o.optLong("at");
            if (at <= now) continue;
            if (first == null) {
                first = o;
            } else {
                second = o;
                break;
            }
        }

        if (first != null) {
            long diffMin = Math.max(1, (first.optLong("at") - now + 59999L) / 60000L);
            long h = diffMin / 60;
            long min = diffMin % 60;
            String rem = h > 0 ? (h + " sa " + min + " dk kaldı") : (min + " dk kaldı");
            v.setTextViewText(R.id.name, first.optString("name"));
            v.setTextViewText(R.id.time, first.optString("time", "--:--"));
            v.setTextViewText(R.id.sub, rem);
            if (second != null) {
                v.setTextViewText(R.id.next_after,
                        "Sonraki: " + second.optString("name") + " " + second.optString("time"));
            }
        }

        PendingIntent open = PendingIntent.getActivity(
                c, 0,
                new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        v.setOnClickPendingIntent(R.id.box, open);
        m.updateAppWidget(ids, v);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return;
        int[] ids = m.getAppWidgetIds(new ComponentName(c, PrayerWidget.class));
        if (ids != null && ids.length > 0) {
            new PrayerWidget().onUpdate(c, m, ids);
        }
    }
}
