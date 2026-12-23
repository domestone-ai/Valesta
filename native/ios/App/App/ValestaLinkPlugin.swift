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
import UIKit
import Capacitor

/// Carries the sealed messages of the phone link to the computer (src/js/mobile.js), as ValestaLinkPlugin.java on Android.
@objc(ValestaLinkPlugin)
public class ValestaLinkPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ValestaLinkPlugin"
    public let jsName = "ValestaLink"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "post", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "device", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(front), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(covered), name: UIApplication.willResignActiveNotification, object: nil)
    }

    @objc private func front() { LinkCall.front(true) }
    @objc private func covered() { LinkCall.front(false) }

    /// { address, body (base64), timeout } → { status, body (base64) }. Code "noPermission": iOS keeps the local network closed.
    @objc func post(_ call: CAPPluginCall) {
        guard let address = LinkAddress(call.getString("address")) else { call.reject("Not an address of the local network"); return }
        guard let message = Data(base64Encoded: call.getString("body") ?? "") else { call.reject("Not a message"); return }
        let timeout = max(1, Double(call.getInt("timeout") ?? 60000) / 1000)
        LinkCall.post(message, to: address, timeout: timeout) { result in
            switch result {
            case .success(let answer): call.resolve(["status": answer.status, "body": answer.body.base64EncodedString()])
            case .failure(.noPermission): call.reject("iOS keeps the local network closed to Valesta", "noPermission")
            case .failure(let error): call.reject("No answer from the computer: \(error)")
            }
        }
    }

    /// The name of this device, for the computer: { name }. Without a special permission iOS says only «iPhone» or «iPad».
    @objc func device(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["name": UIDevice.current.name]) }
    }
}
