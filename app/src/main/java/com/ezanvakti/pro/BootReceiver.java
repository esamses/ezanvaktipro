package com.ezanvakti.pro;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Alarms.channels(c);
        Alarms.next(c);
        PrayerWidget.refresh(c);
    }
}
