// Compilation : swiftc -O tools/split-layers.swift -o /tmp/split-layers
// Calques indépendants : fond Black Wall, table unique, chaises (outil local, frameworks macOS uniquement)
//   split blackbg <grey_vide.png> <black_vide.png> <sortie.png>
//   split table <grey_vide.png> <table-chaise-grise.png> <dossier>
//   split chairs <calque.png> <add.png|-> <prefixe> tx ty coupe x0 x1 basPlateauRef pieds(a-b,c-d…)
//   split flat <fond.png> <sortie.png> <calque.png[:add.png]> …
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let W = 1600, H = 900, N = W * H
let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!
func loadRGBA(_ p: String, crop: Bool = true) -> [Float] {
  guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
        var c = CGImageSourceCreateImageAtIndex(s, 0, nil) else { fatalError("lecture \(p)") }
  if crop {
    var cw = c.width, ch = c.width * 9 / 16
    if ch > c.height { ch = c.height; cw = c.height * 16 / 9 }
    c = c.cropping(to: CGRect(x: (c.width - cw) / 2, y: (c.height - ch) / 2, width: cw, height: ch))!
  }
  var buf = [UInt8](repeating: 0, count: N * 4)
  let ctx = CGContext(data: &buf, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sRGB,
                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.interpolationQuality = .high
  ctx.draw(c, in: CGRect(x: 0, y: 0, width: W, height: H))
  // retour en couleurs non prémultipliées
  var o = [Float](repeating: 0, count: N * 4)
  for i in 0..<N { let a = Float(buf[i*4+3]) / 255; o[i*4+3] = a
    for k in 0..<3 { o[i*4+k] = a > 0 ? min(255, Float(buf[i*4+k]) / a) : 0 } }
  return o
}
func cl(_ v: Float) -> UInt8 { UInt8(max(0, min(255, v.rounded()))) }
func writePNG(_ px: [Float], _ path: String, alpha: Bool) {
  var b = [UInt8](repeating: 0, count: N * 4)
  for i in 0..<N { let a = alpha ? px[i*4+3] : 1
    for k in 0..<3 { b[i*4+k] = cl(px[i*4+k] * a) }; b[i*4+3] = cl(a * 255) }
  let ctx = CGContext(data: &b, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W * 4, space: sRGB,
                      bitmapInfo: (alpha ? CGImageAlphaInfo.premultipliedLast : CGImageAlphaInfo.noneSkipLast).rawValue)!
  let img = ctx.makeImage()!
  let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(d, img, nil); CGImageDestinationFinalize(d)
}
func L(_ p: [Float], _ i: Int) -> Float { 0.2126 * p[i*4] + 0.7152 * p[i*4+1] + 0.0722 * p[i*4+2] }
func diff(_ a: [Float], _ b: [Float], _ i: Int) -> Float { abs(a[i*4]-b[i*4]) + abs(a[i*4+1]-b[i*4+1]) + abs(a[i*4+2]-b[i*4+2]) }
let args = CommandLine.arguments

switch args[1] {
case "blackbg":
  // Fond Black Wall = pièce du Grey Wall (murs, panneaux, tapis) + rideau noir à la même place
  let G = loadRGBA(args[2]), B = loadRGBA(args[3])
  var m = [Float](repeating: 0, count: N)
  var seed = [Bool](repeating: false, count: N)
  for y in 0..<736 { for x in 135..<1466 { seed[y*W+x] = true } }
  // extension par les pixels qui diffèrent, à moins de 28 px du rideau certain
  var inM = seed, q: [Int] = (0..<N).filter { seed[$0] }, dist = [Int](repeating: 0, count: N), h = 0
  while h < q.count { let i = q[h]; h += 1; let x = i % W, y = i / W
    for (dx, dy) in [(1,0),(-1,0),(0,1),(0,-1)] { let nx = x+dx, ny = y+dy
      if nx < 0 || ny < 0 || nx >= W || ny >= H { continue }; let j = ny*W+nx
      if inM[j] || dist[i] >= 28 || diff(G, B, j) < 14 { continue }
      inM[j] = true; dist[j] = dist[i] + 1; q.append(j) } }
  // fondu de 2 px sur le pourtour
  for i in 0..<N { m[i] = inM[i] ? 1 : 0 }
  var mb = m
  for _ in 0..<2 { var t = mb; for y in 1..<H-1 { for x in 1..<W-1 { let i = y*W+x
    t[i] = (mb[i]*4 + mb[i-1] + mb[i+1] + mb[i-W] + mb[i+W]) / 8 } }; mb = t }
  var o = [Float](repeating: 0, count: N * 4), changed = 0
  for i in 0..<N { let a = inM[i] ? max(mb[i], 0.5) : mb[i] * 0.5 + 0
    let k = seed[i] ? 1 : a
    if k > 0.001 { changed += 1 }
    for c in 0..<3 { o[i*4+c] = B[i*4+c] * k + G[i*4+c] * (1 - k) }; o[i*4+3] = 1 }
  writePNG(o, args[4], alpha: false)
  // calque du rideau (couleur du rideau noir, opacité = part remplacée) : la pièce reste celle du fond gris
  if args.count > 5 {
    var c = [Float](repeating: 0, count: N * 4)
    for i in 0..<N { let k = seed[i] ? 1 : (inM[i] ? max(mb[i], 0.5) : mb[i] * 0.5)
      if k > 0.004 { for ch in 0..<3 { c[i*4+ch] = B[i*4+ch] }; c[i*4+3] = k } }
    writePNG(c, args[5], alpha: true)
  }
  print("pixels du rideau remplacés :", changed)

case "table":
  // Sépare la table et la chaise grise de l'image validée « Table blanche + chaise grise »
  let R = loadRGBA(args[2]), F = loadRGBA(args[3]), out = args[4]
  var M = [Bool](repeating: false, count: N)
  for i in 0..<N { M[i] = diff(R, F, i) > 6 }
  // appartenance : 1 = table, 2 = chaise
  var own = [UInt8](repeating: 0, count: N)
  for y in 0..<H { for x in 0..<W { let i = y*W+x; guard M[i] || diff(R, F, i) > 2 else { continue }
    var t = false
    if y >= 490 && y <= 556 && x >= 262 && x <= 1334 { t = true }
    else if (y >= 480 && y < 490) || (y > 556 && y <= 564) { t = x >= 262 && x <= 1334 && L(F, i) > 120 }
    else if y > 556 && ((x >= 288 && x <= 396) || (x >= 1203 && x <= 1310)) { t = true }
    own[i] = t ? 1 : 2 } }
  // pieds : chaque pied est plein entre ses bords (le gris du pied peut égaler celui du rideau)
  for y in 557..<H { for (b0, b1) in [(288, 341), (342, 396), (1203, 1257), (1258, 1310)] {
    var l = -1, r = -1
    for x in b0...b1 where M[y*W+x] { if l < 0 { l = x }; r = x }
    if l >= 0 && r - l >= 6 { for x in l...r { M[y*W+x] = true; own[y*W+x] = 1 } } } }
  // chaise : les trous intérieurs (gris de la chaise égal au gris du rideau) font partie de la chaise
  do {
    var cm = (0..<N).map { own[$0] == 2 && M[$0] }
    var bx0 = W, bx1 = 0, by0 = H, by1 = 0
    for i in 0..<N where cm[i] { let x = i % W, y = i / W; bx0 = min(bx0, x); bx1 = max(bx1, x); by0 = min(by0, y); by1 = max(by1, y) }
    bx0 = max(0, bx0 - 3); by0 = max(0, by0 - 3); bx1 = min(W - 1, bx1 + 3); by1 = min(H - 1, by1 + 3)
    func morph(_ m: [Bool], _ r: Int, _ dil: Bool) -> [Bool] {
      var o = m
      for y in by0...by1 { for x in bx0...bx1 { var v = !dil
        for dy in -r...r { for dx in -r...r { let nx = x+dx, ny = y+dy
          if nx < 0 || ny < 0 || nx >= W || ny >= H { continue }
          if dil && m[ny*W+nx] { v = true } else if !dil && !m[ny*W+nx] { v = false } } }
        o[y*W+x] = v } }
      return o
    }
    cm = morph(morph(cm, 2, true), 2, false)
    var ext = [Bool](repeating: false, count: N), q: [Int] = []
    for y in by0...by1 { for x in bx0...bx1 where y == by0 || y == by1 || x == bx0 || x == bx1 {
      let i = y*W+x; if !cm[i] && own[i] != 1 { ext[i] = true; q.append(i) } } }
    var h = 0
    while h < q.count { let i = q[h]; h += 1; let x = i % W, y = i / W
      for (dx, dy) in [(1,0),(-1,0),(0,1),(0,-1)] { let nx = x+dx, ny = y+dy
        if nx < bx0 || ny < by0 || nx > bx1 || ny > by1 { continue }; let j = ny*W+nx
        if ext[j] || cm[j] || own[j] == 1 { continue }; ext[j] = true; q.append(j) } }
    var filled = 0
    for y in by0...by1 { for x in bx0...bx1 { let i = y*W+x
      if own[i] != 1 && !ext[i] && !(own[i] == 2 && M[i]) { own[i] = 2; M[i] = true; filled += 1 } } }
    print("chaise : pixels intérieurs ajoutés", filled)
  }
  // bord : pixels touchant le fond → alpha estimé (couleur du meuble prise à l'intérieur)
  var edge = [Bool](repeating: false, count: N)
  for y in 1..<H-1 { for x in 1..<W-1 { let i = y*W+x; guard own[i] != 0 else { continue }
    if !M[i] || !M[i-1] || !M[i+1] || !M[i-W] || !M[i+W] { edge[i] = true } } }
  var T = [Float](repeating: 0, count: N * 4), C = T
  for y in 0..<H { for x in 0..<W { let i = y*W+x; guard own[i] != 0 else { continue }
    var a: Float = 1, col = [F[i*4], F[i*4+1], F[i*4+2]]
    if edge[i] {
      var s: [Float] = [0, 0, 0], n: Float = 0
      for dy in -3...3 { for dx in -3...3 { let nx = x+dx, ny = y+dy
        if nx < 0 || ny < 0 || nx >= W || ny >= H { continue }; let j = ny*W+nx
        if own[j] == own[i] && M[j] && !edge[j] { for k in 0..<3 { s[k] += F[j*4+k] }; n += 1 } } }
      if n > 0 {
        let cc = s.map { $0 / n }, cb = (0..<3).map { cc[$0] - R[i*4+$0] }, fb = (0..<3).map { F[i*4+$0] - R[i*4+$0] }
        let n2 = cb.map { $0 * $0 }.reduce(0, +)
        if n2 > 300 { a = max(0, min(1, (0..<3).map { fb[$0] * cb[$0] }.reduce(0, +) / n2)) }
        else { a = M[i] ? 1 : 0 }
        if a > 0.02 { col = (0..<3).map { max(0, min(255, (F[i*4+$0] - (1 - a) * R[i*4+$0]) / a)) } }
      } else if !M[i] { a = 0 }
    }
    if a < 0.02 { continue }
    if own[i] == 1 { for k in 0..<3 { T[i*4+k] = col[k] }; T[i*4+3] = a }
    else { for k in 0..<3 { C[i*4+k] = col[k] }; C[i*4+3] = a }
  } }
  writePNG(T, out + "/table__layer.png", alpha: true)
  writePNG(C, out + "/chaise-grise__layer.png", alpha: true)
  print("ok")

case "chairs":
  // Retire la table d'origine, cale les chaises sur la table de référence (translation entière, sans rééchantillonnage)
  let Lr = loadRGBA(args[2], crop: false)
  let A: [Float]? = args[3] == "-" ? nil : loadRGBA(args[3], crop: false)
  let prefix = args[4], tx = Int(args[5])!, ty = Int(args[6])!, cut = Int(args[7]), x0 = Int(args[8])!, x1 = Int(args[9])!
  let refSlab = Int(args[10])!, top = Int(args[11])!
  let legs = args[12].split(separator: ",").map { s -> (Int, Int, Int) in let p = s.split(separator: "-").map { Int($0)! }; return (p[0], p[1], p[2]) }
  var Lo = [Float](repeating: 0, count: N * 4), Ao = Lo
  func removed(_ x: Int, _ y: Int) -> Bool {
    if y >= top - 2 && y <= cut! && x >= x0 && x <= x1 { return true }
    for (a, b, bottom) in legs where x >= a && x <= b && y > cut! && y <= bottom { return true }
    return false
  }
  for y in 0..<H { for x in 0..<W { let ny = y + ty, nx = x + tx
    if nx < 0 || ny < 0 || nx >= W || ny >= H || removed(x, y) { continue }
    let i = y*W+x, j = ny*W+nx
    for k in 0..<4 { Lo[j*4+k] = Lr[i*4+k]; if let A = A { Ao[j*4+k] = A[i*4+k] } } } }
  // sous le plateau de référence : on prolonge le verre vers le haut jusqu'au plateau
  let first = cut! + ty + 1
  if first > refSlab + 1 { for y in (refSlab + 1)..<first { for x in (x0 + tx)...(x1 + tx) {
    let i = y*W+x, j = first*W+x
    var inLeg = false; for (a, b, _) in legs where x - tx >= a - 6 && x - tx <= b + 6 { inLeg = true }
    if inLeg { continue }
    for k in 0..<4 { Lo[i*4+k] = Lo[j*4+k]; Ao[i*4+k] = Ao[j*4+k] } } } }
  writePNG(Lo, prefix + "__layer.png", alpha: true)
  if A != nil { for i in 0..<N { Ao[i*4+3] = 1 }; writePNG(Ao, prefix + "__add.png", alpha: false) }
  print("ok")

case "flat":
  // Aperçu aplati : fond + calques (RGBA par-dessus, puis reflets additifs)
  var o = loadRGBA(args[2])
  for spec in args.dropFirst(4) {
    let parts = spec.split(separator: ":").map(String.init)
    let Ly = loadRGBA(parts[0], crop: false)
    for i in 0..<N { let a = Ly[i*4+3]; for k in 0..<3 { o[i*4+k] = Ly[i*4+k] * a + o[i*4+k] * (1 - a) } }
    if parts.count > 1 { let Ad = loadRGBA(parts[1], crop: false); for i in 0..<N { for k in 0..<3 { o[i*4+k] = min(255, o[i*4+k] + Ad[i*4+k]) } } }
  }
  writePNG(o, args[3], alpha: false)
  print("ok")
case "curtainparts":
  // calque de rideau → couleur opaque (compressible) + masque sans perte (contour exact)
  let Ly = loadRGBA(args[2], crop: false)
  var col = [Float](repeating: 0, count: N * 4), mk = col
  for i in 0..<N { for k in 0..<3 { col[i*4+k] = Ly[i*4+k] }; col[i*4+3] = 1; mk[i*4+3] = Ly[i*4+3] }
  writePNG(col, args[3] + "__color.png", alpha: false); writePNG(mk, args[3] + "__mask.png", alpha: true)
  print("ok")
default: print("commande inconnue")
}
