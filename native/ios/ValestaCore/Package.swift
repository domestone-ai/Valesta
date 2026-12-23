// swift-tools-version: 5.9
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
import PackageDescription

// The parts of Valesta for iPhone and iPad that need no screen. The app compiles the same files (App.xcodeproj); here they have
// their tests: swift test --package-path native/ios/ValestaCore
let package = Package(
    name: "ValestaCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    targets: [
        .target(name: "ValestaCore"),
        .testTarget(name: "ValestaCoreTests", dependencies: ["ValestaCore"])
    ]
)
