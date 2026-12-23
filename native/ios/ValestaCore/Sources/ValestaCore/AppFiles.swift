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

public enum AppFiles {
    /// The file that the page names, only if it is in the given folder of the app.
    public static func file(_ address: String?, in folder: URL) -> URL? {
        guard let address, let url = URL(string: address), url.isFileURL else { return nil }
        let file = url.resolvingSymlinksInPath().standardizedFileURL
        let inside = folder.resolvingSymlinksInPath().standardizedFileURL.path + "/"
        var isFolder: ObjCBool = false
        guard file.path.hasPrefix(inside), FileManager.default.fileExists(atPath: file.path, isDirectory: &isFolder), !isFolder.boolValue else { return nil }
        return file
    }
}
