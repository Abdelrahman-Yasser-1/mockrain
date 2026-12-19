# Draws the Mockrain app icon at 1024 px: python3 draw-icon.py [out.png]
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S=4  # supersample
N=1024*S
def P(x,y): return (x*S,y*S)
def cubic(p0,p1,p2,p3,n=40):
    t=np.linspace(0,1,n)[:,None]; p0,p1,p2,p3=map(np.array,(p0,p1,p2,p3))
    pts=((1-t)**3)*p0+3*((1-t)**2)*t*p1+3*(1-t)*t*t*p2+t**3*p3
    return [tuple(q) for q in pts]
def path(cmds):
    pts=[]; cur=None
    for c in cmds:
        if c[0]=='M': cur=c[1]; pts.append(cur)
        elif c[0]=='L': cur=c[1]; pts.append(cur)
        elif c[0]=='C': seg=cubic(cur,c[1],c[2],c[3]); pts+=seg[1:]; cur=c[3]
    return [P(*p) for p in pts]
def lin_grad(stops, x0,y0,x1,y1):
    yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
    dx,dy=(x1-x0)*S,(y1-y0)*S
    t=((xx-x0*S)*dx+(yy-y0*S)*dy)/(dx*dx+dy*dy); t=np.clip(t,0,1)
    out=np.zeros((N,N,4),np.float32)
    offs=[s[0] for s in stops]; cols=[np.array(s[1],np.float32) for s in stops]
    for c in range(4):
        out[...,c]=np.interp(t,offs,[col[c] for col in cols])
    return Image.fromarray(out.astype(np.uint8),'RGBA')
def hexc(h,a=255): h=h.lstrip('#'); return (int(h[0:2],16),int(h[2:4],16),int(h[4:6],16),a)
def mask_poly(pts):
    m=Image.new('L',(N,N),0); ImageDraw.Draw(m).polygon(pts,fill=255); return m
canvas=Image.new('RGBA',(N,N),(0,0,0,0))
# background rounded square
bgm=Image.new('L',(N,N),0); ImageDraw.Draw(bgm).rounded_rectangle([P(64,64),P(960,960)],radius=208*S,fill=255)
bg=lin_grad([(0,hexc('#5a4cf0')),(1,hexc('#1d1566'))],64,64,960,960)
canvas.paste(bg,(0,0),bgm)
# soft glow top-left
glow=Image.new('L',(N,N),0); ImageDraw.Draw(glow).ellipse([P(120,80),P(700,560)],fill=90); glow=glow.filter(ImageFilter.GaussianBlur(120*S))
glowc=Image.new('RGBA',(N,N),hexc('#a99cff')); 
from PIL import ImageChops
glow=ImageChops.multiply(glow,bgm)
canvas=Image.composite(glowc,canvas,glow) if False else Image.alpha_composite(canvas,Image.merge('RGBA',(*glowc.split()[:3],glow)))
# border
ImageDraw.Draw(canvas).rounded_rectangle([P(66,66),P(958,958)],radius=206*S,outline=(255,255,255,40),width=4*S)
# ribbon M
rib=path([('M',(220,600)),('C',(214,470),(250,330),(352,298)),('C',(432,274),(478,330),(512,392)),('C',(552,322),(604,262),(684,286)),('C',(786,318),(812,456),(804,600)),('L',(712,600)),('C',(716,512),(700,436),(660,424)),('C',(616,412),(582,470),(546,532)),('L',(478,532)),('C',(440,466),(408,406),(366,420)),('C',(326,434),(312,516),(314,600)),('L',(220,600))])
ribm=mask_poly(rib)
ribc=lin_grad([(0,hexc('#ffffff')),(0.5,hexc('#d6d1ff')),(1,hexc('#8e7cff'))],260,280,800,620)
canvas.paste(ribc,(0,0),ribm)
# rain streaks
rainl=Image.new('L',(N,N),0); d=ImageDraw.Draw(rainl)
for (x0,y0,x1,y1) in [(424,648,392,728),(516,648,470,770),(608,648,576,728)]:
    w=30*S; d.line([P(x0,y0),P(x1,y1)],fill=255,width=w)
    for (x,y) in [(x0,y0),(x1,y1)]: d.ellipse([P(x-15,y-15),P(x+15,y+15)],fill=255)
rainc=lin_grad([(0,hexc('#c9bfff')),(1,hexc('#7ad6ff'))],0,640,0,780)
canvas.paste(rainc,(0,0),rainl)
# drop
drop=path([('M',(452,800)),('C',(452,800),(420,842),(420,864)),('C',(420,884),(434,898),(452,898)),('C',(470,898),(484,884),(484,864)),('C',(484,842),(452,800),(452,800))])
canvas.paste(Image.new('RGBA',(N,N),hexc('#7ad6ff')),(0,0),mask_poly(drop))
out=canvas.resize((1024,1024),Image.LANCZOS)
import sys
out.save(sys.argv[1] if len(sys.argv) > 1 else 'mockrain-icon-1024.png')
