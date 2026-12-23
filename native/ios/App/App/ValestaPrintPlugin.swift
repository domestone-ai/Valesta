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
import UIKit
import Capacitor

/// The report as a PDF of A4 pages, whatever the paper of the region of the phone is. Then iOS asks what to do with it: save it in
/// the files, print it, send it.
@objc(ValestaPrintPlugin)
public class ValestaPrintPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ValestaPrintPlugin"
    public let jsName = "ValestaPrint"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise)
    ]

    /// { name } → { done }: false when the person closed the window without choosing.
    @objc func print(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? "Valesta"
        DispatchQueue.main.async {
            guard let web = self.bridge?.webView, let screen = self.bridge?.viewController else { call.reject("The page is not there"); return }
            do {
                let file = try ReportPDF.make(from: web, name: name)
                let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                share.completionWithItemsHandler = { _, isDone, _, error in
                    if let error { call.reject(error.localizedDescription) } else { call.resolve(["done": isDone]) }
                }
                // On an iPad the window needs a place to come from.
                share.popoverPresentationController?.sourceView = screen.view
                share.popoverPresentationController?.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 1, height: 1)
                share.popoverPresentationController?.permittedArrowDirections = []
                screen.present(share, animated: true)
            } catch {
                call.reject("The PDF was not made: \(error.localizedDescription)")
            }
        }
    }
}

enum ReportPDF {
    /// 210 × 297 mm in points.
    static let sheet = CGRect(x: 0, y: 0, width: 210 / 25.4 * 72, height: 297 / 25.4 * 72)

    struct Empty: LocalizedError { var errorDescription: String? { "no page" } }

    /// The pages of the report as the page prints them now (src/js/editor.js, beforePrint), in a file of the cache.
    static func make(from web: WKWebView, name: String) throws -> URL {
        let printer = Printer()
        printer.addPrintFormatter(web.viewPrintFormatter(), startingAtPageAt: 0)
        let count = printer.numberOfPages
        guard count > 0 else { throw Empty() }
        printer.prepare(forDrawingPages: NSRange(location: 0, length: count))

        let safe = name.components(separatedBy: CharacterSet(charactersIn: "/\\:?%*|\"<>\n\r")).joined(separator: "-")
        let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("report", isDirectory: true)
        try? FileManager.default.removeItem(at: folder) // only the last one stays
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(safe + ".pdf")
        guard UIGraphicsBeginPDFContextToFile(file.path, sheet, [kCGPDFContextTitle as String: name, kCGPDFContextCreator as String: "Valesta"]) else { throw Empty() }
        for page in 0..<count {
            UIGraphicsBeginPDFPage()
            // WebKit prints on whole points of the screen, 794 × 1122, and that is a hair less than the sheet: a little larger, from the
            // middle, so that no white line stays at an edge.
            if let drawing = UIGraphicsGetCurrentContext() {
                drawing.translateBy(x: sheet.midX, y: sheet.midY)
                drawing.scaleBy(x: 1.0012, y: 1.0012)
                drawing.translateBy(x: -sheet.midX, y: -sheet.midY)
            }
            printer.drawPage(at: page, in: printer.printableRect)
        }
        UIGraphicsEndPDFContext()
        return file
    }

    private final class Printer: UIPrintPageRenderer {
        override var paperRect: CGRect { ReportPDF.sheet }
        override var printableRect: CGRect { ReportPDF.sheet }
    }
}
