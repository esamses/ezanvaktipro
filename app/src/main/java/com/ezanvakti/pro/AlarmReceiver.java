package com.ezanvakti.pro;

import android.content.*;
import org.json.JSONArray;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        long now = System.currentTimeMillis();
        long done = Alarms.prefs(c).getLong("done", now);
        JSONArray a = Alarms.list(c);
        for (int k = 0; k < a.length(); k++) {
            JSONObject o = a.optJSONObject(k);
            long at = o.optLong("at");
            if (at > done && at <= now && now - at < 10 * 60000 && o.optBoolean("notify")) Alarms.show(c, o);
        }
        Alarms.prefs(c).edit().putLong("done", now).apply();
        Alarms.next(c);
        PrayerWidget.refresh(c);
    }
}
