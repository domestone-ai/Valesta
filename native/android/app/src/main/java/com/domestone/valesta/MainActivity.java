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
 *
 * Based on the Capacitor project template, Copyright (c) 2017-present Drifty Co., MIT License
 * (LICENSES/MIT-Capacitor.txt).
 */
package com.domestone.valesta;

import android.content.Intent;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.WebSettings;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

import java.io.File;

public class MainActivity extends BridgeActivity {
    /** The page goes back (closes a window, returns to the previous step) and answers true, or answers false: nothing to go back to. */
    private static final String BACK_IN_PAGE = "!!(window.ValestaBack && window.ValestaBack())";
    /** After an hour the page has read a photo long ago. */
    private static final long READ = 60 * 60 * 1000;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ValestaPrintPlugin.class);
        registerPlugin(ValestaSystemPlugin.class);
        registerPlugin(ValestaLinkPlugin.class);
        // Android makes the activity again (another size of the letters, or back from the recent apps after it was closed) with the
        // intent of its first start: that file or link has been opened already.
        if (savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) setIntent(new Intent());
        super.onCreate(savedInstanceState);
        // A web view draws no letter under 8 px, a browser does: with this limit the pages of the report would not be those of the computer.
        WebSettings letters = getBridge().getWebView().getSettings();
        letters.setMinimumFontSize(1);
        letters.setMinimumLogicalFontSize(1);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) { moveTaskToBack(true); return; }
                getBridge().getWebView().evaluateJavascript(BACK_IN_PAGE, (done) -> { if (!"true".equals(done)) moveTaskToBack(true); });
            }
        });
    }

    /** The camera leaves here each photo, as large as it made it, and nobody takes it away: the valuation has a copy of its own (src/js/photos.js). */
    @Override
    public void onStart() {
        super.onStart();
        File folder = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = folder == null ? null : folder.listFiles();
        if (photos != null) for (File photo : photos) if (System.currentTimeMillis() - photo.lastModified() > READ) photo.delete();
    }
}
