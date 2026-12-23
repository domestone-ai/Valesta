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

import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Carries the sealed messages of the phone link to the computer (src/js/mobile.js, LinkCall.java). The page cannot do it: it has
 * a secure address, and the server of the computer has none.
 */
@CapacitorPlugin(name = "ValestaLink")
public class ValestaLinkPlugin extends Plugin {
    private static final int CONNECT = 4000;

    // A question can wait for its answer while the others pass.
    private final ExecutorService calls = Executors.newCachedThreadPool();

    @Override
    protected void handleOnDestroy() {
        calls.shutdownNow();
    }

    /** { address, body (base64), timeout } → { status, body (base64) } */
    @PluginMethod
    public void post(PluginCall call) {
        final String address = call.getString("address", "");
        final InetSocketAddress target = LinkCall.local(address);
        if (target == null) { call.reject("Not an address of the local network"); return; }
        final byte[] message;
        try {
            message = Base64.decode(call.getString("body", ""), Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("Not a message", e);
            return;
        }
        final int timeout = Math.max(1000, call.getInt("timeout", 60000));
        calls.execute(() -> {
            try (Socket socket = connect(target)) {
                socket.setTcpNoDelay(true);
                socket.setSoTimeout(timeout);
                LinkCall answer = LinkCall.post(socket, address, message);
                call.resolve(new JSObject().put("status", answer.status).put("body", Base64.encodeToString(answer.body, Base64.NO_WRAP)));
            } catch (IOException | RuntimeException e) {
                call.reject("No answer from the computer: " + e.getMessage(), e);
            }
        });
    }

    /** The name of this phone, for the computer: { name } */
    @PluginMethod
    public void device(PluginCall call) {
        String name = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1) name = Settings.Global.getString(getContext().getContentResolver(), Settings.Global.DEVICE_NAME);
        if (name == null || name.trim().isEmpty()) name = Build.MODEL;
        call.resolve(new JSObject().put("name", name));
    }

    // The network that has the address of the computer goes first: a phone on a Wi-Fi without internet uses the mobile network
    // for everything else, and a VPN takes the traffic away. Then the way that Android chooses (also for a phone that is the
    // hotspot of the computer).
    private Socket connect(InetSocketAddress target) throws IOException {
        IOException last = new IOException("no network");
        for (Network network : networks(target.getAddress())) {
            Socket socket = new Socket();
            try {
                if (network != null) network.bindSocket(socket);
                socket.connect(target, CONNECT);
                return socket;
            } catch (IOException e) {
                last = e;
                socket.close();
            }
        }
        throw last;
    }

    private List<Network> networks(InetAddress address) {
        List<Network> list = new ArrayList<>();
        ConnectivityManager all = getContext().getSystemService(ConnectivityManager.class);
        if (all != null) {
            for (Network network : all.getAllNetworks()) {
                LinkProperties about = all.getLinkProperties(network);
                if (about == null) continue;
                for (LinkAddress own : about.getLinkAddresses()) {
                    if (sameNetwork(own.getAddress().getAddress(), address.getAddress(), own.getPrefixLength())) { list.add(network); break; }
                }
            }
        }
        list.add(null);
        return list;
    }

    private static boolean sameNetwork(byte[] a, byte[] b, int bits) {
        if (a.length != b.length) return false;
        for (int i = 0; i < bits; i++) {
            int bit = 0x80 >> (i % 8);
            if ((a[i / 8] & bit) != (b[i / 8] & bit)) return false;
        }
        return bits > 0;
    }
}
