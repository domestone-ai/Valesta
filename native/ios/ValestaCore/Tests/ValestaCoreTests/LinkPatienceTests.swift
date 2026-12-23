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
import XCTest
@testable import ValestaCore

/// How long the app waits for the computer. At the first use iOS asks the person about the local network: its question stands over
/// the app, and until the answer the network is refused.
final class LinkPatienceTests: XCTestCase {
    func testAComputerThatIsNotThere() {
        var wait = LinkPatience()
        XCTAssertEqual(wait.step(now: 10, denied: false, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 13.9, denied: false, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 14.1, denied: false, inFront: true), .noAnswer)
    }

    func testThePersonReadsTheQuestionAndSaysYes() {
        var wait = LinkPatience()
        XCTAssertEqual(wait.step(now: 0, denied: false, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 0.3, denied: true, inFront: true), .wait)
        for now in stride(from: 0.6, to: 60, by: 0.3) { XCTAssertEqual(wait.step(now: now, denied: true, inFront: false), .wait) }
        XCTAssertEqual(wait.step(now: 60, denied: true, inFront: true), .again, "after the answer a new attempt")
        XCTAssertEqual(wait.step(now: 60.3, denied: false, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 63.5, denied: false, inFront: true), .wait, "the time starts from the answer")
        XCTAssertEqual(wait.step(now: 64.5, denied: false, inFront: true), .noAnswer)
    }

    func testThePersonSaysNo() {
        var wait = LinkPatience()
        XCTAssertEqual(wait.step(now: 0, denied: true, inFront: false), .wait)
        XCTAssertEqual(wait.step(now: 5, denied: true, inFront: true), .again)
        XCTAssertEqual(wait.step(now: 6, denied: true, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 7.1, denied: true, inFront: true), .noPermission)
    }

    func testRefusedInTheSettingsNoQuestionComes() {
        var wait = LinkPatience()
        XCTAssertEqual(wait.step(now: 0, denied: false, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 0.2, denied: true, inFront: true), .wait)
        XCTAssertEqual(wait.step(now: 1.5, denied: true, inFront: true), .wait, "the question can still come")
        XCTAssertEqual(wait.step(now: 2.3, denied: true, inFront: true), .noPermission)
    }
}
