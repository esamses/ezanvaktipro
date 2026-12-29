package com.ezanvakti.pro;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class PrayerWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.name, "Uygulamayı açın");
        v.setTextViewText(R.id.time, "--:--");
        JSONArray a = Alarms.list(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o.optBoolean("prayer") && o.optLong("at") > System.currentTimeMillis()) {
                v.setTextViewText(R.id.name, "Sıradaki: " + o.optString("name"));
                v.setTextViewText(R.id.time, o.optString("time"));
                break;
            }
        }
        v.setOnClickPendingIntent(R.id.box, PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, PrayerWidget.class));
        if (ids.length > 0) new PrayerWidget().onUpdate(c, m, ids);
    }
}
