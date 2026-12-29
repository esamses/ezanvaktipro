package com.ezanvakti.pro;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.display.DisplayManager;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.Display;
import android.view.Surface;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.ArrayList;
import org.json.JSONObject;

public class MainActivity extends Activity implements SensorEventListener {
    private static final String HOST = "appassets.local";
    private static final int REQ_INIT_PERMS = 1;
    private static final int REQ_GEO_PERM = 2;

    private WebView web;
    private GeolocationPermissions.Callback pendingGeoCb;
    private String pendingGeoOrigin;

    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magnetSensor;
    private boolean compassRequested = false;
    private boolean compassRegistered = false;
    private final float[] accelVals = new float[3];
    private final float[] magnetVals = new float[3];
    private boolean hasAccel = false;
    private boolean hasMagnet = false;
    private final float[] rotMatrix = new float[9];
    private final float[] remappedMatrix = new float[9];
    private final float[] orientation = new float[3];
    private double smoothSin = 0.0;
    private double smoothCos = 1.0;
    private boolean hasSmooth = false;
    private long lastCompassPush = 0L;

    private ToneGenerator toneGen;
    private Ringtone previewRingtone;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#0A362E"));
        w.setNavigationBarColor(Color.parseColor("#0F231E"));

        web = new WebView(this);
        setContentView(web);
        web.setBackgroundColor(Color.parseColor("#071411"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        if (Build.VERSION.SDK_INT >= 30) {
            View root = findViewById(android.R.id.content);
            root.setBackgroundColor(Color.parseColor("#0A362E"));
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
            applySystemBarAppearance(true);
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri uri = r.getUrl();
                if (uri == null || !HOST.equals(uri.getHost())) return null;
                String rawPath = uri.getPath();
                String p = (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath))
                        ? "index.html" : rawPath.substring(1);
                if (p.contains("..")) {
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
                }
                String type = mimeType(p);
                try {
                    return new WebResourceResponse(type, "UTF-8", getAssets().open(p));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri uri = r.getUrl();
                if (uri == null) return true;
                if (HOST.equals(uri.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (hasLocationPermission()) {
                    cb.invoke(origin, true, false);
                } else {
                    pendingGeoOrigin = origin;
                    pendingGeoCb = cb;
                    requestPermissions(new String[]{
                            Manifest.permission.ACCESS_COARSE_LOCATION,
                            Manifest.permission.ACCESS_FINE_LOCATION
                    }, REQ_GEO_PERM);
                }
            }
        });

        sensorManager = getSystemService(SensorManager.class);
        if (sensorManager != null) {
            rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            magnetSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
        }

        Alarms.channels(this);
        requestInitialPermissions();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private String mimeType(String path) {
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".ttf")) return "font/ttf";
        if (path.endsWith(".woff2")) return "font/woff2";
        return "text/html";
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        NotificationManager nm = getSystemService(NotificationManager.class);
        return nm == null || nm.areNotificationsEnabled();
    }

