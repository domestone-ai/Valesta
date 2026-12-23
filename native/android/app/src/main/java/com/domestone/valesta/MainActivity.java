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

import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** The page goes back (closes a window, returns to the previous step) and answers true, or answers false: nothing to go back to. */
    private static final String BACK_IN_PAGE = "!!(window.ValestaBack && window.ValestaBack())";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ValestaPrintPlugin.class);
        registerPlugin(ValestaSystemPlugin.class);
        registerPlugin(ValestaLinkPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) { moveTaskToBack(true); return; }
                getBridge().getWebView().evaluateJavascript(BACK_IN_PAGE, (done) -> { if (!"true".equals(done)) moveTaskToBack(true); });
            }
        });
    }
}
