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
// It writes how many pages the report has. Or a valuation, opened in a new page and printed with the command of the browser some seconds later,
// more than once:
//   swift native/ios/print-mac.swift dist/Valesta.html report.pdf valuation.json 8 4
// makes report-1.pdf, report-2.pdf… (eight, each one four seconds after the valuation is open) and writes, for each, the pages and the pictures of the
// maps that they have asked for.
// For e2e/print.e2e.test.js.
import Cocoa
import WebKit

let given = Array(CommandLine.arguments.dropFirst())
guard given.count == 2 || given.count == 5 else { fatalError("print-mac.swift page.html report.pdf [valuation.json prints seconds]") }
let page = URL(fileURLWithPath: given[0])
let report = URL(fileURLWithPath: given[1])
func text(_ file: String) -> String { String(decoding: FileManager.default.contents(atPath: file)!, as: UTF8.self) }
let valuation = given.count == 5 ? text(given[2]) : nil
let prints = given.count == 5 ? Int(given[3])! : 1
let seconds = given.count == 5 ? Double(given[4])! : 0

final class Printer: NSObject, WKNavigationDelegate {
    let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 900), styleMask: [.titled], backing: .buffered, defer: false)
    var web = WKWebView()
    var count = 0

    // A page that nobody has used: it has no valuations, and has drawn no report.
    func start() {
        count += 1
        let turn = count
        after(120) { if self.count == turn { fatalError("print \(turn) did not end") } }
        let settings = WKWebViewConfiguration()
        settings.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 900), configuration: settings)
        window.contentView = web
        window.orderFront(nil) // the work of a page that nobody sees is put off
        web.navigationDelegate = self
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        after(2) { if let file = valuation { self.open(file) } else { self.example() } }
    }

    private func example() {
        web.evaluateJavaScript("document.querySelector('[data-action=\"home-demo\"]').click(); 1") { _, _ in
            // The report is drawn when a print begins: Safari tells it to the page.
            self.after(2) {
                self.web.evaluateJavaScript("dispatchEvent(new Event('beforeprint')); document.querySelectorAll('#report .page').length") { pages, error in
                    print(pages ?? error.map(String.init(describing:)) ?? "")
                    self.withLetters { self.toFile(report) }
                }
            }
        }
    }

    // As a person does: opens the file, and a moment later prints. Only WebKit tells the page that a print begins.
    private func open(_ file: String) {
        web.callAsyncJavaScript("""
            const files = new DataTransfer();
            files.items.add(new File([file], 'valuation.json', { type: 'application/json' }));
            const input = document.querySelector('#file-open');
            input.files = files.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            const { id } = JSON.parse(file).meta;
            while (window.__valesta.state.meta.id !== id) await new Promise((go) => setTimeout(go, 50));
            return 1;
            """, arguments: ["file": file], in: nil, in: .page) { opened in
            if case .failure(let error) = opened { fatalError(String(describing: error)) }
            self.after(seconds) { self.toFile(URL(fileURLWithPath: report.deletingPathExtension().path + "-\(self.count).pdf")) }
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

    private func toFile(_ file: URL) {
        let info = NSPrintInfo()
        info.paperSize = NSSize(width: 210 / 25.4 * 72, height: 297 / 25.4 * 72)
        info.jobDisposition = .save
        info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = file
        let job = web.printOperation(with: info)
        job.showsPrintPanel = false
        job.showsProgressPanel = false
        job.view?.frame = web.bounds
        job.runModal(for: window, delegate: self, didRun: #selector(ended(_:isDone:context:)), contextInfo: nil)
    }

    @objc func ended(_ job: NSPrintOperation, isDone: Bool, context: UnsafeMutableRawPointer?) {
        guard isDone, valuation != nil else { exit(isDone ? 0 : 1) }
        // WebKit tells the page that the print has ended a moment after this. Then the maps that were on their way are in their places again.
        after(1) {
            self.web.evaluateJavaScript("document.querySelectorAll('#report .page').length + ' ' + document.querySelectorAll('#report image').length") { said, _ in
                print(said ?? "")
                if self.count == prints { exit(0) }
                self.start()
            }
        }
    }
}

let application = NSApplication.shared
application.setActivationPolicy(.accessory)
let printer = Printer()
printer.start()
application.run()
