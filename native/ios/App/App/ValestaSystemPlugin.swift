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
import AVFoundation
import CoreLocation
import Capacitor

/// What the page needs from iOS: the colours around it, the files and the valesta:// addresses that other apps open with Valesta,
/// a file saved in the folder that the person chooses, the position, the way to the settings. As ValestaSystemPlugin.java on Android.
@objc(ValestaSystemPlugin)
public class ValestaSystemPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ValestaSystemPlugin"
    public let jsName = "ValestaSystem"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "theme", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "opened", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveAs", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "position", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "camera", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "settings", returnType: CAPPluginReturnPromise)
    ]

    private static let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    private static let inbox = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("Inbox", isDirectory: true)

    private var pending: URL? // only on the main thread
    private var saving: CAPPluginCall? // the same
    private var finder: PlaceFinder? // the same
    private var waiting: [CAPPluginCall] = [] // the same: who waits for the position

    override public func load() {
        // The address that started the app arrives here too, when the page is on the screen.
        NotificationCenter.default.addObserver(self, selector: #selector(openedFromOutside), name: .capacitorOpenURL, object: nil)
    }

    @objc private func openedFromOutside(_ notification: Notification) {
        guard let url = (notification.object as? [String: Any])?["url"] as? URL else { return }
        DispatchQueue.main.async {
            self.pending = url
            self.notifyListeners("opened", data: [:])
        }
    }

    /// The app has its own light and dark theme: what is around the page follows the page, not the phone.
    @objc func theme(_ call: CAPPluginCall) {
        guard let c = BarColor(call.getString("color")) else { call.reject("Not a colour"); return }
        let isDark = call.getBool("dark") ?? false
        DispatchQueue.main.async {
            let color = UIColor(red: c.red, green: c.green, blue: c.blue, alpha: 1)
            self.bridge?.statusBarStyle = isDark ? .lightContent : .darkContent
            if let web = self.bridge?.webView {
                web.window?.backgroundColor = color
                web.backgroundColor = color
                web.scrollView.backgroundColor = color
                web.underPageBackgroundColor = color
            }
            call.resolve()
        }
    }

    /// What another app asked to open, once: { link } for a valesta:// address, { name, path } for a file (a copy in the cache), or nothing.
    @objc func opened(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            (self.bridge?.viewController as? ValestaViewController)?.uncover()
            let url = self.pending
            self.pending = nil
            guard let url else { call.resolve(); return }
            DispatchQueue.global(qos: .userInitiated).async {
                let isBorrowed = url.startAccessingSecurityScopedResource()
                defer { if isBorrowed { url.stopAccessingSecurityScopedResource() } }
                do {
                    switch try Opened.take(url, into: Self.cache.appendingPathComponent("opened", isDirectory: true), inbox: Self.inbox) {
                    case .link(let address)?: call.resolve(["link": address])
                    case .file(let name, let copy)?: call.resolve(["name": name, "path": copy.absoluteString])
                    case nil: call.resolve()
                    }
                } catch {
                    call.reject("The file cannot be read: \(error.localizedDescription)")
                }
            }
        }
    }

    /// Saves a file of the cache where the person chooses (On My iPhone, iCloud Drive, …): { saved: true, name }, or false when they go back.
    @objc func saveAs(_ call: CAPPluginCall) {
        guard let file = AppFiles.file(call.getString("path"), in: Self.cache) else { call.reject("The file is not in the cache of the app"); return }
        DispatchQueue.main.async {
            guard self.saving == nil, let screen = self.bridge?.viewController else { call.reject("Another window is open"); return }
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            self.saving = call
            screen.present(picker, animated: true) { picker.presentationController?.delegate = self }
        }
    }

    private func saved(_ url: URL?) {
        saving?.resolve(url.map { ["saved": true, "name": $0.lastPathComponent] } ?? ["saved": false])
        saving = nil
    }

    /// Where the device is, once, when the person asks for it: { lat, lon, accuracy } (metres). WebKit would ask twice, and the second
    /// time in the name of «localhost». The code «noPermission» says that the person has refused: iOS does not ask again.
    @objc func position(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.waiting.append(call)
            // Every press looks again: iOS may never answer the first one, when the app went behind another one meanwhile.
            self.finder = PlaceFinder { place, refused in
                let calls = self.waiting
                self.waiting = []
                self.finder = nil
                for call in calls {
                    if let place { call.resolve(["lat": place.coordinate.latitude, "lon": place.coordinate.longitude, "accuracy": place.horizontalAccuracy]) } else { call.reject("No position", refused ? "noPermission" : nil) }
                }
            }
        }
    }

    /// Whether the person lets Valesta use the camera: { allowed }. Without it no photo can come from the camera, and the page says why.
    /// A person whom iOS has not asked yet has not refused.
    @objc func camera(_ call: CAPPluginCall) {
        let status = AVCaptureDevice.authorizationStatus(for: .video)
        call.resolve(["allowed": status != .denied && status != .restricted])
    }

    /// The page of Valesta in the settings of iOS: there the person opens what they had refused (local network, position, camera).
    @objc func settings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else { call.reject("No settings"); return }
            UIApplication.shared.open(url) { _ in call.resolve() }
        }
    }
}

extension ValestaSystemPlugin: UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { saved(urls.first) }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { saved(nil) }
    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { saved(nil) }
}

/// One reading of the position, after the permission.
private final class PlaceFinder: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var done: ((CLLocation?, Bool) -> Void)?

    init(done: @escaping (_ place: CLLocation?, _ refused: Bool) -> Void) {
        self.done = done
        super.init()
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.delegate = self // iOS says at once how the permission is
    }

    private func end(_ place: CLLocation?, refused: Bool = false) {
        done?(place, refused)
        done = nil
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: manager.requestLocation()
        default: end(nil, refused: true)
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) { end(locations.last) }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { end(nil, refused: (error as? CLError)?.code == .denied) }
}
