// Outil local (non publié) : calques de mobilier sur le fond Grey Wall de référence.
// Compilation : swiftc -O tools/grey-layers.swift -o /tmp/grey-layers
// Calques de mobilier sur le fond Grey Wall de référence (outil local, frameworks macOS uniquement)
// usage :
//   layers build <ref.png> <meuble.png> <sortie-prefixe> [verre:x0,x1;x0,x1 haut,bas tableHaut,tableBas]
//   layers diff <a.png> <b.png> <sortie.png>
import Foundation
import Vision
import CoreImage
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let W = 1600, H = 900, N = W * H
let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!

// ── Lecture : recadrage 16:9 centré (comme tools/prepare-image.sh), puis 1600 × 900
func loadCG(_ p: String) -> CGImage {
  guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
        let c = CGImageSourceCreateImageAtIndex(s, 0, nil) else { fatalError("lecture \(p)") }
  return c
}
func crop169(_ c: CGImage) -> CGImage {
  var cw = c.width, ch = c.width * 9 / 16
  if ch > c.height { ch = c.height; cw = c.height * 16 / 9 }
  let r = CGRect(x: (c.width - cw) / 2, y: (c.height - ch) / 2, width: cw, height: ch)
  return c.cropping(to: r)!
}
struct Img { var r = [Float](repeating: 0, count: N), g = [Float](repeating: 0, count: N), b = [Float](repeating: 0, count: N) }
func toImg(_ c: CGImage) -> Img {
  var buf = [UInt8](repeating: 0, count: N * 4)
  let ctx = CGContext(data: &buf, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sRGB,
                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(c, in: CGRect(x: 0, y: 0, width: W, height: H))
  var o = Img()
  for i in 0..<N { o.r[i] = Float(buf[i*4]); o.g[i] = Float(buf[i*4+1]); o.b[i] = Float(buf[i*4+2]) }
  return o
}
func gray(_ c: CGImage) -> [Float] {
  var buf = [UInt8](repeating: 0, count: N)
  let ctx = CGContext(data: &buf, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W, space: CGColorSpaceCreateDeviceGray(),
                      bitmapInfo: CGImageAlphaInfo.none.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(c, in: CGRect(x: 0, y: 0, width: W, height: H))
  return buf.map { Float($0) / 255 }
}
func lum(_ i: Img) -> [Float] { (0..<N).map { 0.2126 * i.r[$0] + 0.7152 * i.g[$0] + 0.0722 * i.b[$0] } }

// ── Masque Vision (détection de sujet), recadré comme l'image
func visionMask(_ full: CGImage) -> [Float] {
  let req = VNGenerateForegroundInstanceMaskRequest()
  let h = VNImageRequestHandler(cgImage: full, options: [:])
  try! h.perform([req])
  guard let o = req.results?.first else { return [Float](repeating: 0, count: N) }
  let pb = try! o.generateScaledMaskForImage(forInstances: o.allInstances, from: h)
  let ci = CIImage(cvPixelBuffer: pb)
  let cg = CIContext().createCGImage(ci, from: ci.extent, format: .L8, colorSpace: CGColorSpaceCreateDeviceGray())!
  return gray(crop169(cg))
}

// ── Outils : flou (boîtes ×3), dilatation / érosion
func boxH(_ a: [Float], _ r: Int) -> [Float] {
  var o = [Float](repeating: 0, count: N)
  for y in 0..<H { var s: Float = 0; let row = y * W
    for x in -r...r { s += a[row + min(max(x, 0), W - 1)] }
    for x in 0..<W { o[row + x] = s / Float(2 * r + 1)
      s += a[row + min(x + r + 1, W - 1)] - a[row + max(x - r, 0)] } }
  return o
}
func boxV(_ a: [Float], _ r: Int) -> [Float] {
  var o = [Float](repeating: 0, count: N)
  for x in 0..<W { var s: Float = 0
    for y in -r...r { s += a[min(max(y, 0), H - 1) * W + x] }
    for y in 0..<H { o[y * W + x] = s / Float(2 * r + 1)
      s += a[min(y + r + 1, H - 1) * W + x] - a[max(y - r, 0) * W + x] } }
  return o
}
func blur(_ a: [Float], _ r: Int) -> [Float] { var t = a; for _ in 0..<3 { t = boxV(boxH(t, r), r) }; return t }
func morph(_ a: [Bool], _ r: Int, dilate: Bool) -> [Bool] {
  var t = [Bool](repeating: false, count: N), o = [Bool](repeating: false, count: N)
  for y in 0..<H { for x in 0..<W { var v = !dilate
    for k in max(0, x - r)...min(W - 1, x + r) { if dilate ? a[y*W+k] : !a[y*W+k] { v = dilate; break } }
    t[y*W+x] = v } }
  for y in 0..<H { for x in 0..<W { var v = !dilate
    for k in max(0, y - r)...min(H - 1, y + r) { if dilate ? t[k*W+x] : !t[k*W+x] { v = dilate; break } }
    o[y*W+x] = v } }
  return o
}
// convolution normalisée : moyenne locale de a là où w = 1
func nconv(_ a: [Float], _ w: [Float], _ radii: [Int]) -> [Float] {
  var out = [Float](repeating: 0, count: N), done = [Bool](repeating: false, count: N)
  for r in radii {
    let aw = blur((0..<N).map { a[$0] * w[$0] }, r), ww = blur(w, r)
    for i in 0..<N where !done[i] && ww[i] > 0.02 { out[i] = aw[i] / ww[i]; done[i] = true }
  }
  return out
}
func median(_ v: [Float]) -> Float { if v.isEmpty { return 0 }; let s = v.sorted(); return s[s.count / 2] }

// bas du rideau (première ligne « tapis » en partant du haut), sur des colonnes libres
func hemLine(_ L: [Float], busy: [Bool]) -> Int {
  // ligne où la médiane passe du rideau au tapis
  func rowMed(_ y: Int) -> Float { let v = stride(from: Int(0.12 * Float(W)), to: Int(0.88 * Float(W)), by: 2).filter { !busy[y*W+$0] }.map { L[y*W+$0] }
    return v.count < 40 ? Float.infinity : median(v) }
  let hi = rowMed(Int(0.40 * Float(H))), lo = rowMed(Int(0.95 * Float(H))), mid = (hi + lo) / 2
  var y = Int(0.5 * Float(H))
  while y < H - 1 && rowMed(y) > mid { y += 1 }
  return y
}
// pixels libres d'une ligne (hors mobilier et hors murs)
func freeIn(_ y: Int, _ busy: [Bool]) -> [Int] {
  (Int(0.12 * Float(W))..<Int(0.88 * Float(W))).filter { !busy[y*W+$0] }
}

func writePNG(_ rgba: [UInt8], _ p: String, alpha: Bool) {
  var d = rgba
  let ctx = CGContext(data: &d, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sRGB,
                      bitmapInfo: (alpha ? CGImageAlphaInfo.premultipliedLast : CGImageAlphaInfo.noneSkipLast).rawValue)!
  let img = ctx.makeImage()!
  let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: p) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dst, img, nil); CGImageDestinationFinalize(dst)
}
func cl(_ v: Float) -> UInt8 { UInt8(max(0, min(255, v.rounded()))) }

