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
    for i in range(34):                              # verre taillé vertical, discret
        x=X(.462+i*.0058); d.line([(x,Y(.615)),(x,Y(.478))],fill=(34,40,52) if i%2 else (58,66,82),width=3*S)
    E(.97,outline=(120,130,146),width=5*S)           # jonc chromé
    d.arc([cx-.088*k,cy-.078*k,cx+.088*k,cy+.078*k],15,165,fill=(230,238,255),width=6*S)
    d.line([(X(.466),Y(.531)),(X(.650),Y(.532))],fill=(250,252,255),width=11*S)     # barre centrale
    d.line([(X(.650),Y(.533)),(X(.772),Y(.541))],fill=(250,252,255),width=12*S)     # lame
    for x in (.528,.590):
        d.ellipse([X(x)-.017*k,Y(.568)-.017*k,X(x)+.017*k,Y(.568)+.017*k],fill=(16,19,26),outline=(160,172,192),width=4*S)
        d.ellipse([X(x)-.008*k,Y(.568)-.008*k,X(x)+.008*k,Y(.568)+.008*k],fill=(236,243,255))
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
