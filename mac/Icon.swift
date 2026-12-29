import Foundation
import CoreGraphics
import ImageIO
let folder=URL(fileURLWithPath:CommandLine.arguments[1])
for n in [16,32,128,256,512] {
    for scale in [1,2] {
        let px=n*scale
        let g=CGContext(data:nil,width:px,height:px,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
        let unit=CGFloat(px)/64
        g.scaleBy(x:unit,y:unit)
        let tile=CGPath(roundedRect:CGRect(x:4,y:4,width:56,height:56),cornerWidth:12,cornerHeight:12,transform:nil)
        g.addPath(tile);g.setFillColor(CGColor(gray:0.15,alpha:1));g.fillPath()
        g.saveGState();g.addPath(tile);g.clip()
        let colors=[CGColor(gray:0.23,alpha:1),CGColor(gray:0.12,alpha:1)] as CFArray
        let gradient=CGGradient(colorsSpace:CGColorSpaceCreateDeviceGray(),colors:colors,locations:[0,1])!
        g.drawLinearGradient(gradient,start:CGPoint(x:10,y:60),end:CGPoint(x:56,y:4),options:[])
        g.restoreGState()
        g.addPath(tile);g.setStrokeColor(CGColor(gray:0.34,alpha:1));g.setLineWidth(0.55);g.strokePath()
        g.translateBy(x:9.6,y:54.4)
        g.scaleBy(x:0.7,y:-0.7)
        g.setFillColor(CGColor(gray:0.92,alpha:1))
        g.move(to:CGPoint(x:12,y:34));g.addLine(to:CGPoint(x:12,y:25))
        g.addCurve(to:CGPoint(x:52,y:25),control1:CGPoint(x:12,y:0),control2:CGPoint(x:52,y:0))
        g.addLine(to:CGPoint(x:52,y:34))
        func q(_ x:CGFloat,_ y:CGFloat,_ tx:CGFloat,_ ty:CGFloat){g.addQuadCurve(to:CGPoint(x:tx,y:ty),control:CGPoint(x:x,y:y))}
        q(52,42,59,41);q(58,57,43,46);q(43,50,48,54);q(37,63,32,49);q(27,63,16,54);q(21,50,21,46);q(6,57,5,41);q(12,42,12,34)
        g.closePath();g.fillPath()
        g.setFillColor(CGColor(gray:0.18,alpha:1))
        for x in [22,36]{g.fillEllipse(in:CGRect(x:x,y:26,width:6,height:9))}
        g.setStrokeColor(CGColor(gray:1,alpha:0.65));g.setLineWidth(2.5);g.setLineCap(.round)
        g.move(to:CGPoint(x:19,y:24));q(22,15,31,15);g.strokePath()
        let name="icon_\(n)x\(n)"+(scale==2 ? "@2x":"")+".png"
        let dest=CGImageDestinationCreateWithURL(folder.appendingPathComponent(name) as CFURL,"public.png" as CFString,1,nil)!
        CGImageDestinationAddImage(dest,g.makeImage()!,nil)
        if !CGImageDestinationFinalize(dest){exit(1)}
    }
}