let args = CommandLine.arguments
if args[1] == "diff" {
  let A = toImg(crop169(loadCG(args[2]))), B = toImg(crop169(loadCG(args[3])))
  var o = [UInt8](repeating: 255, count: N * 4); var mx: Float = 0, sum: Float = 0
  for i in 0..<N { let d = (abs(A.r[i]-B.r[i]) + abs(A.g[i]-B.g[i]) + abs(A.b[i]-B.b[i])) / 3
    mx = max(mx, d); sum += d; let v = cl(d * 4); o[i*4] = v; o[i*4+1] = v; o[i*4+2] = v }
  writePNG(o, args[4], alpha: false); print("écart moyen", sum / Float(N), "max", mx); exit(0)
}

if args[1] == "difflayer" {
  // image déjà composée sur le fond de référence : le calque = pixels qui diffèrent
  let A = toImg(crop169(loadCG(args[2]))), B = toImg(crop169(loadCG(args[3])))
  var o = [UInt8](repeating: 0, count: N * 4), f = [UInt8](repeating: 255, count: N * 4), n = 0
  for i in 0..<N { let d = abs(A.r[i]-B.r[i]) + abs(A.g[i]-B.g[i]) + abs(A.b[i]-B.b[i])
    let src = d > 2 ? B : A
    f[i*4] = cl(src.r[i]); f[i*4+1] = cl(src.g[i]); f[i*4+2] = cl(src.b[i])
    if d > 2 { n += 1; o[i*4] = cl(B.r[i]); o[i*4+1] = cl(B.g[i]); o[i*4+2] = cl(B.b[i]); o[i*4+3] = 255 } }
  writePNG(o, args[4] + "__layer.png", alpha: true); writePNG(f, args[4] + "__flat.png", alpha: false)
  print("pixels du mobilier :", n); exit(0)
}
// ── build
let refCG = loadCG(args[2]), fCG = loadCG(args[3]), prefix = args[4]
let R = toImg(crop169(refCG)), F = toImg(crop169(fCG))
let LR = lum(R), LF = lum(F)
var m = visionMask(fCG)
let dil0 = morph(m.map { $0 > 0.05 }, 3, dilate: true)
let near = morph(dil0, 45, dilate: true)

