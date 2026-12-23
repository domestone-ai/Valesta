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

/// What another app gives to Valesta.
public enum Opened: Equatable {
    case link(String)
    case file(name: String, copy: URL)

    struct Unreadable: LocalizedError {
        let errorDescription: String?
        init(_ text: String) { errorDescription = text }
    }

    /// A valesta:// address as it is; of a file, a copy in the given folder of the cache, where the page can read it. The file that
    /// iOS put in the inbox of the app goes away. largest: more than any valuation with its photos and documents.
    public static func take(_ url: URL, into folder: URL, inbox: URL, largest: Int = 400 * 1024 * 1024) throws -> Opened? {
        if url.scheme?.lowercased() == "valesta" { return .link(url.absoluteString) }
        guard url.isFileURL else { return nil }
        let files = FileManager.default
        let about = try files.attributesOfItem(atPath: url.path)
        guard about[.type] as? FileAttributeType == .typeRegular else { throw Unreadable("not a file") }
        guard (about[.size] as? NSNumber)?.intValue ?? 0 <= largest else { throw Unreadable("too large") }
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
        let copy = folder.appendingPathComponent("file.json")
        if files.fileExists(atPath: copy.path) { try files.removeItem(at: copy) }
        try files.copyItem(at: url, to: copy)
        if AppFiles.file(url.absoluteString, in: inbox) != nil { try? files.removeItem(at: url) }
        return .file(name: url.lastPathComponent, copy: copy)
    }
}

/// A colour of the page: #RRGGBB.
public struct BarColor: Equatable {
    public let red, green, blue: Double

    public init(red: Double, green: Double, blue: Double) { self.red = red; self.green = green; self.blue = blue }

    public init?(_ text: String?) {
        guard let text, text.count == 7, text.hasPrefix("#"), text.dropFirst().allSatisfy({ $0.isASCII && $0.isHexDigit }), let n = Int(text.dropFirst(), radix: 16) else { return nil }
        self.init(red: Double(n >> 16) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }
}
