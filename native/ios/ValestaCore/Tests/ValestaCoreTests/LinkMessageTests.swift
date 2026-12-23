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

/// The message of the phone link to the computer: the same cases as the Android app (LinkCallTest.java).
final class LinkMessageTests: XCTestCase {
    func testOnlyAddressesOfALocalNetwork() {
        for a in ["192.168.1.101:47800", "10.0.2.2:47800", "172.16.0.4:47809", "172.31.255.1:1024", "169.254.3.4:47800", "100.64.0.1:47800", "100.127.9.9:47800", "127.0.0.1:47800"] {
            XCTAssertNotNil(LinkAddress(a), a)
        }
        for a in ["8.8.8.8:47800", "172.32.0.1:47800", "100.128.0.1:47800", "192.169.0.1:47800", "192.168.1.101", "192.168.1.300:47800", "192.168.1.1:70000", "example.com:47800",
                  "192.168.1.1:47800/x", "::1:47800", "192.168.1.1:47800 ", "192.168.1.1:+4780", "192.168.1.1:4", "192.168..1:47800", "١٩٢.168.1.1:47800", "", nil] {
            XCTAssertNil(LinkAddress(a), a ?? "nil")
        }
        XCTAssertEqual(LinkAddress("192.168.1.101:47800")?.port, 47800)
        XCTAssertEqual(LinkAddress("192.168.1.101:47800")?.host, "192.168.1.101")
    }

    func testTheRequestSaysWhereAndHowLong() {
        let head = String(decoding: LinkRequest.head(address: "192.168.1.101:47800", path: "/link", length: 200000), as: UTF8.self)
        XCTAssertTrue(head.hasPrefix("POST /link HTTP/1.1\r\nHost: 192.168.1.101:47800\r\n"), head)
        XCTAssertTrue(head.contains("\r\nContent-Length: 200000\r\n") && head.contains("\r\nConnection: close\r\n") && head.hasSuffix("\r\n\r\n"), head)
    }

    private func read(_ all: Data, by size: Int) throws -> LinkAnswer? {
        var reader = LinkReader()
        for at in stride(from: 0, to: all.count, by: size) {
            if let answer = try reader.read(all.subdata(in: at..<min(at + size, all.count))) { return answer }
        }
        return nil
    }

    func testReadsTheAnswerInPiecesOfAnySize() throws {
        let body = Data([1, 0, 255, 13, 10])
        let all = Data("HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\ncontent-length: 5\r\nConnection: close\r\n\r\n".utf8) + body
        for size in [1, 2, 3, 7, 50, all.count - 1, all.count] {
            XCTAssertEqual(try read(all, by: size), LinkAnswer(status: 200, body: body), "pieces of \(size)")
        }
        XCTAssertEqual(try read(Data("HTTP/1.0 200\r\nContent-Length: 0\r\n\r\n".utf8), by: 4), LinkAnswer(status: 200, body: Data()))
        let large = Data((0..<300_000).map { UInt8(truncatingIfNeeded: $0 &* 7) })
        XCTAssertEqual(try read(Data("HTTP/1.1 200 OK\r\nContent-Length: 300000\r\n\r\n".utf8) + large, by: 65536)?.body, large)
    }

    func testARefusalKeepsItsNumber() throws {
        XCTAssertEqual(try read(Data("HTTP/1.1 403 Forbidden\r\nContent-Length: 10\r\n\r\nNot opened".utf8), by: 9)?.status, 403)
    }

    func testAnAnswerThatStopsHalfwayIsNotAnAnswer() throws {
        XCTAssertNil(try read(Data("HTTP/1.1 200 OK\r\nContent-Length: 50\r\n\r\n".utf8) + Data(count: 20), by: 16))
        XCTAssertNil(try read(Data("HTTP/1.1 200 OK\r\nContent-Le".utf8), by: 16))
    }

    func testSomethingElseThanTheComputerIsAnError() {
        for head in ["SSH-2.0-x\r\n\r\n", "HTTP/1.1 200 OK\r\n\r\n", "HTTP/1.1 200 OK\r\nContent-Length: 999999999999\r\n\r\n", "HTTP/1.1 200 OK\r\nContent-Length: -4\r\n\r\n",
                     "HTTP/1.1 200 OK\r\nContent-Length: many\r\n\r\n", "HTTP/1.1 20 OK\r\nContent-Length: 1\r\n\r\n", "\r\n\r\n", String(repeating: "x", count: 9000)] {
            XCTAssertThrowsError(try read(Data(head.utf8), by: 1000), String(head.prefix(60))) { XCTAssertEqual($0 as? LinkError, .notTheComputer) }
        }
    }
}
