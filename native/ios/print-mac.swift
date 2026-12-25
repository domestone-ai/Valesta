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
// The example of Valesta printed by the WebKit of a Mac, as Safari does with "Save as PDF" on an A4 sheet with the margins of the system:
//   swift native/ios/print-mac.swift dist/Valesta.html report.pdf
// It writes how many pages the report has. For e2e/print.e2e.test.js.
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
        after(2) {
            self.web.evaluateJavaScript("document.querySelector('[data-action=\"home-demo\"]').click(); 1") { _, _ in
                // The report is drawn when a print begins: Safari tells it to the page.
                self.after(2) {
                    self.web.evaluateJavaScript("dispatchEvent(new Event('beforeprint')); document.querySelectorAll('#report .page').length") { pages, error in
                        print(pages ?? error.map(String.init(describing:)) ?? "")
                        self.withLetters { self.toFile() }
                    }
                }
            }
        }
    }

    private func after(_ seconds: Double, _ what: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: what) }

    // The first time the letters of the report come a moment later, and then the pages are measured again. The button of Valesta waits for them
    // (pagesReady in editor.js). A print that begins before them can give white sheets.
    private func withLetters(_ then: @escaping () -> Void) {
        web.evaluateJavaScript("document.fonts.status === 'loaded'") { ready, _ in
            self.after(0.5) { if ready as? Bool == true { then() } else { self.withLetters(then) } }
        }
    }

    private func toFile() {
        let info = NSPrintInfo()
        info.paperSize = NSSize(width: 210 / 25.4 * 72, height: 297 / 25.4 * 72)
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
