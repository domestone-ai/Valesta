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
#if DEBUG
import UIKit
import Capacitor

/// For the trials in the simulator (e2e/ios-kit.js), never in the app that people get: it asks the Mac for the next step, does it in
/// the page or in the app and gives back the result. It starts only with VALESTA_TRIAL=127.0.0.1:port in the environment.
final class TrialDriver {
    private static var running: TrialDriver?

    private let mac: LinkAddress
    private weak var screen: CAPBridgeViewController?

    static func start(_ screen: CAPBridgeViewController) {
        guard running == nil, let mac = LinkAddress(ProcessInfo.processInfo.environment["VALESTA_TRIAL"]) else { return }
        let listen = "window.__trialErrors = [];"
            + "addEventListener('error', (e) => window.__trialErrors.push(String(e.error && e.error.stack || e.message)));"
            + "addEventListener('unhandledrejection', (e) => window.__trialErrors.push(String(e.reason && e.reason.stack || e.reason)));"
        // A simulated iPad has the keyboard of the Mac: the trials want the one on the screen, as on an iPad alone.
        let layout = NSSelectorFromString("setHardwareLayout:")
        UITextInputMode.activeInputModes.filter { $0.responds(to: layout) }.forEach { $0.perform(layout, with: nil) }
        screen.webView?.configuration.userContentController.addUserScript(WKUserScript(source: listen, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let driver = TrialDriver(mac, screen)
        running = driver
        driver.next(["id": 0])
    }

    private init(_ mac: LinkAddress, _ screen: CAPBridgeViewController) {
        self.mac = mac
        self.screen = screen
    }

    /// Gives back what the last step gave, and takes the next one.
    private func next(_ result: [String: Any]) {
        let body = (try? JSONSerialization.data(withJSONObject: result)) ?? Data("{}".utf8)
        LinkCall.post(body, to: mac, path: "/trial", timeout: 60) { answer in
            DispatchQueue.main.async {
                if case .success(let a) = answer, let step = try? JSONSerialization.jsonObject(with: a.body) as? [String: Any] {
                    self.run(step)
                } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { self.next(result) }
                }
            }
        }
    }

    private func run(_ step: [String: Any]) {
        let id = step["id"] as? Int ?? 0
        let give = { (value: Any) in self.next(["id": id, "value": value]) }
        let fail = { (error: Any) in self.next(["id": id, "error": "\(error)"]) }
        guard let screen, let web = screen.webView else { fail("no page"); return }
        switch step["kind"] as? String {
        case "js": // code that returns a text
            web.callAsyncJavaScript(step["code"] as? String ?? "", arguments: step["args"] as? [String: Any] ?? [:], in: nil, in: .page) { result in
                switch result {
                case .success(let value): give(value as? String ?? "")
                case .failure(let error): fail((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)
                }
            }
        case "open": // as iOS does when another app opens an address or a file with this one
            guard let url = URL(string: step["url"] as? String ?? "") else { fail("not an address"); return }
            NotificationCenter.default.post(name: .capacitorOpenURL, object: ["url": url, "options": [String: Any]()] as [String: Any])
            give("")
        case "look":
            give(look(screen, web))
        case "close": // the window over the page, as when the person goes back
            guard let over = screen.presentedViewController else { fail("no window"); return }
            over.dismiss(animated: false) {
                if let picker = over as? UIDocumentPickerViewController { picker.delegate?.documentPickerWasCancelled?(picker) }
                give("")
            }
        default: // nothing to do for now
            next(["id": 0])
        }
    }

    private func look(_ screen: CAPBridgeViewController, _ web: WKWebView) -> [String: Any] {
        func hex(_ color: UIColor?) -> String {
            var (r, g, b, a): (CGFloat, CGFloat, CGFloat, CGFloat) = (0, 0, 0, 0)
            guard let color, color.getRed(&r, green: &g, blue: &b, alpha: &a) else { return "" }
            return String(format: "#%02X%02X%02X", Int((r * 255).rounded()), Int((g * 255).rounded()), Int((b * 255).rounded()))
        }
        let edge = screen.view.safeAreaInsets
        let room = screen.view.bounds.size
        return [
            "bars": screen.preferredStatusBarStyle == .lightContent ? "light" : "dark",
            "around": hex(web.scrollView.backgroundColor),
            "window": screen.presentedViewController.map { String(describing: type(of: $0)) } ?? "",
            "edges": [edge.top, edge.right, edge.bottom, edge.left].map { Double($0) },
            "room": [Double(room.width), Double(room.height)],
            "keyboard": Double(screen.parent?.view.keyboardLayoutGuide.layoutFrame.height ?? 0),
            "covered": (screen as? ValestaViewController)?.cover != nil,
            "home": NSHomeDirectory()
        ]
    }
}
#endif