// zone du mobilier
var bx0 = W, bx1 = 0, by0 = H, by1 = 0
for y in 0..<H { for x in 0..<W where dil0[y*W+x] { bx0 = min(bx0, x); bx1 = max(bx1, x); by0 = min(by0, y); by1 = max(by1, y) } }
// colonnes libres (rideau et tapis visibles), hors murs latéraux
let hemF = hemLine(LF, busy: near), hemR = hemLine(LR, busy: [Bool](repeating: false, count: N))

// ── Correction du masque
// modèle du rideau derrière le mobilier : continuation verticale de chaque colonne (plis verticaux)
var Pc = [[Float]](repeating: [1, 1, 1], count: H)
var pcOK = [Bool](repeating: false, count: H)
for y in 0..<H { let fx = freeIn(y, near); if fx.count < 30 { continue }
  pcOK[y] = true
  for (c, ch) in [F.r, F.g, F.b].enumerated() { Pc[y][c] = max(1, median(fx.map { ch[y*W+$0] })) } }
// lignes entièrement couvertes par le mobilier : ligne valide la plus proche
for y in 0..<H where !pcOK[y] { var d = 1
  while d < H { if y - d >= 0 && pcOK[y - d] { Pc[y] = Pc[y - d]; break }; if y + d < H && pcOK[y + d] { Pc[y] = Pc[y + d]; break }; d += 1 } }
var ytop = [Int](repeating: -1, count: W)
for x in 0..<W { for y in 0..<H where dil0[y*W+x] { ytop[x] = y; break } }
var isBg = [Bool](repeating: false, count: N), extra = [Bool](repeating: false, count: N)
var bcL = [Float](repeating: -1, count: N)
var carpetL = [Float](repeating: 0, count: H)
for y in 0..<H { carpetL[y] = median(freeIn(y, near).map { LF[y*W+$0] }) }
let maskNear = morph(m.map { $0 > 0.3 }, 60, dilate: true)
for x in max(0, bx0 - 10)...min(W - 1, bx1 + 10) {
  let t = ytop[x] < 0 ? -1 : max(4, ytop[x] - 10)
  for y in 0..<H { let i = y*W+x
    if t > 0 && y < hemF - 4 && y > t {
      // valeur attendue du rideau à cet endroit
      var d: Float = 0, bright: Float = 0
      for (c, ch) in [F.r, F.g, F.b].enumerated() {
        let ref = (t - 3...t).map { ch[$0*W+x] }.reduce(0, +) / 4
        let e = ref * Pc[y][c] / Pc[t][c]
        d = max(d, abs(ch[i] - e)); if c == 1 { bright = ch[i] - e } }
      if m[i] > 0.05 && d < 16 { isBg[i] = true }
      bcL[i] = 0.2126 * (F.r[(t-1)*W+x] * Pc[y][0] / Pc[t][0]) + 0.7152 * (F.g[(t-1)*W+x] * Pc[y][1] / Pc[t][1]) + 0.0722 * (F.b[(t-1)*W+x] * Pc[y][2] / Pc[t][2])
      if maskNear[i] && bright > 45 && y > by0 { extra[i] = true }
    } else if y >= hemF + 4 && y <= by1 + 30 {
      if maskNear[i] && LF[i] > max(carpetL[y] + 50, 85) { extra[i] = true }
    } } }
