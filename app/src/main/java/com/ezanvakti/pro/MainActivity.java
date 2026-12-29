package com.ezanvakti.pro;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.*;
import java.io.IOException;
import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.local";
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        web.setBackgroundColor(0xFF0B3B33);
        if (Build.VERSION.SDK_INT >= 30) {
            View root = findViewById(android.R.id.content);
            root.setBackgroundColor(0xFF0B3B33);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets i = insets.getInsets(
                        android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!HOST.equals(r.getUrl().getHost())) return null;
                String p = r.getUrl().getPath().substring(1);
                if (p.isEmpty()) p = "index.html";
                String type = p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css"
                        : p.endsWith(".png") ? "image/png" : "text/html";
                try {
                    return new WebResourceResponse(type, "UTF-8", getAssets().open(p));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", null);
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                boolean ok = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                if (!ok) requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,
                        Manifest.permission.ACCESS_FINE_LOCATION}, 2);
                cb.invoke(origin, ok, false);
            }
        });
        Alarms.channels(this);
        ArrayList<String> ask = new ArrayList<>();
        ask.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        ask.add(Manifest.permission.ACCESS_FINE_LOCATION);
        if (Build.VERSION.SDK_INT >= 33) ask.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(ask.toArray(new String[0]), 1);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(()=>{const r=document.querySelector('#reader');"
                + "if(r&&!r.hidden&&!document.querySelector('#kuran').hidden){document.querySelector('#back').click();return true}return false})()",
                handled -> { if (!"true".equals(handled)) finish(); });
    }

    private class Bridge {
        @JavascriptInterface public void schedule(String json) {
            Alarms.save(MainActivity.this, json);
        }
        @JavascriptInterface public void soundSettings() {
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
        }
    }
}