    private void requestInitialPermissions() {
        ArrayList<String> ask = new ArrayList<>();
        if (!hasLocationPermission()) {
            ask.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            ask.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        if (Build.VERSION.SDK_INT >= 33 && !hasNotificationPermission()) {
            ask.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (!ask.isEmpty()) {
            requestPermissions(ask.toArray(new String[0]), REQ_INIT_PERMS);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_GEO_PERM && pendingGeoCb != null) {
            boolean granted = hasLocationPermission();
            pendingGeoCb.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCb = null;
            pendingGeoOrigin = null;
        }
        pushStatusUpdate();
    }

    private void applySystemBarAppearance(boolean darkContentChrome) {
        int statusBg = darkContentChrome ? Color.parseColor("#0A362E") : Color.parseColor("#0A362E");
        int navBg = darkContentChrome ? Color.parseColor("#0D1F1B") : Color.parseColor("#FFFFFF");
        Window w = getWindow();
        w.setStatusBarColor(statusBg);
        w.setNavigationBarColor(navBg);
        View root = findViewById(android.R.id.content);
        if (root != null) root.setBackgroundColor(statusBg);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ctrl = w.getInsetsController();
            if (ctrl != null) {
                ctrl.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
                int navFlag = darkContentChrome ? 0 : WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                ctrl.setSystemBarsAppearance(navFlag, WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        }
    }

    private void registerCompassSensors() {
        if (sensorManager == null || compassRegistered || !compassRequested) return;
        if (rotationSensor != null) {
            sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_GAME);
            compassRegistered = true;
        } else if (accelSensor != null && magnetSensor != null) {
            sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME);
            sensorManager.registerListener(this, magnetSensor, SensorManager.SENSOR_DELAY_GAME);
            compassRegistered = true;
        }
    }

    private void unregisterCompassSensors() {
        if (sensorManager != null && compassRegistered) {
            sensorManager.unregisterListener(this);
            compassRegistered = false;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (compassRequested) registerCompassSensors();
        pushStatusUpdate();
    }

    @Override
    protected void onPause() {
        super.onPause();
        unregisterCompassSensors();
        stopPreviewSound();
    }

    @Override
    protected void onDestroy() {
        unregisterCompassSensors();
        stopPreviewSound();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (sensorManager == null || web == null) return;
        boolean ok = false;
        if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotMatrix, event.values);
            ok = true;
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, accelVals, 0, Math.min(3, event.values.length));
            hasAccel = true;
            if (hasMagnet) ok = SensorManager.getRotationMatrix(rotMatrix, null, accelVals, magnetVals);
        } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, magnetVals, 0, Math.min(3, event.values.length));
            hasMagnet = true;
            if (hasAccel) ok = SensorManager.getRotationMatrix(rotMatrix, null, accelVals, magnetVals);
        }
        if (!ok) return;

        DisplayManager dm = getSystemService(DisplayManager.class);
        Display display = dm != null ? dm.getDisplay(Display.DEFAULT_DISPLAY) : null;
        int rotation = display != null ? display.getRotation() : Surface.ROTATION_0;
        int axisX = SensorManager.AXIS_X;
        int axisY = SensorManager.AXIS_Y;
        switch (rotation) {
            case Surface.ROTATION_90:
                axisX = SensorManager.AXIS_Y;
                axisY = SensorManager.AXIS_MINUS_X;
                break;
            case Surface.ROTATION_180:
                axisX = SensorManager.AXIS_MINUS_X;
                axisY = SensorManager.AXIS_MINUS_Y;
                break;
            case Surface.ROTATION_270:
                axisX = SensorManager.AXIS_MINUS_Y;
                axisY = SensorManager.AXIS_X;
                break;
            default:
                break;
        }
        SensorManager.remapCoordinateSystem(rotMatrix, axisX, axisY, remappedMatrix);
        SensorManager.getOrientation(remappedMatrix, orientation);
        double deg = (Math.toDegrees(orientation[0]) + 360.0) % 360.0;
        double rad = Math.toRadians(deg);
        if (!hasSmooth) {
            smoothSin = Math.sin(rad);
            smoothCos = Math.cos(rad);
            hasSmooth = true;
        } else {
            double alpha = 0.16;
            smoothSin += alpha * (Math.sin(rad) - smoothSin);
            smoothCos += alpha * (Math.cos(rad) - smoothCos);
        }
        long now = System.currentTimeMillis();
        if (now - lastCompassPush < 45L) return;
        lastCompassPush = now;
        double smoothed = (Math.toDegrees(Math.atan2(smoothSin, smoothCos)) + 360.0) % 360.0;
        final String js = "window.onNativeCompass&&window.onNativeCompass(" + String.format(java.util.Locale.US, "%.1f", smoothed) + ")";
        web.post(() -> {
            if (web != null) web.evaluateJavascript(js, null);
        });
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Kalibrasyon durumu UI tarafında hafif yönlendirme ile gösteriliyor.
    }

    private void pushStatusUpdate() {
        if (web == null) return;
        final String status = buildStatusJson();
        web.post(() -> {
            if (web != null) web.evaluateJavascript("window.onNativeStatus&&window.onNativeStatus(" + status + ")", null);
        });
    }

    private String buildStatusJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("notif", hasNotificationPermission());
            o.put("exact", Alarms.canScheduleExact(this));
            o.put("loc", hasLocationPermission());
            o.put("compass", rotationSensor != null || (accelSensor != null && magnetSensor != null));
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    private void stopPreviewSound() {
        try {
            if (previewRingtone != null) {
                previewRingtone.stop();
                previewRingtone = null;
            }
        } catch (Exception ignored) {
        }
        try {
            if (toneGen != null) {
                toneGen.stopTone();
                toneGen.release();
                toneGen = null;
            }
        } catch (Exception ignored) {
        }
    }

    private void doVibrate(int ms) {
        try {
            int dur = Math.max(10, Math.min(ms, 400));
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = getSystemService(VibratorManager.class);
                if (vm != null) {
                    vm.getDefaultVibrator().vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                }
            } else {
                Vibrator v = getSystemService(Vibrator.class);
                if (v != null) {
                    v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
                }
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(
                "window.handleBack ? window.handleBack() : false",
                handled -> {
                    if (!"true".equals(handled)) {
                        runOnUiThread(this::finish);
                    }
                }
        );
    }

    private class Bridge {
        @JavascriptInterface
        public void schedule(String json) {
            Alarms.save(MainActivity.this, json);
        }

        @JavascriptInterface
        public void saveCity(String city) {
            Alarms.saveCity(MainActivity.this, city);
        }

        @JavascriptInterface
        public void soundSettings() {
            try {
                startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void exactAlarmSettings() {
            if (Build.VERSION.SDK_INT >= 31) {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
                            .setData(Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public void requestPermissionsNow() {
            runOnUiThread(MainActivity.this::requestInitialPermissions);
        }

        @JavascriptInterface
        public String getAppStatus() {
            return buildStatusJson();
        }

        @JavascriptInterface
        public void testNotification(String title, String body) {
            Alarms.showRaw(MainActivity.this,
                    title == null || title.isEmpty() ? "Ezan Vakti Pro" : title,
                    body == null || body.isEmpty() ? "Bildirimler sorunsuz çalışıyor." : body,
                    "pre", 991001);
        }

        @JavascriptInterface
        public void playPreviewTone(String tone) {
            runOnUiThread(() -> {
                stopPreviewSound();
                try {
                    if ("alarm".equals(tone)) {
                        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                        previewRingtone = RingtoneManager.getRingtone(MainActivity.this, uri);
                        if (previewRingtone != null) previewRingtone.play();
                    } else {
                        int type = "yumusak".equals(tone) ? ToneGenerator.TONE_PROP_BEEP : ToneGenerator.TONE_PROP_BEEP2;
                        toneGen = new ToneGenerator(AudioManager.STREAM_MUSIC, 65);
                        toneGen.startTone(type, 360);
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void stopPreviewTone() {
            runOnUiThread(MainActivity.this::stopPreviewSound);
        }

        @JavascriptInterface
        public void startCompass() {
            runOnUiThread(() -> {
                compassRequested = true;
                hasSmooth = false;
                registerCompassSensors();
            });
        }

        @JavascriptInterface
        public void stopCompass() {
            runOnUiThread(() -> {
                compassRequested = false;
                unregisterCompassSensors();
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            doVibrate(ms);
        }

        @JavascriptInterface
        public void shareText(String text) {
            if (text == null || text.trim().isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(send, "Paylaş"));
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setSystemBars(boolean isDark) {
            runOnUiThread(() -> applySystemBarAppearance(isDark));
        }
    }
}
