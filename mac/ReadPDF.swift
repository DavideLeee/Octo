import Foundation
import PDFKit
// PDF bytes arrive through stdin. Never resolve a path supplied by a document.
let data = FileHandle.standardInput.readDataToEndOfFile()
guard let pdf = PDFDocument(data:data), !pdf.isLocked else { exit(2) }
var pages = [String]()
var remaining = 700000
for n in 0..<min(pdf.pageCount,250) {
    let text = pdf.page(at:n)?.string ?? ""
    pages.append(String(text.prefix(remaining)))
    remaining -= text.count
    if remaining <= 0 {break}
}
let output:[String:Any] = ["pages":pages,"partial":pages.count < pdf.pageCount || remaining<0,"count":pdf.pageCount]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:output))
