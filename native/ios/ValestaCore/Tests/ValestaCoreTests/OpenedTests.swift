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
import Foundation
import XCTest
@testable import ValestaCore

/// What another app gives to Valesta: a valesta:// address or a file, of which the page gets a copy in the cache.
final class OpenedTests: XCTestCase {
    private var top = URL(fileURLWithPath: "/")
    private var cache: URL { top.appendingPathComponent("Caches/opened", isDirectory: true) }
    private var inbox: URL { top.appendingPathComponent("Documents/Inbox", isDirectory: true) }

    override func setUpWithError() throws {
        top = FileManager.default.temporaryDirectory.appendingPathComponent("valesta-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: inbox, withIntermediateDirectories: true)
    }

    override func tearDown() { try? FileManager.default.removeItem(at: top) }

    private func put(_ text: String, _ url: URL) throws -> URL { try Data(text.utf8).write(to: url); return url }

    func testAnAddressOfTheLink() throws {
        let address = "valesta://link/v1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA?h=192.168.1.7:47800"
        XCTAssertEqual(try Opened.take(try XCTUnwrap(URL(string: address)), into: cache, inbox: inbox), .link(address))
    }

    func testAFileOfTheInboxIsMovedToTheCache() throws {
        let file = try put("{\"a\":1}", inbox.appendingPathComponent("Via Prova 7 n° 2.json"))
        guard case .file(let name, let copy)? = try Opened.take(file, into: cache, inbox: inbox) else { return XCTFail("no file") }
        XCTAssertEqual(name, "Via Prova 7 n° 2.json")
        XCTAssertEqual(try String(contentsOf: copy, encoding: .utf8), "{\"a\":1}")
        XCTAssertEqual(copy.deletingLastPathComponent().lastPathComponent, "opened")
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.path), "iOS keeps the inbox for ever: nobody else empties it")
    }

    func testTheFileOfAnotherAppStaysWhereItIsAndTheLastOneWins() throws {
        let first = try put("1", top.appendingPathComponent("first.json"))
        let second = try put("2", top.appendingPathComponent("second.json"))
        _ = try Opened.take(first, into: cache, inbox: inbox)
        guard case .file(let name, let copy)? = try Opened.take(second, into: cache, inbox: inbox) else { return XCTFail("no file") }
        XCTAssertEqual(name, "second.json")
        XCTAssertEqual(try String(contentsOf: copy, encoding: .utf8), "2")
        XCTAssertTrue(FileManager.default.fileExists(atPath: first.path) && FileManager.default.fileExists(atPath: second.path))
    }

    func testNothingElse() throws {
        XCTAssertNil(try Opened.take(try XCTUnwrap(URL(string: "https://example.com/a.json")), into: cache, inbox: inbox))
        XCTAssertThrowsError(try Opened.take(inbox.appendingPathComponent("missing.json"), into: cache, inbox: inbox))
        XCTAssertThrowsError(try Opened.take(inbox, into: cache, inbox: inbox), "a folder")
        let large = try put("12345", top.appendingPathComponent("large.json"))
        XCTAssertThrowsError(try Opened.take(large, into: cache, inbox: inbox, largest: 4))
    }

    func testTheColourOfTheBars() {
        XCTAssertEqual(BarColor("#FF8000"), BarColor(red: 1, green: 128.0 / 255, blue: 0))
        XCTAssertEqual(BarColor("#fffdfa")?.red, 1)
        for text in ["", "FF8000", "#FF80", "#FF80000", "#GG8000", "#+F8000", "red", nil] { XCTAssertNil(BarColor(text), text ?? "nil") }
    }
}
