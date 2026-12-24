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

import android.content.Context;
import android.net.Uri;
import android.print.PdfFile;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.IOException;

/**
 * The report that the page prints now (src/js/editor.js, beforePrint), on A4 pages without margins: the print CSS of the page shows
 * only the report. pdf() writes it in a file. print() opens the print window of Android, where "Save as PDF" does the same: on a phone
 * that never printed that window has no button until a printer is chosen, so it is only for an Android that refuses pdf().
 */
@CapacitorPlugin(name = "ValestaPrint")
public class ValestaPrintPlugin extends Plugin {
    /** As the PDF printer of Android. */
    private static final PrintAttributes SHEET = new PrintAttributes.Builder()
            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .setResolution(new PrintAttributes.Resolution("pdf", "PDF", 300, 300))
            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
            .build();

    /** { name } → { path }: a PDF in the cache of the app. The page asks then where it goes. */
    @PluginMethod
    public void pdf(PluginCall call) {
        final String name = call.getString("name", "Valesta").replaceAll("[\\\\/:?%*|\"<>\\p{Cntrl}]", "-");
        getActivity().runOnUiThread(() -> {
            try {
                final File file = new File(emptyFolder(), name + ".pdf");
                PdfFile.write(getBridge().getWebView().createPrintDocumentAdapter(name), SHEET, file, (error) -> {
                    if (error == null) call.resolve(new JSObject().put("path", Uri.fromFile(file).toString()));
                    else call.reject("The PDF was not made: " + error.getMessage(), error);
                });
            } catch (Exception | LinkageError e) {
                call.reject("The PDF was not made: " + e);
            }
        });
    }

    /** Only the last report stays in the cache. */
    private File emptyFolder() throws IOException {
        File folder = new File(getContext().getCacheDir(), "report");
        File[] old = folder.listFiles();
        if (old != null) for (File f : old) f.delete();
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("no space");
        return folder;
    }

    @PluginMethod
    public void print(PluginCall call) {
        final String name = call.getString("name", "Valesta");
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(name);
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();
                printManager.print(name, adapter, attributes);
                call.resolve();
            } catch (Exception e) {
                call.reject("Print failed: " + e.getMessage(), e);
            }
        });
    }
}
