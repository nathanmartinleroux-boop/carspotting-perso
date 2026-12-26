# Optiques de la Bacalar redessinées : verre taillé, anneau, projecteur, lame horizontale.
from PIL import Image, ImageDraw, ImageFilter
import math
S=3   # suréchantillonnage
def av():
    W,H=1024*S,512*S; k=3103*S   # px par unité
    im=Image.new('RGB',(W,H),(14,16,20)); d=ImageDraw.Draw(im)
    X=lambda x:(x-.45)*k; Y=lambda y:(.63-y)*k
    cx,cy=X(.558),Y(.528)
    E=lambda r,**a: d.ellipse([cx-r*.100*k,cy-r*.088*k,cx+r*.100*k,cy+r*.088*k],**a)
    E(.97,outline=(150,160,175),width=5*S)
    E(.90,outline=(245,248,255),width=9*S)          # anneau lumineux
    for i in range(72):                              # cristal taillé
        a=i*math.tau/72
        for r0,r1,c in ((.56,.70,110),(.72,.84,70)):
            b=a+(0 if r0<.7 else math.tau/144)
            d.line([(cx+math.cos(b)*r0*.100*k,cy+math.sin(b)*r0*.088*k),(cx+math.cos(b+.05)*r1*.100*k,cy+math.sin(b+.05)*r1*.088*k)],fill=(c,c+8,c+20),width=3*S)
    E(.54,outline=(175,185,200),width=4*S)
    E(.46,fill=(8,10,14))
    E(.34,outline=(200,212,235),width=7*S)
    E(.22,fill=(255,255,255))
    E(.10,fill=(215,228,255))
    d.line([(X(.650),Y(.533)),(X(.772),Y(.541))],fill=(250,252,255),width=14*S)   # lame
    for i in range(24):
        x=X(.655+i*.0048); d.line([(x,Y(.548)),(x+6*S,Y(.524))],fill=(20,22,28),width=2*S)
    return im.resize((1024,512),Image.LANCZOS)
def ar():
    W,H=1024*S,160*S; k=2008*S
    im=Image.new('RGB',(W,H),(30,0,0)); d=ImageDraw.Draw(im)
    X=lambda x:(x-.24)*k; Y=lambda y:(.74-y)*k
    cx,cy=X(.492),Y(.700)
    d.ellipse([X(.262),Y(.723),X(.722),Y(.677)],outline=(255,70,50),width=5*S)
    for i in range(70):
        x=X(.275+i*.0063); d.line([(x,Y(.716)),(x+14*S,Y(.700))],fill=(105,4,2),width=3*S); d.line([(x+14*S,Y(.700)),(x,Y(.684))],fill=(105,4,2),width=3*S)
    d.line([(X(.26),cy),(X(.73),cy)],fill=(255,150,120),width=7*S)
    d.ellipse([X(.30),Y(.711),X(.69),Y(.689)],outline=(190,14,6),width=3*S)
    return im.resize((1024,160),Image.LANCZOS)
av().save('opt_av.png'); ar().save('opt_ar.png')
