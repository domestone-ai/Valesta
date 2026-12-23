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

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * One message to the small server of the computer (desktop/hub.js): POST /link over a plain socket. The rest of the app stays
 * without unencrypted connections; what goes here is a box that is sealed already (src/js/sealed.js), and only to an address of
 * the local network.
 */
final class LinkCall {
    /** The same limit as the server. */
    private static final int MAX = 96 * 1024 * 1024;
    private static final int MAX_LINE = 8 * 1024;
    private static final Pattern ADDRESS = Pattern.compile("(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3}):(\\d{2,5})");

    final int status;
    final byte[] body;

    private LinkCall(int status, byte[] body) {
        this.status = status;
        this.body = body;
    }

    /** The address, when it is one of a local network (as Link.isLocal in src/js/link.js); else null. No name is looked up. */
    static InetSocketAddress local(String address) {
        Matcher m = ADDRESS.matcher(address == null ? "" : address);
        if (!m.matches()) return null;
        int[] n = new int[5];
        for (int i = 0; i < 5; i++) n[i] = Integer.parseInt(m.group(i + 1));
        if (n[0] > 255 || n[1] > 255 || n[2] > 255 || n[3] > 255 || n[4] > 65535) return null;
        boolean near = n[0] == 10 || n[0] == 127 || (n[0] == 172 && n[1] >= 16 && n[1] < 32) || (n[0] == 192 && n[1] == 168)
                || (n[0] == 169 && n[1] == 254) || (n[0] == 100 && n[1] >= 64 && n[1] < 128);
        if (!near) return null;
        try {
            return new InetSocketAddress(InetAddress.getByAddress(new byte[]{(byte) n[0], (byte) n[1], (byte) n[2], (byte) n[3]}), n[4]);
        } catch (UnknownHostException e) {
            return null;
        }
    }

    static LinkCall post(Socket socket, String address, byte[] message) throws IOException {
        OutputStream out = new BufferedOutputStream(socket.getOutputStream(), 64 * 1024);
        out.write(("POST /link HTTP/1.1\r\nHost: " + address + "\r\nContent-Type: application/octet-stream\r\nContent-Length: " + message.length
                + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(message);
        out.flush();

        InputStream in = new BufferedInputStream(socket.getInputStream(), 64 * 1024);
        Matcher first = Pattern.compile("HTTP/1\\.[01] (\\d{3})(?: .*)?").matcher(line(in));
        if (!first.matches()) throw new IOException("Not the computer");
        long length = -1;
        for (String header = line(in); !header.isEmpty(); header = line(in)) {
            if (header.regionMatches(true, 0, "Content-Length:", 0, 15)) {
                try {
                    length = Long.parseLong(header.substring(15).trim());
                } catch (NumberFormatException e) {
                    throw new IOException("Not the computer", e);
                }
            }
        }
        if (length < 0 || length > MAX) throw new IOException("Not the computer");
        byte[] body = new byte[(int) length];
        for (int got = 0; got < body.length; ) {
            int n = in.read(body, got, body.length - got);
            if (n < 0) throw new EOFException("The answer stopped");
            got += n;
        }
        return new LinkCall(Integer.parseInt(first.group(1)), body);
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder text = new StringBuilder();
        for (int c = in.read(); c != '\n'; c = in.read()) {
            if (c < 0) throw new EOFException("The answer stopped");
            if (text.length() >= MAX_LINE) throw new IOException("Not the computer");
            text.append((char) c);
        }
        int end = text.length();
        if (end > 0 && text.charAt(end - 1) == '\r') text.setLength(end - 1);
        return text.toString();
    }
}
