// Encode a folder of PNG frames as a looping GIF with macOS ImageIO.
//   swift gif.swift <frames-dir> <out.gif> <seconds-per-frame>
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let dir = URL(fileURLWithPath: args[1])
let delay = Double(args[3])!
let files = try FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)
  .filter { $0.pathExtension == "png" }
  .sorted { $0.lastPathComponent < $1.lastPathComponent }
guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: args[2]) as CFURL, UTType.gif.identifier as CFString, files.count, nil) else { fatalError("cannot write gif") }
CGImageDestinationSetProperties(dest, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFLoopCount: 0]] as CFDictionary)
for (i, f) in files.enumerated() {
  guard let src = CGImageSourceCreateWithURL(f as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { continue }
  // Hold the last frame so the loop has a beat to breathe.
  let d = i == files.count - 1 ? 2.0 : delay
  CGImageDestinationAddImage(dest, img, [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFDelayTime: d, kCGImagePropertyGIFUnclampedDelayTime: d]] as CFDictionary)
}
if !CGImageDestinationFinalize(dest) { fatalError("gif finalize failed") }
