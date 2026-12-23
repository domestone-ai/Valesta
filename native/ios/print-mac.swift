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
// The report printed by the WebKit of a Mac, as Safari does with "Save as PDF" on an A4 sheet:
//   swift native/ios/print-mac.swift dist/Valesta.html report.pdf
// It writes how many pages the report has. For e2e/safari.e2e.test.js.
import Cocoa
import WebKit

let paths = Array(CommandLine.arguments.dropFirst()).map { URL(fileURLWithPath: $0) }
guard paths.count == 2 else { fatalError("print-mac.swift page.html report.pdf") }

final class Printer: NSObject, WKNavigationDelegate {
    let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 900))
    let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 900), styleMask: [.titled], backing: .buffered, defer: false)

    func start() {
        window.contentView = web
        web.navigationDelegate = self
        web.loadFileURL(paths[0], allowingReadAccessTo: paths[0].deletingLastPathComponent())
    }

    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        // The page draws the report after it is loaded; Safari tells it that a print begins.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
            web.evaluateJavaScript("dispatchEvent(new Event('beforeprint')); document.querySelectorAll('#report .page').length") { pages, error in
                print(pages ?? error.map(String.init(describing:)) ?? "")
                self.toFile()
            }
        }
    }

    private func toFile() {
        let info = NSPrintInfo()
        info.paperSize = NSSize(width: 210 / 25.4 * 72, height: 297 / 25.4 * 72)
        (info.topMargin, info.rightMargin, info.bottomMargin, info.leftMargin) = (0, 0, 0, 0)
        info.jobDisposition = .save
        info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = paths[1]
        let job = web.printOperation(with: info)
        job.showsPrintPanel = false
        job.showsProgressPanel = false
        job.view?.frame = web.bounds
        job.runModal(for: window, delegate: self, didRun: #selector(ended(_:isDone:context:)), contextInfo: nil)
    }

    @objc func ended(_ job: NSPrintOperation, isDone: Bool, context: UnsafeMutableRawPointer?) {
        exit(isDone ? 0 : 1)
    }
}

let application = NSApplication.shared
application.setActivationPolicy(.accessory)
let printer = Printer()
printer.start()
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { fatalError("the print did not end") }
application.run()
