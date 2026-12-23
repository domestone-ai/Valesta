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

/// Why the computer did not answer (LinkCall).
public enum LinkError: Error, Equatable {
    case notTheComputer
    case stopped
    case noPermission
    case noAnswer(String)
}

/// An address of the local network, as Link.isLocal in src/js/link.js. No name is looked up.
public struct LinkAddress: Equatable {
    public let host: String
    public let port: UInt16

    public init?(_ text: String?) {
        func number(_ part: Substring, _ digits: ClosedRange<Int>, _ most: Int) -> Int? {
            guard digits.contains(part.count), part.allSatisfy({ $0.isASCII && $0.isNumber }), let n = Int(part), n <= most else { return nil }
            return n
        }
        let halves = (text ?? "").split(separator: ":", omittingEmptySubsequences: false)
        guard halves.count == 2, let port = number(halves[1], 2...5, 65535) else { return nil }
        let n = halves[0].split(separator: ".", omittingEmptySubsequences: false).compactMap { number($0, 1...3, 255) }
        guard n.count == 4, halves[0].filter({ $0 == "." }).count == 3 else { return nil }
        guard n[0] == 10 || n[0] == 127 || (n[0] == 172 && (16..<32).contains(n[1])) || (n[0] == 192 && n[1] == 168)
                || (n[0] == 169 && n[1] == 254) || (n[0] == 100 && (64..<128).contains(n[1])) else { return nil }
        self.host = n.map(String.init).joined(separator: ".")
        self.port = UInt16(port)
    }
}

/// What the computer answered.
public struct LinkAnswer: Equatable {
    public let status: Int
    public let body: Data
}

public enum LinkRequest {
    public static func head(address: String, path: String, length: Int) -> Data {
        Data(("POST \(path) HTTP/1.1\r\nHost: \(address)\r\nContent-Type: application/octet-stream\r\nContent-Length: \(length)\r\n"
            + "Connection: close\r\n\r\n").utf8)
    }
}

/// Reads the answer of the small server of the computer (desktop/hub.js) piece by piece, as the network gives it.
public struct LinkReader {
    /// The same limits as the server and the Android app.
    private static let largest = 96 * 1024 * 1024
    private static let longestLine = 8 * 1024

    private var line = Data()
    private var status = 0
    private var length = -1
    private var body: Data?

    public init() {}

    /// The answer when it is complete, nil while there is more to come.
    public mutating func read(_ piece: Data) throws -> LinkAnswer? {
        var rest = piece[...]
        while body == nil {
            guard let end = rest.firstIndex(of: 10) else {
                line.append(rest)
                if line.count > Self.longestLine { throw LinkError.notTheComputer }
                return nil
            }
            line.append(rest[..<end])
            rest = rest[(end + 1)...]
            if line.last == 13 { line.removeLast() }
            if line.count > Self.longestLine { throw LinkError.notTheComputer }
            try header(String(decoding: line, as: UTF8.self))
            line.removeAll()
        }
        let missing = length - (body?.count ?? 0)
        body?.append(rest.prefix(missing))
        guard let whole = body, whole.count == length else { return nil }
        return LinkAnswer(status: status, body: whole)
    }

    private mutating func header(_ text: String) throws {
        if status == 0 {
            let parts = text.split(separator: " ", maxSplits: 2, omittingEmptySubsequences: false)
            guard parts.count > 1, parts[0] == "HTTP/1.1" || parts[0] == "HTTP/1.0", parts[1].count == 3, let n = Int(parts[1]), n >= 100 else { throw LinkError.notTheComputer }
            status = n
        } else if text.isEmpty {
            guard (0...Self.largest).contains(length) else { throw LinkError.notTheComputer }
            body = Data(capacity: length)
        } else if text.lowercased().hasPrefix("content-length:") {
            guard let n = Int(text.dropFirst(15).trimmingCharacters(in: .whitespaces)) else { throw LinkError.notTheComputer }
            length = n
        }
    }
}
