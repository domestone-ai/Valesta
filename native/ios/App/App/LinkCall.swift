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
import Network

/// One message to the computer and its answer, on a connection of its own, only on the local network (desktop/hub.js). The page
/// cannot do it: the server of the computer has no certificate. The messages are sealed already (src/js/sealed.js).
final class LinkCall {
    typealias Done = (Result<LinkAnswer, LinkError>) -> Void

    private static let queue = DispatchQueue(label: "com.domestone.valesta.link")
    private static let piece = 256 * 1024
    private static var inFront = true

    private let connection: NWConnection
    private let message: Data
    private let timeout: TimeInterval
    private var done: Done?
    private var patience = LinkPatience()
    private var reader = LinkReader()
    private var clock: DispatchSourceTimer?
    private var isReady = false
    private var lastSign = LinkCall.now

    private static var now: TimeInterval { Double(DispatchTime.now().uptimeNanoseconds) / 1e9 }

    /// Is the app on the screen with nothing of iOS over it? A question of the system takes the front (LinkPatience).
    static func front(_ value: Bool) { queue.async { inFront = value } }

    /// timeout: seconds without a sign of the computer.
    static func post(_ body: Data, to address: LinkAddress, path: String = "/link", timeout: TimeInterval, done: @escaping Done) {
        let call = LinkCall(body, to: address, path: path, timeout: timeout, done: done)
        queue.async { call.start() }
    }

    private init(_ body: Data, to address: LinkAddress, path: String, timeout: TimeInterval, done: @escaping Done) {
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        let way = NWParameters(tls: nil, tcp: tcp)
        way.prohibitedInterfaceTypes = [.cellular]
        way.preferNoProxies = true
        connection = NWConnection(host: NWEndpoint.Host(address.host), port: NWEndpoint.Port(rawValue: address.port) ?? .any, using: way)
        message = LinkRequest.head(address: "\(address.host):\(address.port)", path: path, length: body.count) + body
        self.timeout = timeout
        self.done = done
    }

    // The connection and the clock hold the call until the end.
    private func start() {
        connection.stateUpdateHandler = { self.changed($0) }
        connection.start(queue: Self.queue)
        let clock = DispatchSource.makeTimerSource(queue: Self.queue)
        clock.schedule(deadline: .now(), repeating: 0.25)
        clock.setEventHandler { self.tick() }
        clock.resume()
        self.clock = clock
    }

    private func changed(_ state: NWConnection.State) {
        switch state {
        case .ready:
            isReady = true
            lastSign = Self.now
            send(from: 0)
            listen()
        case .waiting(.posix(.ECONNREFUSED)): // the computer is there, Valesta is not
            end(.failure(.noAnswer("refused")))
        case .failed(let error):
            end(.failure(isReady ? .stopped : .noAnswer(error.localizedDescription)))
        default:
            break
        }
    }

    private func tick() {
        guard !isReady else {
            if Self.now - lastSign > timeout { end(.failure(.noAnswer("late"))) }
            return
        }
        let denied = connection.currentPath?.unsatisfiedReason == .localNetworkDenied
        switch patience.step(now: Self.now, denied: denied, inFront: Self.inFront) {
        case .wait: break
        case .again: connection.restart()
        case .noAnswer: end(.failure(.noAnswer("not there")))
        case .noPermission: end(.failure(.noPermission))
        }
    }

    // In pieces: every one that leaves is a sign of life, also when a photo takes long on a weak Wi-Fi.
    private func send(from start: Int) {
        guard start < message.count, done != nil else { return }
        let next = min(start + Self.piece, message.count)
        connection.send(content: message[start..<next], completion: .contentProcessed { error in
            if error != nil { self.end(.failure(.stopped)); return }
            self.lastSign = Self.now
            self.send(from: next)
        })
    }

    private func listen() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: Self.piece) { data, _, isOver, error in
            guard self.done != nil else { return }
            self.lastSign = Self.now
            do {
                if let data, let answer = try self.reader.read(data) { self.end(.success(answer)); return }
                if isOver || error != nil { throw LinkError.stopped }
                self.listen()
            } catch {
                self.end(.failure(error as? LinkError ?? .stopped))
            }
        }
    }

    private func end(_ result: Result<LinkAnswer, LinkError>) {
        guard let done else { return }
        self.done = nil
        clock?.cancel()
        clock = nil
        connection.stateUpdateHandler = nil
        connection.cancel()
        done(result)
    }
}
