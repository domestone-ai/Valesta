/*
 * Copyright (C) 2026 Domestone S.r.l.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
package com.domestone.valesta;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.view.View;
import android.view.Window;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * What the page needs from Android: the colours behind the system bars, the files and the valesta:// links that other apps
 * open with Valesta, a file saved in the folder that the user chooses, and the way to the permissions of the app.
 */
@CapacitorPlugin(name = "ValestaSystem")
public class ValestaSystemPlugin extends Plugin {
    /** Larger than any valuation with its photos and documents. */
    private static final long MAX_FILE = 400L * 1024 * 1024;

    /** Android 7 always draws the three buttons at the foot of the screen white: there both bars are black, whatever the colour of the page. */
    private static final boolean WHITE_BUTTONS = Build.VERSION.SDK_INT < Build.VERSION_CODES.O;

    private Integer barColor = null;
    private boolean barDark = false;
    private Intent pending = null;

    /** On Android 7 the bars do not wait for the page, that a web view too old cannot run. */
    @Override
    public void load() {
        if (WHITE_BUTTONS) getBridge().executeOnMainThread(this::paintBars);
    }

    /** Capacitor calls it also at the start, with the first intent (MainActivity.java says when it counts). */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        pending = intent;
        notifyListeners("opened", new JSObject());
    }

    /** The app has its own light and dark theme: the bars follow the page, not the phone. */
    @PluginMethod
    public void theme(PluginCall call) {
        try {
            barColor = Color.parseColor(call.getString("color", "#FFFDFA"));
        } catch (IllegalArgumentException e) {
            call.reject("Not a colour");
            return;
        }
        barDark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> { paintBars(); call.resolve(); });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        // The SystemBars plugin of Capacitor sets the colours of the phone's theme again: ours go after it.
        View decor = getActivity().getWindow().getDecorView();
        decor.post(this::paintBars);
    }

    private void paintBars() {
        if (barColor == null && !WHITE_BUTTONS) return;
        boolean dark = WHITE_BUTTONS || barDark;
        Window window = getActivity().getWindow();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
        window.getDecorView().setBackgroundColor(WHITE_BUTTONS ? Color.BLACK : barColor);
    }

    /** What another app asked to open, once: { link } for a valesta:// address, { name, path } for a file (a copy in the cache), or nothing. */
    @PluginMethod
    public void opened(PluginCall call) {
        final Intent intent = pending;
        pending = null;
        if (intent == null) { call.resolve(); return; }
        Uri uri = intent.getData();
        if (uri != null && "valesta".equalsIgnoreCase(uri.getScheme())) {
            call.resolve(new JSObject().put("link", uri.toString()));
            return;
        }
        if (Intent.ACTION_SEND.equals(intent.getAction())) uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) { call.resolve(); return; }
        final Uri file = uri;
        getBridge().execute(() -> {
            try {
                File copy = new File(folder("opened"), "file.json");
                try (InputStream in = getContext().getContentResolver().openInputStream(file); OutputStream out = new FileOutputStream(copy)) {
                    if (in == null) throw new IOException("empty");
                    copy(in, out);
                }
                call.resolve(new JSObject().put("name", nameOf(file)).put("path", Uri.fromFile(copy).toString()));
            } catch (Exception e) {
                call.reject("The file cannot be read: " + e.getMessage(), e);
            }
        });
    }

    /** Whether the person lets Valesta use the camera: { allowed }. Without it the button of a photo opens nothing, and the page says why. */
    @PluginMethod
    public void camera(PluginCall call) {
        call.resolve(new JSObject().put("allowed", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED));
    }

    /** Opens the page of Valesta in the settings of Android: a permission that was refused is given there. */
    @PluginMethod
    public void settings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
        call.resolve();
    }

    /** Saves a file of the cache where the user chooses (Downloads, Drive, …): { saved: true }, or false when the user goes back. */
    @PluginMethod
    public void saveAs(PluginCall call) {
        if (source(call) == null) { call.reject("The file is not in the cache of the app"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(call.getString("type", "application/octet-stream"))
                .putExtra(Intent.EXTRA_TITLE, call.getString("name", "Valesta"));
        try {
            startActivityForResult(call, intent, "placeChosen");
        } catch (RuntimeException e) {
            call.reject("No app can save the file", e);
        }
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        final Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) { call.resolve(new JSObject().put("saved", false)); return; }
        getBridge().execute(() -> {
            try (InputStream in = new FileInputStream(source(call)); OutputStream out = getContext().getContentResolver().openOutputStream(target, "wt")) {
                if (out == null) throw new IOException("no place");
                copy(in, out);
                call.resolve(new JSObject().put("saved", true).put("name", nameOf(target)));
            } catch (Exception e) {
                call.reject("The file was not saved: " + e.getMessage(), e);
            }
        });
    }

    /** The file named by the page, only if it is in the cache of the app. */
    private File source(PluginCall call) {
        try {
            File file = new File(String.valueOf(Uri.parse(call.getString("path", "")).getPath())).getCanonicalFile();
            String cache = getContext().getCacheDir().getCanonicalPath() + File.separator;
            return file.isFile() && file.getPath().startsWith(cache) ? file : null;
        } catch (IOException e) {
            return null;
        }
    }

    private File folder(String name) throws IOException {
        File dir = new File(getContext().getCacheDir(), name);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no space");
        return dir;
    }

    private String nameOf(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) {
            // the other app does not tell the name
        }
        return "";
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        long total = 0;
        for (int n = in.read(buffer); n > 0; n = in.read(buffer)) {
            total += n;
            if (total > MAX_FILE) throw new IOException("too large");
            out.write(buffer, 0, n);
        }
    }
}
