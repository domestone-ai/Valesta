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

/// The page can name a file, but only one of the folder that the app gives it.
final class AppFilesTests: XCTestCase {
    private var top = URL(fileURLWithPath: "/")
    private var cache: URL { top.appendingPathComponent("Caches", isDirectory: true) }

    override func setUpWithError() throws {
        top = FileManager.default.temporaryDirectory.appendingPathComponent("valesta-\(UUID().uuidString)", isDirectory: true)
        for folder in ["Caches", "Caches/opened", "Caches-other"] {
            try FileManager.default.createDirectory(at: top.appendingPathComponent(folder), withIntermediateDirectories: true)
        }
        for file in ["Caches/a.json", "Caches/Perizia n° 7.pdf", "Caches/opened/b.json", "Caches-other/c.json", "secret.json"] {
            try Data("x".utf8).write(to: top.appendingPathComponent(file))
        }
    }

    override func tearDown() { try? FileManager.default.removeItem(at: top) }

    func testAFileOfTheFolder() {
        for name in ["a.json", "Perizia n° 7.pdf", "opened/b.json"] {
            let url = cache.appendingPathComponent(name)
            XCTAssertEqual(AppFiles.file(url.absoluteString, in: cache)?.lastPathComponent, url.lastPathComponent, name)
        }
    }

    func testNothingElse() throws {
        let base = cache.absoluteString
        try FileManager.default.createSymbolicLink(at: cache.appendingPathComponent("way-out.json"), withDestinationURL: top.appendingPathComponent("secret.json"))
        for address in [base + "../secret.json", base + "opened/../../secret.json", top.appendingPathComponent("Caches-other/c.json").absoluteString, base + "missing.json", base + "opened", base,
                        base + "way-out.json", "https://example.com/a.json", "a.json", "", nil] {
            XCTAssertNil(AppFiles.file(address, in: cache), address ?? "nil")
        }
    }
}