extra = morph(morph(extra, 1, dilate: false), 2, dilate: true)
// les morceaux de verre restent gérés à part
var M = (0..<N).map { (m[$0] > 0.5 && !isBg[$0]) || extra[$0] }
M = morph(morph(M, 1, dilate: false), 1, dilate: true)
// sous un plateau de table : seuls les pieds (verticaux, repérés sur le tapis) sont du mobilier
let glassCols: [ClosedRange<Int>] = (args.count > 5 ? args[5].split(separator: " ")[0].split(separator: ";").map {
  let v = $0.split(separator: ",").map { Int(Float($0)! * Float(W)) }; return v[0]...v[1] } : [])
var slabCols = 0
for x in 0..<W where !glassCols.contains(where: { $0.contains(x) }) {
  guard let r0 = (0..<H).first(where: { M[$0*W+x] }) else { continue }
  var r1 = r0, gap = 0
  while r1 + 1 < H && gap <= 3 { if LF[(r1+1)*W+x] > 165 { gap = 0 } else { gap += 1 }; r1 += 1 }
  r1 -= gap
  let len = r1 - r0
  guard len >= 25 && len <= 140 && r1 < hemF - 10 else { continue }
  slabCols += 1
  let rows = (hemF + 8)...(hemF + 28)
  let leg = Float(rows.filter { LF[$0*W+x] > carpetL[$0] + 45 }.count) / Float(rows.count) >= 0.6
  for y in (r1 + 3)...(hemF + 4) { let i = y*W+x
    if leg { M[i] = true; m[i] = max(m[i], 1) } else { M[i] = false; isBg[i] = true } } }
print("colonnes sous plateau :", slabCols)
for i in 0..<N where isBg[i] && !extra[i] { m[i] = 0 }
let core = morph(M, 2, dilate: false)
let dil = morph(M, 3, dilate: true)
print("mobilier x \(bx0)-\(bx1) y \(by0)-\(by1) · bas du rideau : meuble \(hemF), référence \(hemR)")

// fond estimé de l'image meuble autour des bords (moyenne locale hors mobilier)
let wBg = dil.map { $0 ? Float(0) : 1 }, wCore = core.map { $0 ? Float(1) : 0 }
let Br = nconv(F.r, wBg, [4, 12, 40]), Bg = nconv(F.g, wBg, [4, 12, 40]), Bb = nconv(F.b, wBg, [4, 12, 40])
let Cr = nconv(F.r, wCore, [2, 6, 20]), Cg = nconv(F.g, wCore, [2, 6, 20]), Cb = nconv(F.b, wCore, [2, 6, 20])

// profil du tapis (médiane par ligne sur les colonnes libres)
var carpet = [Float](repeating: 0, count: H)
for y in 0..<H { carpet[y] = median(freeIn(y, near).map { LF[y*W+$0] }) }
let LFb = blur(LF, 5)

// ── verre (chaises transparentes) : reflets seuls, fond = rideau de référence
let glassArg = args.count > 5 ? args[5] : ""
var glass = [Bool](repeating: false, count: N), gB = Img()
if !glassArg.isEmpty {
  let parts = glassArg.split(separator: " ").map(String.init)
  let ranges = parts[0].split(separator: ";").map { $0.split(separator: ",").map { Int(Float($0)! * Float(W)) } }
  let rows = parts[1].split(separator: ",").map { Int(Float($0)! * Float(H)) }
  let table = parts[2].split(separator: ",").map { Int(Float($0)! * Float(H)) }
  let yref = rows[0] - 14
  // profil vertical du rideau : rapport à la ligne de référence, sur colonnes libres
  var prof = [[Float]](repeating: [1, 1, 1], count: H)
  for y in 0..<H { let fx = freeIn(y, near).filter { !near[yref*W+$0] }
    for (c, ch) in [F.r, F.g, F.b].enumerated() { prof[y][c] = fx.isEmpty ? 1 : median(fx.map { ch[y*W+$0] / max(ch[yref*W+$0], 1) }) } }
  var carpetC = [[Float]](repeating: [0, 0, 0], count: H)
  for y in 0..<H { let fx = freeIn(y, near)
    for (c, ch) in [F.r, F.g, F.b].enumerated() { carpetC[y][c] = median(fx.map { ch[y*W+$0] }) } }
  for rg in ranges {
    for y in rows[0]...rows[1] where !(table[0]...table[1]).contains(y) {
      // enveloppe du masque sur la ligne, dans la plage de la chaise
      var lo = -1, hi = -1
      for x in rg[0]...rg[1] where m[y*W+x] > 0.3 { if lo < 0 { lo = x }; hi = x }
      if lo < 0 { continue }
      for x in lo...hi { let i = y*W+x; glass[i] = true
        // fond derrière le verre dans l'image meuble
        let above = (yref - 6...yref).map { $0 * W + x }
        let base = [F.r, F.g, F.b].map { ch in above.map { ch[$0] }.reduce(0, +) / Float(above.count) }
        var v = [Float](repeating: 0, count: 3)
        for c in 0..<3 { v[c] = y < hemF - 3 ? base[c] * prof[y][c] : (y > hemF + 3 ? carpetC[y][c] : base[c] * prof[y][c]) }
        gB.r[i] = v[0]; gB.g[i] = v[1]; gB.b[i] = v[2] } }
  }
}

