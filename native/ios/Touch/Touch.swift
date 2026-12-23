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
import XCTest

/// The finger of the trials (e2e/ios-touch.e2e.test.js), for what only a real touch shows: the keyboard, the windows and the questions
/// of iOS, the photos of the device, Safari. It asks the Mac for the next step, does it on the screen, in any app, and gives back what
/// it finds. It is an app of its own for the simulator: nothing of it is in Valesta.
@MainActor
final class Touch: XCTestCase {
    private struct Problem: Error, CustomStringConvertible { let description: String }

    private var issue: String? // what a touch could not do: the Mac hears it, and the trial goes on

    nonisolated override func record(_ issue: XCTIssue) {
        MainActor.assumeIsolated { self.issue = issue.compactDescription }
    }

    func testSteps() throws {
        let mac = try XCTUnwrap(LinkAddress(ProcessInfo.processInfo.environment["VALESTA_TOUCH"]), "VALESTA_TOUCH=127.0.0.1:port")
        continueAfterFailure = true
        var result: [String: Any] = ["id": 0]
        while let step = next(result, from: mac), step["kind"] as? String != "end" {
            result = ["id": step["id"] as? Int ?? 0]
            issue = nil
            do {
                let value = try act(step)
                if let issue { throw Problem(description: issue) }
                result["value"] = value
            } catch {
                result["error"] = "\(error)"
            }
        }
    }

    /// Gives back what the last step gave, and takes the next one; nil when the Mac has gone.
    private func next(_ result: [String: Any], from mac: LinkAddress) -> [String: Any]? {
        let body = (try? JSONSerialization.data(withJSONObject: result)) ?? Data("{}".utf8)
        for _ in 0..<20 {
            let come = expectation(description: "a step")
            var step: [String: Any]?
            LinkCall.post(body, to: mac, path: "/touch", timeout: 60) { answer in
                let got = (try? answer.get()).flatMap { try? JSONSerialization.jsonObject(with: $0.body) as? [String: Any] }
                DispatchQueue.main.async { step = got; come.fulfill() }
            }
            wait(for: [come], timeout: 90)
            if let step { return step }
        }
        return nil
    }

    private func act(_ step: [String: Any]) throws -> Any {
        let app = XCUIApplication(bundleIdentifier: step["app"] as? String ?? "com.domestone.valesta")
        switch step["kind"] as? String {
        case "tap":
            if let at = step["at"] as? [Double] { point(at, of: app).tap() } else { try press(find(step, in: app), in: app) }
        case "hold":
            if let at = step["at"] as? [Double] { point(at, of: app).press(forDuration: 1.2) } else { try find(step, in: app).press(forDuration: 1.2) }
        case "drag":
            guard let from = step["from"] as? [Double], let to = step["to"] as? [Double] else { throw Problem(description: "from where to where?") }
            point(from, of: app).press(forDuration: 0.05, thenDragTo: point(to, of: app))
        case "type":
            app.typeText(step["text"] as? String ?? "")
        case "see": // all that has a name, with its place
            return try seen(app.snapshot())
        case "wait": // for one of the names
            return try find(step, in: app).label
        case "ahead": // is this app the one that the person sees?
            return app.wait(for: .runningForeground, timeout: step["time"] as? Double ?? 10)
        case "audit": // what the accessibility check of Apple finds on the screen: names, sizes, contrast
            var found: [String] = []
            try app.performAccessibilityAudit(for: [.sufficientElementDescription, .hitRegion, .contrast, .trait]) { issue in
                let place = issue.element.map { "\($0.label.prefix(40)) \($0.elementType.rawValue) \($0.frame.integral)" } ?? ""
                found.append("\(issue.compactDescription): \(place)")
                return true // the Mac decides
            }
            return found
        case "home":
            XCUIDevice.shared.press(.home)
        case "turn":
            let ways: [String: UIDeviceOrientation] = ["left": .landscapeLeft, "right": .landscapeRight, "down": .portraitUpsideDown]
            XCUIDevice.shared.orientation = ways[step["to"] as? String ?? ""] ?? .portrait
        case "front":
            app.activate()
        case "none":
            break
        default:
            throw Problem(description: "an unknown step")
        }
        return ""
    }

    private func point(_ at: [Double], of app: XCUIApplication) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: at[0], dy: at[1]))
    }

    /// The first element with one of the names; o.type narrows it, o.number takes another one of the same name.
    private func find(_ step: [String: Any], in app: XCUIApplication) throws -> XCUIElement {
        let names = step["names"] as? [String] ?? []
        let kinds: [String: XCUIElement.ElementType] = ["button": .button, "cell": .cell, "image": .image, "text": .staticText, "field": .textField, "key": .key, "switch": .switch]
        let named = NSPredicate(format: "label IN %@ OR identifier IN %@", argumentArray: [names, names])
        let same = app.descendants(matching: kinds[step["type"] as? String ?? ""] ?? .any).matching(named)
        let element = same.element(boundBy: step["number"] as? Int ?? 0)
        guard element.waitForExistence(timeout: step["time"] as? Double ?? 10) else {
            let there = ((try? seen(app.snapshot())) ?? []).compactMap { $0["label"] as? String }.filter { $0.count < 60 }
            throw Problem(description: "not on the screen: \(names.joined(separator: ", ")). There is: \(there.suffix(60).joined(separator: " | "))")
        }
        return element
    }

    /// As a person: waits until a window that comes up stands still, and moves the list when the name is lower than the screen.
    private func press(_ element: XCUIElement, in app: XCUIApplication) {
        let screen = app.frame
        for _ in 0..<5 where still(element).midY > screen.maxY - 24 {
            let x = Double(screen.midX)
            point([x, Double(screen.maxY) * 0.8], of: app).press(forDuration: 0.05, thenDragTo: point([x, Double(screen.maxY) * 0.35], of: app))
        }
        if element.isHittable { element.tap() } else { element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    }

    /// Where the element is, once it has stopped.
    private func still(_ element: XCUIElement) -> CGRect {
        var last = CGRect.null
        for _ in 0..<20 {
            let now = element.frame
            if now == last { break }
            last = now
            RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.1))
        }
        return last
    }

    private func seen(_ part: any XCUIElementSnapshot) -> [[String: Any]] {
        let names = ["label": part.label, "id": part.identifier, "value": part.value.map { "\($0)" } ?? "", "hint": part.placeholderValue ?? ""].filter { !$0.value.isEmpty }
        let frame = part.frame
        var all: [[String: Any]] = []
        if !names.isEmpty {
            var one: [String: Any] = names
            one["type"] = part.elementType.rawValue
            one["at"] = [frame.minX, frame.minY, frame.width, frame.height].map { $0.isFinite ? Double($0.rounded()) : 0 }
            one["on"] = part.isEnabled
            all.append(one)
        }
        for child in part.children { all += seen(child) }
        return all
    }
}
