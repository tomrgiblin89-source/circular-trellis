import math, itertools, json
from shapely.geometry import Point, Polygon, box, LineString
from shapely import affinity
R = 123.0; BRICK = 114.0
def pol(r, d): a = math.radians(d); return (r*math.cos(a), r*math.sin(a))
def rect(cx, cy, w, d, face): return affinity.translate(affinity.rotate(box(-d/2, -w/2, d/2, w/2), face, origin=(0,0)), cx, cy)
def sector(r1, r2, t1, t2, n=24): return Polygon([pol(r2, t1+(t2-t1)*i/n) for i in range(n+1)] + [pol(r1, t2-(t2-t1)*i/n) for i in range(n+1)])
def clear(a, b):
    i = a.intersection(b).area; return -math.sqrt(i) if i > 0 else a.distance(b)
cols = [rect(*pol(R, 72*k), 12, 12, 72*k) for k in range(5)]
span = math.degrees(84/116); gap = math.degrees(7/R); c_end = 72 - gap; c_start = c_end - span
counter = sector(101, 131, c_start, c_end); mid = (c_start + c_end)/2
cook = sector(77, 100.5, mid - 10, mid + 10)
def corridor(deg, width, r0=92, r1=134):
    a = math.radians(deg); d = (math.cos(a), math.sin(a)); n = (-d[1], d[0]); h = width/2 + 3
    pts = [(d[0]*r0 + n[0]*h, d[1]*r0 + n[1]*h), (d[0]*r1 + n[0]*h, d[1]*r1 + n[1]*h), (d[0]*r1 - n[0]*h, d[1]*r1 - n[1]*h), (d[0]*r0 - n[0]*h, d[1]*r0 - n[1]*h)]
    return Polygon(pts)
C_DEG = 204.0
walks = {'A': corridor(252, 46), 'B': corridor(324, 48), 'C': corridor(C_DEG, 36)}
FP = (48.0, 0.0)
def adk(phi0, dc=56):
    return [rect(FP[0] + dc*math.cos(math.radians(phi0+60*i)), FP[1] + dc*math.sin(math.radians(phi0+60*i)), 31, 33, phi0+60*i) for i in range(6)]
fixed_base = [('counter', counter), ('cook', cook)] + [(f'col{k}', c) for k, c in enumerate(cols)] + [(f'walk{k}', w) for k, w in walks.items()] + [('pit', Point(*FP).buffer(18, 24))]
best_phi = None
for phi0 in range(14, 47, 2):
    ch = adk(phi0)
    w = min(clear(c, g) for c in ch for n, g in fixed_base if n != 'pit')
    if best_phi is None or w > best_phi[0]: best_phi = (w, phi0)
print('best Adirondack ring rotation:', best_phi)
phi0 = best_phi[1]
fixed = fixed_base + [(f'adk{i}', c) for i, c in enumerate(adk(phi0))]
res = []
for th in range(170, 262, 2):
    for r in range(36, 92, 2):
        tx, ty = pol(r, th); table = Point(tx, ty).buffer(30, 24)
        if min(clear(table, g) for n, g in fixed) < 4: continue
        for psi in range(0, 60, 5):
            grp = [table] + [rect(tx + 38*math.cos(math.radians(psi+60*i)), ty + 38*math.sin(math.radians(psi+60*i)), 22, 24, psi+60*i) for i in range(6)]
            w = min(clear(a, g) for a in grp for n, g in fixed)
            rmax = max(math.hypot(*p) for a in grp for p in a.exterior.coords)
            sc = min(w, 9) - 0.06*abs(th - 210) - 0.5*max(0, rmax - BRICK)
            res.append((round(sc, 2), round(w, 1), round(rmax, 1), th, r, psi))
res.sort(key=lambda t: -t[0])
for t in res[:6]: print(t)
b = res[0]
json.dump({'phi0': phi0, 'table': {'deg': b[3], 'r': b[4], 'psi': b[5]}, 'counter': {'start': round(c_start, 2), 'span': round(span, 2)}, 'C_deg': C_DEG}, open('tools/layout_v3.json', 'w'))