// ── composition : calque RGBA (alpha non prémultiplié) + aperçu aplati
var layer = [UInt8](repeating: 0, count: N * 4), flat = [UInt8](repeating: 255, count: N * 4)
// reflets du verre : calque additif (noir = aucun effet), indépendant du fond
var addL = [UInt8](repeating: 0, count: N * 4); var hasAdd = false
var shadowA = [Float](repeating: 0, count: N)
for y in 0..<H { for x in 0..<W { let i = y*W+x
  if !dil[i] && near[i] && y > hemF + 8 && y > hemR + 4 && y > by1 - 120 && carpet[y] > 1 {
    shadowA[i] = max(0, min(0.75, 1 - LFb[i] / carpet[y])) } } }
shadowA = blur(shadowA, 4)
for i in 0..<N {
  var a: Float = 0, c: [Float] = [0, 0, 0]
  let f = [F.r[i], F.g[i], F.b[i]], r = [R.r[i], R.g[i], R.b[i]]
  if glass[i] {
    // reflets / assombrissements du verre, transposés sur le fond de référence
    let d = [f[0] - gB.r[i], f[1] - gB.g[i], f[2] - gB.b[i]]
    let dl = (d[0] + d[1] + d[2]) / 3
    if dl >= 0 {
      // reflet : lumière ajoutée, quel que soit le rideau derrière
      for k in 0..<3 { addL[i*4+k] = cl(max(0, d[k])) }; hasAdd = true
    } else { a = min(1, -dl / max((gB.r[i] + gB.g[i] + gB.b[i]) / 3, 1)); c = [0, 0, 0] }
    if a < 0.03 { a = 0 }
  } else if core[i] { a = 1; c = f }
  else if dil[i] {
    let B = [Br[i], Bg[i], Bb[i]], C = [Cr[i], Cg[i], Cb[i]]
    let cb = zip(C, B).map { $0 - $1 }, fb = zip(f, B).map { $0 - $1 }
    let n2 = cb.map { $0 * $0 }.reduce(0, +)
    a = n2 > 600 ? max(0, min(1, zip(fb, cb).map { $0 * $1 }.reduce(0, +) / n2)) : m[i]
    if a > 0.01 { c = (0..<3).map { k in max(0, min(255, (f[k] - (1 - a) * B[k]) / a)) } }
    if a < 0.04 { a = 0 }
  }
  // ombre portée sur le tapis (noir semi-transparent)
  let s = shadowA[i]
  if s > 0.01 { let A = a + (1 - a) * s; c = (0..<3).map { a * c[$0] / max(A, 1e-4) }; a = A }
  layer[i*4] = cl(c[0] * a); layer[i*4+1] = cl(c[1] * a); layer[i*4+2] = cl(c[2] * a); layer[i*4+3] = cl(a * 255)
  for k in 0..<3 { flat[i*4+k] = cl(c[k] * a + r[k] * (1 - a) + Float(addL[i*4+k])) }
  addL[i*4+3] = 255
}
if hasAdd { writePNG(addL, prefix + "__add.png", alpha: false) }
writePNG(layer, prefix + "__layer.png", alpha: true)
writePNG(flat, prefix + "__flat.png", alpha: false)
var mk = [UInt8](repeating: 255, count: N * 4)
for i in 0..<N { let v: UInt8 = glass[i] ? 128 : (core[i] ? 255 : (dil[i] ? 190 : (shadowA[i] > 0.02 ? 60 : 0))); mk[i*4] = v; mk[i*4+1] = v; mk[i*4+2] = v }
writePNG(mk, prefix + "__zones.png", alpha: false)
print("ok")
