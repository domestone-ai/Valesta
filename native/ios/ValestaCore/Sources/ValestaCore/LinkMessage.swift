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

public enum LinkError: Error, Equatable {
    case notTheComputer
    case stopped
    case noPermission
    case noAnswer(String)
}

public struct LinkAddress: Equatable {
    public let host: String
    public let port: UInt16
    public init?(_ text: String?) { return nil }
}

public struct LinkAnswer: Equatable {
    public let status: Int
    public let body: Data
}

public enum LinkRequest {
    public static func head(address: String, path: String, length: Int) -> Data { Data() }
}

public struct LinkReader {
    public init() {}
    public mutating func read(_ piece: Data) throws -> LinkAnswer? { nil }
}
