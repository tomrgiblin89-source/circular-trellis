# Random rubble-stone band between r=114" and r=132": Voronoi cells, relaxed, clipped, joints shrunk
import math, random, json
from shapely.geometry import Point, MultiPoint, Polygon
from shapely.ops import voronoi_diagram
random.seed(17)
R1, R2 = 114.0, 132.0
ring = Point(0, 0).buffer(R2, 256).difference(Point(0, 0).buffer(R1, 256))
pts = []
while len(pts) < 175:
    a = random.uniform(0, 2*math.pi); r = math.sqrt(random.uniform(R1**2 - 30, R2**2 + 30))
    p = (r*math.cos(a), r*math.sin(a))
    if all((p[0]-q[0])**2 + (p[1]-q[1])**2 > 7.5**2 for q in pts): pts.append(p)
for it in range(3):   # Lloyd relaxation inside the band
    cells = voronoi_diagram(MultiPoint(pts), envelope=Point(0, 0).buffer(R2 + 40))
    new = []
    for c in cells.geoms:
        cc = c.intersection(ring)
        if cc.is_empty or cc.area < 1: continue
        new.append((cc.centroid.x, cc.centroid.y))
    pts = new
cells = voronoi_diagram(MultiPoint(pts), envelope=Point(0, 0).buffer(R2 + 40))
out = []
for c in cells.geoms:
    cc = c.intersection(ring)
    if cc.is_empty: continue
    geoms = [cc] if cc.geom_type == 'Polygon' else list(cc.geoms)
    for g in geoms:
        s = g.buffer(-0.3, join_style=2)          # ~5/8" joints
        if s.is_empty or s.area < 6: continue
        s = s if s.geom_type == 'Polygon' else max(s.geoms, key=lambda x: x.area)
        s = s.simplify(0.15)
        out.append([[round(x, 2), round(y, 2)] for x, y in list(s.exterior.coords)[:-1]])
json.dump(out, open('src/rubble.json', 'w'))
areas = [Polygon(p).area for p in out]
print(len(out), 'stones; mean size %.1f in' % math.sqrt(sum(areas)/len(areas)))
