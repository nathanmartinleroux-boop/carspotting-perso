# Signatures LED de la R8, tracées à partir du contour réel du verre (vu de face / de dos).
import json
from PIL import Image, ImageDraw, ImageChops, ImageFilter
j=json.load(open('forme2.json')); b=j['b']; cx=(b['min'][0]+b['max'][0])/2; mz=(b['min'][2]+b['max'][2])/2
W,H,S=1024,384,3; zones={}
for nom,avant in (('av',True),('ar',False)):
    l=j['o']['glass_lamp']; tris=[l[i:i+3] for i in range(0,len(l),3) if (l[i][2]>mz)==avant and l[i][0]>cx]
    xs=[p[0]-cx for t in tris for p in t]; ys=[p[1] for t in tris for p in t]; a0,a1,y0,y1=min(xs),max(xs),min(ys),max(ys)
    zones[nom]=[a0,a1-a0,y1,y1-y0,cx]
    P=lambda p:((p[0]-cx-a0)/(a1-a0)*(W*S-1),(y1-p[1])/(y1-y0)*(H*S-1))
    m=Image.new('L',(W*S,H*S)); d=ImageDraw.Draw(m)
    for t in tris: d.polygon([P(p) for p in t],fill=255)
    px=m.load(); bord=[]
    for x in range(W*S):
        c=[y for y in range(0,H*S,3) if px[x,y]]; bord.append((c[0],c[-1]) if c else (None,None))
    def pt(u,v):
        x=int(u*(W*S-1)); t,bb=bord[x]
        if t is None: t,bb=H*S*.4,H*S*.6
        return (x, t+(bb-t)*v)
    im=Image.new('RGB',(W*S,H*S),(12,14,18) if avant else (34,0,0)); d=ImageDraw.Draw(im)
    def ligne(v,u0,u1,c,e): d.line([pt(u0+(u1-u0)*i/60,v) for i in range(61)],fill=c,width=e*S,joint='curve')
    if avant:
        ligne(.10,.03,.97,(250,252,255),9)                     # sourcil lumineux
        ligne(.90,.05,.80,(235,242,255),6)
        for i in range(5):                                     # modules LED
            u=.20+i*.145; q=[pt(u,.30),pt(u+.11,.30),pt(u+.095,.68),pt(u-.015,.68)]
            d.polygon(q,fill=(32,38,48),outline=(120,132,150))
            a,c=pt(u+.012,.40),pt(u+.085,.56); d.rounded_rectangle([a[0],a[1],c[0],c[1]],radius=8*S,fill=(238,245,255))
        for u in (.86,.91,.96): d.line([pt(u,.18),pt(u-.035,.82)],fill=(250,252,255),width=6*S)
    else:
        ligne(.09,.02,.98,(255,60,40),8); ligne(.91,.02,.98,(215,22,12),6)
        for i in range(17):                                    # chevrons en LED
            u=.05+i*.053
            d.line([pt(u,.26),pt(u+.032,.50),pt(u,.74)],fill=(255,40,24),width=6*S,joint='curve')
        ligne(.50,.02,.98,(120,4,2),3)
    im.resize((W,H),Image.LANCZOS).save(f'r8_{nom}.png')
json.dump(zones,open('r8_zones.json','w'))
