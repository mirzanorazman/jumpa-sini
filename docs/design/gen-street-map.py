import math, random, sys
# usage: gen-street-map.py OUT.svg [light|dark]
random.seed(7)
DARK = len(sys.argv) > 2 and sys.argv[2] == 'dark'
C = dict(bg='#1C0D07', park='#2A1A0C', river='#3A1A0C', street='#3A2014', art='#4A2818', artc='#2E170C', hw='#6A3016', hwc='#4A200E') if DARK else \
    dict(bg='#FBE9D8', park='#EEDDBF', river='#F3D3B5', street='#FFFFFF', art='#FFFFFF', artc='#F4D9C1', hw='#FFD7B5', hwc='#F6C59C')
W,H=780,1688
out=[]
def P(*a): out.append(''.join(a))
P(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
P('<defs>')
patches=[]
# patches: cx,cy,r,angle,spacing
specs=[(160,260,300,12,34),(560,180,280,-20,30),(640,620,300,35,38),(180,780,320,-8,32),(420,980,260,20,28),
       (150,1280,330,40,36),(560,1360,340,-15,32),(380,1620,260,5,30),(420,520,200,-35,26),(700,1050,240,8,34)]
for i,(cx,cy,r,a,s) in enumerate(specs):
    pts=[]
    n=11
    for k in range(n):
        t=2*math.pi*k/n
        rr=r*(0.72+0.38*random.random())
        pts.append(f'{cx+rr*math.cos(t):.0f},{cy+rr*math.sin(t):.0f}')
    P(f'<clipPath id="c{i}"><polygon points="{" ".join(pts)}"/></clipPath>')
P('</defs>')
P(f'<rect width="{W}" height="{H}" fill="{C['bg']}"/>')
# parks
for (x,y,rx,ry) in [(600,860,90,60),(120,520,70,95),(300,1450,110,70),(660,1560,80,60),(470,300,60,45)]:
    P(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{C['park']}" transform="rotate({random.randint(-30,30)} {x} {y})"/>')
# river (Klang-ish), meandering
pts=[(-20,1100),(90,1060),(170,1120),(260,1040),(330,900),(300,760),(380,640),(470,600),(520,480),(610,420),(690,300),(800,250)]
d='M'+' '.join(f'{x},{y}' for x,y in pts[:1])
for i in range(1,len(pts)):
    x0,y0=pts[i-1];x1,y1=pts[i]
    d+=f' Q{x0+(x1-x0)*0.5+random.randint(-30,30)},{y0+(y1-y0)*0.5+random.randint(-30,30)} {x1},{y1}'
P(f'<path d="{d}" fill="none" stroke="{C['river']}" stroke-width="22" stroke-linecap="round"/>')
# minor street grids
for i,(cx,cy,r,a,s) in enumerate(specs):
    P(f'<g clip-path="url(#c{i})" stroke="{C['street']}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.95"><g transform="rotate({a} {cx} {cy})">')
    segs=[]
    for k in range(-int(r*1.3/s),int(r*1.3/s)+1):
        y=cy+k*s+random.uniform(-4,4)
        x=cx-r*1.3
        while x<cx+r*1.3:
            L=random.uniform(40,180)
            if random.random()>0.12: segs.append(f'M{x:.0f} {y:.0f}h{L:.0f}')
            x+=L+random.uniform(0,10)
    for k in range(-int(r*1.3/(s*1.5)),int(r*1.3/(s*1.5))+1):
        x=cx+k*s*1.5+random.uniform(-5,5)
        y=cy-r*1.3
        while y<cy+r*1.3:
            L=random.uniform(30,140)
            if random.random()>0.25: segs.append(f'M{x:.0f} {y:.0f}v{L:.0f}')
            y+=L+random.uniform(0,14)
    P(f'<path d="{"".join(segs)}"/></g></g>')
# arterials and highways
def curve(pts,w,col,casing=None):
    d='M%d,%d'%pts[0]
    for i in range(1,len(pts)):
        x0,y0=pts[i-1];x1,y1=pts[i]
        d+=f' Q{(x0+x1)/2+random.randint(-40,40)},{(y0+y1)/2+random.randint(-40,40)} {x1},{y1}'
    if casing: P(f'<path d="{d}" fill="none" stroke="{casing}" stroke-width="{w+4}" stroke-linecap="round"/>')
    P(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round"/>')
art=[[(-20,420),(200,470),(420,430),(800,500)],[(-20,900),(260,880),(520,960),(800,900)],[(120,-20),(160,400),(110,800),(200,1200),(140,1700)],
     [(640,-20),(600,500),(700,1000),(620,1700)],[(-20,1480),(300,1380),(560,1500),(800,1420)],[(300,-20),(380,700),(300,1100),(420,1700)]]
for a in art: curve(a,7,C['art'],C['artc'])
hw=[[(-20,640),(250,600),(500,700),(800,660)],[(-20,1260),(240,1180),(470,1220),(800,1140)],[(480,-20),(460,600),(520,1100),(470,1700)]]
for a in hw: curve(a,10,C['hw'],C['hwc'])
P('</svg>')
open(sys.argv[1],'w').write('\n'.join(out))
