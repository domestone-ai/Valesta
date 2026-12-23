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

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

/** The message of the phone link to the computer, with a small server on this computer: ./gradlew testDebugUnitTest */
public class LinkCallTest {
    /** Answers one connection with the given text and bytes, after it has read the whole request. */
    private static final class Server implements AutoCloseable {
        final ServerSocket socket = new ServerSocket(0, 1, InetAddress.getLoopbackAddress());
        final AtomicReference<byte[]> request = new AtomicReference<>();
        final Thread thread;

        Server(String head, byte[] body, int bodyLength) throws IOException {
            thread = new Thread(() -> {
                try (Socket s = socket.accept()) {
                    InputStream in = s.getInputStream();
                    ByteArrayOutputStream got = new ByteArrayOutputStream();
                    int end = -1;
                    while (end < 0 || got.size() < end + bodyLength) {
                        int b = in.read();
                        if (b < 0) break;
                        got.write(b);
                        if (end < 0 && got.toString("ISO-8859-1").endsWith("\r\n\r\n")) end = got.size();
                    }
                    request.set(got.toByteArray());
                    s.getOutputStream().write(head.getBytes(StandardCharsets.US_ASCII));
                    s.getOutputStream().write(body);
                    s.getOutputStream().flush();
                } catch (IOException e) {
                    // the test sees the missing answer
                }
            });
            thread.start();
        }

        Socket connect() throws IOException { return new Socket(InetAddress.getLoopbackAddress(), socket.getLocalPort()); }

        @Override
        public void close() throws Exception { socket.close(); thread.join(2000); }
    }

    @Test
    public void onlyAddressesOfALocalNetwork() {
        for (String a : new String[]{"192.168.1.101:47800", "10.0.2.2:47800", "172.16.0.4:47809", "172.31.255.1:1024", "169.254.3.4:47800", "100.64.0.1:47800", "100.127.9.9:47800", "127.0.0.1:47800"}) assertNotNull(a, LinkCall.local(a));
        for (String a : new String[]{"8.8.8.8:47800", "172.32.0.1:47800", "100.128.0.1:47800", "192.169.0.1:47800", "192.168.1.101", "192.168.1.300:47800", "192.168.1.1:70000", "example.com:47800", "192.168.1.1:47800/x", "::1:47800", "", null}) assertNull(a, LinkCall.local(a));
        assertEquals(47800, LinkCall.local("192.168.1.101:47800").getPort());
        assertEquals("192.168.1.101", LinkCall.local("192.168.1.101:47800").getAddress().getHostAddress());
    }

    @Test
    public void sendsTheMessageAndReadsTheAnswer() throws Exception {
        byte[] message = new byte[200000];
        for (int i = 0; i < message.length; i++) message[i] = (byte) (i * 7);
        byte[] answer = {1, 0, -1, 13, 10};
        try (Server server = new Server("HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\ncontent-length: 5\r\nConnection: close\r\n\r\n", answer, message.length); Socket s = server.connect()) {
            LinkCall r = LinkCall.post(s, "192.168.1.101:47800", message);
            assertEquals(200, r.status);
            assertArrayEquals(answer, r.body);
            byte[] got = server.request.get();
            String head = new String(got, 0, got.length - message.length, StandardCharsets.US_ASCII);
            assertTrue(head, head.startsWith("POST /link HTTP/1.1\r\nHost: 192.168.1.101:47800\r\n"));
            assertTrue(head, head.contains("\r\nContent-Length: 200000\r\n") && head.endsWith("\r\n\r\n"));
            byte[] sent = new byte[message.length];
            System.arraycopy(got, got.length - message.length, sent, 0, message.length);
            assertArrayEquals(message, sent);
        }
    }

    @Test
    public void aRefusalKeepsItsNumber() throws Exception {
        try (Server server = new Server("HTTP/1.1 403 Forbidden\r\nContent-Length: 10\r\n\r\n", "Not opened".getBytes(StandardCharsets.US_ASCII), 3); Socket s = server.connect()) {
            assertEquals(403, LinkCall.post(s, "10.0.0.2:47800", new byte[3]).status);
        }
    }

    @Test
    public void anAnswerThatStopsHalfwayIsAnError() throws Exception {
        try (Server server = new Server("HTTP/1.1 200 OK\r\nContent-Length: 50\r\n\r\n", new byte[20], 3); Socket s = server.connect()) {
            assertThrows(IOException.class, () -> LinkCall.post(s, "10.0.0.2:47800", new byte[3]));
        }
    }

    @Test
    public void somethingElseThanTheComputerIsAnError() throws Exception {
        for (String head : new String[]{"SSH-2.0-x\r\n\r\n", "HTTP/1.1 200 OK\r\n\r\n", "HTTP/1.1 200 OK\r\nContent-Length: 999999999999\r\n\r\n", "HTTP/1.1 200 OK\r\nContent-Length: -4\r\n\r\n", ""}) {
            try (Server server = new Server(head, new byte[0], 3); Socket s = server.connect()) {
                assertThrows(head, IOException.class, () -> LinkCall.post(s, "10.0.0.2:47800", new byte[3]));
            }
        }
    }
}
