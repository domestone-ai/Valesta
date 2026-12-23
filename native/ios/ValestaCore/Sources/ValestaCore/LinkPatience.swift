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

/// How long the app waits for the computer. At the first use iOS asks the person about the local network, and refuses it until
/// the answer: while its question stands over the app the time does not run, and after it the app tries again.
public struct LinkPatience {
    public enum Step { case wait, again, noAnswer, noPermission }

    /// Seconds for a computer to answer the call, and for the question of iOS to come.
    private static let call: TimeInterval = 4
    private static let question: TimeInterval = 2

    private var last: TimeInterval?
    private var waited: TimeInterval = 0
    private var refused: TimeInterval = 0
    private var isCovered = false

    public init() {}

    /// denied: iOS says that the local network is closed. inFront: nothing of the system stands over the app.
    public mutating func step(now: TimeInterval, denied: Bool, inFront: Bool) -> Step {
        let passed = now - (last ?? now)
        last = now
        guard inFront else {
            isCovered = true
            return .wait
        }
        if isCovered {
            isCovered = false
            waited = 0
            refused = 0
            return .again
        }
        if denied {
            refused += passed
            return refused > Self.question ? .noPermission : .wait
        }
        refused = 0
        waited += passed
        return waited > Self.call ? .noAnswer : .wait
    }
}
