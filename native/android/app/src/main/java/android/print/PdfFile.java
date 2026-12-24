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
package android.print;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.IOException;

/**
 * Writes in a file what an app gives to the print window, without that window. A PrintDocumentAdapter answers to two objects that only
 * a class of this package can make: the public SDK does not show their constructors, and Android lets every app use them
 * (&#64;UnsupportedAppUsage without a limit, in PrintDocumentAdapter.java of Android 10 to 17). An Android that refuses throws a
 * LinkageError: who calls needs another way.
 */
public final class PdfFile {
    /** Called once, on the thread of the screen. The error is null when the file is complete. */
    public interface Answer {
        void done(Exception error);
    }

    private final PrintDocumentAdapter pages;
    private final File file;
    private final Answer answer;
    private ParcelFileDescriptor out;

    private PdfFile(PrintDocumentAdapter pages, File file, Answer answer) {
        this.pages = pages;
        this.file = file;
        this.answer = answer;
    }

    /** On the thread of the screen. The sheet needs a size, its margins and a resolution. */
    public static void write(PrintDocumentAdapter pages, PrintAttributes sheet, File file, Answer answer) throws IOException {
        PdfFile job = new PdfFile(pages, file, answer);
        PrintDocumentAdapter.LayoutResultCallback laid = job.laid(); // first of all: it is what an Android can refuse
        job.out = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE | ParcelFileDescriptor.MODE_READ_WRITE);
        pages.onStart();
        pages.onLayout(null, sheet, new CancellationSignal(), laid, new Bundle());
    }

    private PrintDocumentAdapter.LayoutResultCallback laid() {
        return new PrintDocumentAdapter.LayoutResultCallback() {
            @Override
            public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                pages.onWrite(new PageRange[]{PageRange.ALL_PAGES}, out, new CancellationSignal(), written());
            }

            @Override
            public void onLayoutFailed(CharSequence error) {
                end(new IOException("no layout: " + error));
            }

            @Override
            public void onLayoutCancelled() {
                end(new IOException("no layout"));
            }
        };
    }

    private PrintDocumentAdapter.WriteResultCallback written() {
        return new PrintDocumentAdapter.WriteResultCallback() {
            @Override
            public void onWriteFinished(PageRange[] ranges) {
                end(ranges == null || ranges.length == 0 ? new IOException("no page") : null);
            }

            @Override
            public void onWriteFailed(CharSequence error) {
                end(new IOException("no page: " + error));
            }

            @Override
            public void onWriteCancelled() {
                end(new IOException("no page"));
            }
        };
    }

    private void end(IOException error) {
        IOException wrong = error;
        try {
            out.close();
        } catch (IOException e) {
            if (wrong == null) wrong = e;
        }
        pages.onFinish();
        if (wrong == null && file.length() == 0) wrong = new IOException("empty");
        if (wrong != null) file.delete();
        answer.done(wrong);
    }
}
