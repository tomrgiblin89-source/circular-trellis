import math, itertools, json, random
exec(open('tools/layout_v3.py').read().split("FP = (48.0, 0.0)")[0].replace("def corridor(deg, width, r0=92, r1=134):", "def corridor(deg, width, r0=104, r1=134):"))
FP = (48.0, 0.0)
base = [('counter', counter), ('cook', cook)] + [(f'col{k}', c) for k, c in enumerate(cols)] + [(f'walk{k}', w) for k, w in walks.items()]
def evaluate(p):
    ch = [rect(FP[0] + p['dc']*math.cos(math.radians(a)), FP[1] + p['dc']*math.sin(math.radians(a)), 31, 33, a) for a in p['adk']]
    tx, ty = pol(p['r'], p['th'])
    grp = [Point(tx, ty).buffer(30, 24)] + [rect(tx + 37*math.cos(math.radians(p['psi']+60*i)), ty + 37*math.sin(math.radians(p['psi']+60*i)), 22, 24, p['psi']+60*i) for i in range(6)]
    items = [(f'adk{i}', c) for i, c in enumerate(ch)] + [(f'tab{i}', g) for i, g in enumerate(grp)] + [('pit', Point(*FP).buffer(18, 24))]
    w = 1e9; wp = None
    for na, ga in items:
        for nb, gb in base:
            d = clear(ga, gb)
            if d < w: w, wp = d, (na, nb)
    for (na, ga), (nb, gb) in itertools.combinations(items, 2):
        if na.startswith('tab') and nb.startswith('tab'): continue
        d = clear(ga, gb)
        if d < w: w, wp = d, (na, nb)
    rmax = max(math.hypot(*q) for g in grp for q in g.exterior.coords)
    return w - 0.05*abs(p['th'] - 210) - 0.3*max(0, rmax - BRICK), w, wp, rmax
best = {'dc': 54, 'adk': [28, 118, 170, 222, 274, 340], 'th': 194, 'r': 58, 'psi': 55}
bs = evaluate(best); random.seed(3)
for it in range(1500):
    p = {'dc': min(56, max(50, best['dc'] + random.choice([-1, 0, 0, 1]))), 'adk': [a + random.uniform(-3, 3) for a in best['adk']],
         'th': best['th'] + random.uniform(-4, 4), 'r': best['r'] + random.uniform(-3, 3), 'psi': best['psi'] + random.uniform(-6, 6)}
    s = evaluate(p)
    if s[0] > bs[0]: best, bs = p, s
print('score %.2f clearance %.2f limiting %s rmax %.1f' % (bs[0], bs[1], bs[2], bs[3]))
best['adk'] = [round(a, 1) for a in best['adk']]; best = {k: (round(v, 1) if isinstance(v, float) else v) for k, v in best.items()}
print(best)
json.dump({'dc': best['dc'], 'adk': best['adk'], 'table': {'deg': best['th'], 'r': best['r'], 'psi': best['psi']}, 'counter': {'start': round(c_start, 2), 'span': round(span, 2)}, 'C_deg': C_DEG}, open('tools/layout_v3.json', 'w'))
