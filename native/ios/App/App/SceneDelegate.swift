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
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = RoomViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The room of the page: the screen, or what the keyboard leaves of it. Otherwise iOS pushes the whole page up, and its top goes under
/// the clock.
class RoomViewController: UIViewController {
    private let page = ValestaViewController()
    private var still: NSKeyValueObservation?
    private lazy var whole = page.view.bottomAnchor.constraint(equalTo: view.bottomAnchor)
    private lazy var above = page.view.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
    private var isWriting = false { didSet { fit() } }
    private var hasKeyboard = false { didSet { fit() } }

    override func viewDidLoad() {
        super.viewDidLoad()
        addChild(page)
        view.addSubview(page.view)
        page.view.translatesAutoresizingMaskIntoConstraints = false
        view.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            page.view.topAnchor.constraint(equalTo: view.topAnchor),
            page.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            page.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            whole
        ])
        page.didMove(toParent: self)
        page.writes = { [weak self] on in self?.isWriting = on }
        let news = NotificationCenter.default
        news.addObserver(self, selector: #selector(keyboardComes), name: UIResponder.keyboardWillShowNotification, object: nil)
        news.addObserver(self, selector: #selector(keyboardGoes), name: UIResponder.keyboardWillHideNotification, object: nil)
        // The parts of the page scroll, never the page: WebKit would move it by the room that the keyboard has already taken.
        still = page.webView?.scrollView.observe(\.contentOffset) { scroll, _ in
            MainActor.assumeIsolated { if scroll.contentOffset != .zero { scroll.contentOffset = .zero } }
        }
    }

    @objc private func keyboardComes() { hasKeyboard = true }

    /// The page has the whole screen again at once, behind the keyboard that goes: in one step, and not one for every movement of it.
    @objc private func keyboardGoes() {
        hasKeyboard = false
        UIView.performWithoutAnimation { view.layoutIfNeeded() }
    }

    /// The keyboard counts while a person writes. After that iOS can still keep the room of the bar that was above it, with nothing there.
    private func fit() {
        let isShort = isWriting && hasKeyboard
        guard above.isActive != isShort else { return }
        (isShort ? whole : above).isActive = false
        (isShort ? above : whole).isActive = true
    }

    override var childForStatusBarStyle: UIViewController? { page }
    override var childForStatusBarHidden: UIViewController? { page }
}

/// The page of Valesta (src/, built by build.py) and what it needs from iOS.
class ValestaViewController: CAPBridgeViewController {
    /// A person begins to write in a field of the page, or it is over.
    var writes: ((Bool) -> Void)?
    /// The launch picture, over the page until the page has drawn itself: nobody sees an empty screen.
    private(set) var cover: UIView?
    /// In the page, before anything else: says when a field has the focus, and at every start, to have its room (tellRoom).
    private static let says = """
    (() => {
      const field = 'textarea, [contenteditable], input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=color], [type=button])';
      let said = null;
      const say = () => {
        const now = !!document.activeElement && document.activeElement.matches(field);
        if (now !== said) webkit.messageHandlers.room.postMessage(said = now);
      };
      addEventListener('focusin', say);
      addEventListener('focusout', () => setTimeout(say, 100)); // from a field to the next one nothing moves
      addEventListener('resize', say);
      say();
    })();
    """

    override open func viewDidLoad() {
        super.viewDidLoad()
        guard let picture = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        picture.frame = view.bounds
        picture.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(picture)
        cover = picture
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in self?.fade() } // also when the page does not ask
    }

    /// The page is there (ValestaSystem.opened, the first thing that it asks): the picture goes when the page is drawn in its room.
    func uncover() {
        tellRoom { [weak self] in self?.fade() }
    }

    /// The room of the clock, of the island and of the home bar, for the style of the page (--safe-area-inset-top, as in the Android app).
    /// WebKit gives it too, env(safe-area-inset-top), but a moment after the first drawing: the page would be seen to move.
    private func tellRoom(_ drawn: (() -> Void)? = nil) {
        let room = view.safeAreaInsets
        let sides = ["top": room.top, "right": room.right, "bottom": room.bottom, "left": room.left].mapValues { Double($0) }
        let code = """
        for (const side in sides) document.documentElement.style.setProperty(`--safe-area-inset-${side}`, `${sides[side]}px`);
        await new Promise((end) => requestAnimationFrame(() => requestAnimationFrame(end)));
        """
        webView?.callAsyncJavaScript(code, arguments: ["sides": sides], in: nil, in: .page) { _ in drawn?() }
    }

    override open func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        tellRoom()
    }

    private func fade() {
        guard let picture = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.2, delay: 0.05, animations: { picture.alpha = 0 }, completion: { _ in picture.removeFromSuperview() })
    }

    /// Who has larger letters on the iPad has them here too: WebKit enlarges the letters of a page (src/js/layout.js) only when it opens
    /// it as on a phone, and an iPad opens it as on a computer. For who has the usual letters nothing changes.
    override open func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        if UIApplication.shared.preferredContentSizeCategory > .large {
            configuration.defaultWebpagePreferences.preferredContentMode = .mobile
        }
        return configuration
    }

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ValestaLinkPlugin())
        bridge?.registerPluginInstance(ValestaSystemPlugin())
        bridge?.registerPluginInstance(ValestaPrintPlugin())
        if let content = webView?.configuration.userContentController {
            let ear = Ear { [weak self] said in
                self?.writes?(said as? Bool ?? false)
                self?.tellRoom()
            }
            content.add(ear, name: "room")
            content.addUserScript(WKUserScript(source: Self.says, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #if DEBUG
        TrialDriver.start(self)
        #endif
    }
}

/// Hears what the page says. The page keeps it for ever, and with it only what it was given.
private final class Ear: NSObject, WKScriptMessageHandler {
    private let heard: (Any) -> Void

    init(_ heard: @escaping (Any) -> Void) { self.heard = heard }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { heard(message.body) }
}
