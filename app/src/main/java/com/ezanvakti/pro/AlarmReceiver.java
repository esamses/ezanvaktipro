package com.ezanvakti.pro;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        long now = System.currentTimeMillis();
        long done = Alarms.prefs(c).getLong("done", now - 60000L);
        JSONArray a = Alarms.list(c);
        for (int k = 0; k < a.length(); k++) {
            JSONObject o = a.optJSONObject(k);
            if (o == null) continue;
            long at = o.optLong("at");
            if (at > done && at <= now + 5000L && now - at < 10 * 60000L && o.optBoolean("notify")) {
                Alarms.show(c, o);
            }
        }
        Alarms.prefs(c).edit().putLong("done", Math.max(done, now)).apply();
        Alarms.next(c);
        PrayerWidget.refresh(c);
    }
}
