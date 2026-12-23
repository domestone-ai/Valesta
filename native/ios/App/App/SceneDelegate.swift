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
            page.view.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
        ])
        page.didMove(toParent: self)
        // The parts of the page scroll, never the page: WebKit would move it by the room that the keyboard has already taken.
        still = page.webView?.scrollView.observe(\.contentOffset) { scroll, _ in
            MainActor.assumeIsolated { if scroll.contentOffset != .zero { scroll.contentOffset = .zero } }
        }
    }

    override var childForStatusBarStyle: UIViewController? { page }
    override var childForStatusBarHidden: UIViewController? { page }
}

/// The page of Valesta (src/, built by build.py) and what it needs from iOS.
class ValestaViewController: CAPBridgeViewController {
    /// The launch picture, over the page until the page has drawn itself: nobody sees an empty screen.
    private var cover: UIView?

    override open func viewDidLoad() {
        super.viewDidLoad()
        guard let picture = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        picture.frame = view.bounds
        picture.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(picture)
        cover = picture
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in self?.fade() } // also when the page does not ask
    }

    /// The page is there (ValestaSystem.opened, the first thing that it asks). It learns how much room the clock takes a moment after its
    /// first drawing: the picture waits for that, a second at most.
    func uncover() {
        let wait = """
        const edge = document.createElement('i');
        edge.style.cssText = 'position: fixed; visibility: hidden; height: env(safe-area-inset-top, 0px)';
        document.body.append(edge);
        for (let i = 0; i < 60 && Math.abs(edge.offsetHeight - top) > 1; i += 1) await new Promise(requestAnimationFrame);
        edge.remove();
        """
        webView?.callAsyncJavaScript(wait, arguments: ["top": Double(view.safeAreaInsets.top)], in: nil, in: .page) { [weak self] _ in self?.fade() }
    }

    private func fade() {
        guard let picture = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.2, delay: 0.05, animations: { picture.alpha = 0 }, completion: { _ in picture.removeFromSuperview() })
    }

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ValestaLinkPlugin())
        bridge?.registerPluginInstance(ValestaSystemPlugin())
        bridge?.registerPluginInstance(ValestaPrintPlugin())
        #if DEBUG
        TrialDriver.start(self)
        #endif
    }
}
