"""Extrait les traits de chaque croquis (home/N.webp) en lignes brisées (home/N.json), pour le tracé animé."""
import json, glob, numpy as np
from PIL import Image
from skimage.morphology import skeletonize, remove_small_objects
from skimage.measure import approximate_polygon
from skimage.filters import gaussian

for f in sorted(glob.glob("home/*.webp")):
    g = np.array(Image.open(f).convert("L"), float)
    sq = skeletonize(remove_small_objects(gaussian(g, .8, preserve_range=True) > 62, 24))
    reste = set(zip(*np.nonzero(sq)))
    voisins = lambda p: [(p[0] + i, p[1] + j) for i in (-1, 0, 1) for j in (-1, 0, 1) if (i or j) and (p[0] + i, p[1] + j) in reste]
    bouts = sorted((p for p in reste if len(voisins(p)) == 1), key=lambda p: p[1])
    traits = []
    def suivre(p):
        chemin, d = [p], None
        reste.discard(p)
        while True:
            v = voisins(chemin[-1])
            if not v: return chemin
            # on continue tout droit aux croisements
            q = max(v, key=lambda q: 0 if d is None else (q[0] - chemin[-1][0]) * d[0] + (q[1] - chemin[-1][1]) * d[1])
            reste.discard(q); chemin.append(q)
            a = chemin[-6] if len(chemin) > 6 else chemin[0]
            d = (q[0] - a[0], q[1] - a[1])
    for p in bouts:
        if p in reste: traits.append(suivre(p))
    while reste: traits.append(suivre(next(iter(reste))))
    sortie = []
    for t in traits:
        if len(t) < 45: continue
        s = approximate_polygon(np.array(t), 3.5)
        sortie.append([int(v) for y, x in s for v in (x, y)])
    sortie.sort(key=lambda s: -len(s))
    json.dump({"w": g.shape[1], "h": g.shape[0], "t": sortie}, open(f.replace(".webp", ".json"), "w"), separators=(",", ":"))
    print(f, len(sortie))
