import AVFoundation
import AppKit
let a = CommandLine.arguments, names = try! String(contentsOfFile: a[1], encoding: .utf8).split(separator: "\n").map(String.init), out = URL(fileURLWithPath: a[2]); try? FileManager.default.removeItem(at: out)
let W = 1600, H = 1000, w = try! AVAssetWriter(outputURL: out, fileType: .mp4); w.shouldOptimizeForNetworkUse = true
let i = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 900000, AVVideoMaxKeyFrameIntervalKey: 30]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: i, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
w.add(i); w.startWriting(); w.startSession(atSourceTime: .zero); var c: [String: CVPixelBuffer] = [:]
func buf(_ n: String) -> CVPixelBuffer { if let b = c[n] { return b }; var b: CVPixelBuffer?; CVPixelBufferCreate(nil, W, H, kCVPixelFormatType_32BGRA, nil, &b); CVPixelBufferLockBaseAddress(b!, []); let g = CGContext(data: CVPixelBufferGetBaseAddress(b!), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b!), space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!; g.draw(NSImage(contentsOfFile: n)!.cgImage(forProposedRect: nil, context: nil, hints: nil)!, in: CGRect(x: 0, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(b!, []); c[n] = b!; return b! }
for (n, f) in names.enumerated() { while !i.isReadyForMoreMediaData { usleep(1000) }; ad.append(buf(f), withPresentationTime: CMTime(value: CMTimeValue(n), timescale: 30)) }
i.markAsFinished(); let s = DispatchSemaphore(value: 0); w.finishWriting { s.signal() }; s.wait(); print("status", w.status.rawValue, w.error as Any)
