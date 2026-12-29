# Choirzy, a Shih Tzu lying on his round cushion: gives relief to the drawing of dessin.py and writes choirzy.bin.
#   python personnage/outils/chien/modeler.py [folder]        (numpy, scipy; in personnage/ or in the folder given)
# The room never turns: he is always seen from the front, from a little higher or a little lower. So every flat shape
# of the drawing is laid on a curved surface, at its true distance from the eye: seen from the angle of the drawing
# he is exactly the drawing, and everywhere else his pieces slide in front of each other like those of a real body.
# Metres. x to the right of the image, y up, z towards the viewer. Shapes are painted in the order of the file.
import os, sys
import numpy as np
from scipy.interpolate import RBFInterpolator
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dessin import AXE, D, courbe
SORTIE = os.path.join(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'), 'choirzy.bin')
A = lambda *x: np.array(x, float)
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
E0 = np.radians(18.7); K = .00072; CX, CY = 395, 366; HAUT = .080; TETE = .95  # angle and scale of the drawing, top of the cushion, size of the head
SE, CE = np.sin(E0), np.cos(E0)
sol = lambda y: (y - CY) * K / SE  # how near a point of the drawing is when it touches the cushion

# ---- how near each piece is (m): x, y of the drawing, then z; None: it touches the cushion
RELIEF = {
    'corps': [(150, 300, -.03), (175, 235, -.02), (225, 192, -.03), (300, 178, -.03), (400, 186, -.03), (440, 220, .0), (200, 352, None), (190, 270, .045), (250, 240, .06), (250, 290, .085), (240, 335, .085), (296, 270, .05), (340, 260, .045), (380, 330, .045), (330, 382, None), (300, 384, None), (410, 380, None), (260, 355, .062), (270, 397, None), (225, 378, None), (296, 378, .055)],
    'queue': [(174, 242, -.005), (150, 270, .02), (120, 290, .03), (103, 335, .035), (150, 340, .075), (188, 360, .07), (114, 374, .045), (160, 421, None), (140, 402, None), (188, 398, None)],
    'poitrail': [(430, 196, .03), (610, 205, .03), (520, 190, .06), (520, 290, .115), (392, 300, .035), (628, 262, .035), (400, 378, None), (465, 400, None), (450, 350, .085), (520, 360, .125), (520, 438, None), (570, 443, None), (585, 420, .150), (545, 400, .160), (612, 330, .035), (660, 350, .06), (640, 392, None), (690, 406, None), (712, 385, .06), (690, 365, .07), (590, 340, .07)],
    'nuque': [(350, 190, -.03), (398, 188, -.028), (370, 206, -.02), (440, 178, .0), (500, 176, .015), (560, 186, .025), (610, 206, .035), (648, 256, .045), (400, 250, .03), (450, 250, .055), (530, 230, .065), (420, 320, .045), (540, 330, .09), (640, 310, .06)],
    'tete': [(533, 40, .125), (440, 130, .120), (627, 130, .120), (455, 220, .125), (612, 220, .125), (533, 90, .165), (487, 137, .165), (580, 137, .165), (533, 135, .180), (533, 160, .205), (533, 185, .200), (480, 195, .170), (587, 195, .170), (533, 225, .185), (533, 252, .165), (500, 245, .150), (567, 245, .150)],
    'oreille': [(460, 60, .115), (607, 60, .115), (380, 150, .085), (687, 150, .085), (425, 212, .100), (642, 212, .100), (450, 150, .110), (617, 150, .110), (415, 140, .105), (652, 140, .105)],
}
CHAMP = {'museau': 'tete', 'nez': 'tete', 'oeilG': 'tete', 'oeilD': 'tete', 'teteG': 'tete', 'teteD': 'tete', 'museauG': 'tete', 'museauD': 'tete', 'nezG': 'tete', 'nezD': 'tete', 'oreilleG': 'oreille', 'oreilleD': 'oreille'}
def surface(l):
    l = np.array([(x, y, sol(y) if z is None else z) for x, y, z in l], float); return RBFInterpolator(l[:, :2] / 100, l[:, 2], kernel='thin_plate_spline', smoothing=.0004)
SURF = {k: surface(l) for k, l in RELIEF.items()}
NUQUE = A(AXE, 236)  # the head is a little smaller than drawn, around this point
def lieu(p, champ, plat=False):  # from the drawing to the room
    z = sol(p[:, 1]) if champ == 'ombre' else SURF[champ](p / 100)
    if plat: z = np.full(len(p), SURF[champ](p.mean(0, keepdims=True) / 100)[0] + .002)
    if champ in ('tete', 'oreille'): p = NUQUE + (p - NUQUE) * TETE
    if champ != 'ombre': z = np.maximum(z, sol(p[:, 1]))  # nothing goes into the cushion
    v = (CY - p[:, 1]) * K; return np.stack([(p[:, 0] - CX) * K, HAUT + (v + z * SE) / CE, z], 1)

# ---- a flat shape becomes triangles, small enough to follow the relief
def simplifier(p, e):
    def garder(i, j):
        if j - i < 2: return []
        d = p[j] - p[i]; q = p[i + 1:j] - p[i]; h = np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / (np.linalg.norm(d) + 1e-9); m = int(h.argmax()) + i + 1
        return garder(i, m) + [m] + garder(m, j) if h[m - i - 1] > e else []
    m = len(p) // 2; q = np.r_[p, p[:1]]; p = q; return p[[0] + garder(0, m) + [m] + garder(m, len(q) - 1)]
croix = lambda a, b, c: (b[..., 0] - a[..., 0]) * (c[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c[..., 0] - a[..., 0])
def decouper(p):  # ears cut one by one, the best shaped first
    aire = .5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - p[:, 1] * np.roll(p[:, 0], -1)); s = np.sign(aire); I = list(range(len(p))); T = []
    while len(I) > 3:
        best = None
        for k in range(len(I)):
            a, b, c = p[I[k - 1]], p[I[k]], p[I[(k + 1) % len(I)]]; w = croix(a, b, c) * s
            if w <= 1e-9: continue
            q = p[[i for i in I if i not in (I[k - 1], I[k], I[(k + 1) % len(I)])]]
            dedans = ((croix(a, b, q) * s > -1e-9) & (croix(b, c, q) * s > -1e-9) & (croix(c, a, q) * s > -1e-9)).sum()  # none, unless the outline crosses itself
            forme = -dedans + w / max(((a - b) ** 2).sum(), ((b - c) ** 2).sum(), ((c - a) ** 2).sum())
            if best is None or forme > best[0]: best = (forme, k)
        if best is None: break
        k = best[1]; T.append((I[k - 1], I[k], I[(k + 1) % len(I)])); I.pop(k)
    T.append(tuple(I[:3])); T = np.array(T); couvert = np.abs(croix(p[T[:, 0]], p[T[:, 1]], p[T[:, 2]])).sum() / 2; return T, couvert / abs(aire)
def affiner(p, T, L):
    p = list(map(tuple, p))
    while True:
        P = np.array(p); mil = {}; N = []; coupe = False
        for t in T:
            e = [np.linalg.norm(P[t[i]] - P[t[(i + 1) % 3]]) for i in range(3)]; i = int(np.argmax(e))
            if e[i] <= L: N.append(tuple(t)); continue
            N.append((*t, i))
        # only the longest edges are cut, and the triangles on both sides together
        for t in N:
            if len(t) == 4: a, b = t[t[3]], t[(t[3] + 1) % 3]; mil.setdefault((min(a, b), max(a, b)), None)
        O = []
        for t in N:
            t = t[:3]; m = []
            for i in range(3):
                c = (min(t[i], t[(i + 1) % 3]), max(t[i], t[(i + 1) % 3]))
                if c in mil:
                    if mil[c] is None: mil[c] = len(p); p.append(tuple((P[c[0]] + P[c[1]]) / 2))
                    m.append(mil[c])
                else: m.append(None)
            pol = [x for i in range(3) for x in (t[i], m[i]) if x is not None]; coupe |= len(pol) > 3
            if len(pol) == 3: O.append(t)
            elif len(pol) == 6: O += [(t[0], m[0], m[2]), (m[0], t[1], m[1]), (m[2], m[1], t[2]), (m[0], m[1], m[2])]
            else:
                k = next(i for i in range(len(pol)) if pol[i] in m); pol = pol[k:] + pol[:k]; O += [(pol[0], pol[i], pol[i + 1]) for i in range(1, len(pol) - 1)]
        T = O
        if not coupe: return np.array(p), np.array(T)

P, F, C, G = [], [], [], []; n = 0  # points, triangles, colours (r g b opacity), kind (group, matter, softness)
GROUPE = {'ombre': 0, 'corps': 1, 'poitrail': 1, 'oreilleG': 3, 'oreilleD': 3, 'queue': 4, 'nuque': 5}
def ajouter(v, f, c, groupe, matiere, souple):
    global n
    P.append(v); F.append(f + n); n += len(v); C.append(np.broadcast_to(c, (len(v), 4))); G.append(np.stack([np.full(len(v), groupe), np.full(len(v), matiere), np.round(np.clip(souple, 0, 1) * 255), np.zeros(len(v))], 1))

# ---- the cushion: a round pouf, navy on the side, checked on top (painted by choirzy.ts)
R = .250; NU = 72
def tourner(prof, matiere, ordre):
    prof = np.array(prof); u = np.linspace(0, 2 * np.pi, NU, endpoint=False); v = np.stack([prof[None, :, 0] * np.sin(u)[:, None], np.broadcast_to(prof[:, 1], (NU, len(prof))), prof[None, :, 0] * np.cos(u)[:, None]], -1); i = np.arange(NU * len(prof)).reshape(NU, -1); j = np.roll(i, -1, 0)
    q = np.stack([i[:, :-1], i[:, 1:], j[:, 1:], j[:, :-1]], -1)[ordre(u)].reshape(-1, 4); ajouter(v.reshape(-1, 3), np.concatenate([q[:, None, [0, 1, 2]], q[:, None, [0, 2, 3]]], 1).reshape(-1, 3), A(1, 1, 1, 1), 0, matiere, np.zeros(NU * len(prof)))
t = np.linspace(-1, 1, 11); tourner([(R - .026 + .045 * (1 - abs(x) ** 2.6), (HAUT - .006) * (x + 1) / 2) for x in t], 3, lambda u: np.argsort(np.cos(u + np.pi / NU)))  # the far side first
r = np.linspace(1, 0, 9); tourner([(R * x, HAUT - .0065 * x ** 6) for x in r], 2, lambda u: np.arange(NU))

# ---- the drawing
for k, (piece, couleur, s, alpha, nom) in enumerate(D):
    champ = CHAMP.get(piece, piece); p = simplifier(courbe(s, 2.0), .16); T, ok = decouper(p)
    if abs(ok - 1) > .01: print('shape', k, nom or piece, 'covers', round(ok, 3))
    p, T = affiner(p, T, 30 if champ != 'ombre' else 60); v = lieu(p, champ, piece.startswith('oeil')); groupe = GROUPE.get(piece, 2)
    if piece == 'ombre': v[:, 1] += .0005
    souple = (v[:, 1] - HAUT) / .11 if groupe in (1, 5) else np.linalg.norm(p - A(172, 250), axis=1) / 185 if groupe == 4 else np.hypot(np.abs(p[:, 0] - AXE) - 78, p[:, 1] - 72) / 145 if groupe == 3 else np.zeros(len(v))
    ajouter(v, T, np.r_[hexa(couleur), alpha], groupe, 1 if piece.startswith('oeil') else 0, souple)
P, F, C, G = map(np.concatenate, (P, F, C, G))
lo, hi = P.min(0), P.max(0); z = lieu(np.array([NUQUE]), 'oreille')[0]
oeil = lieu(np.array([[580., 137.]]), 'tete', True)[0] - z; mesures = [oeil[0], oeil[1], 18.5 * TETE * K, 18.5 * TETE * K / CE, HAUT, R]
# file: counts, box, neck, an eye from the neck and its two radii, top and radius of the cushion, then per point position (u16 x3) and softness, colour and opacity, group and matter
with open(SORTIE, 'wb') as o:
    np.array([len(P), len(F)], '<u4').tofile(o); np.concatenate([lo, hi, z, mesures]).astype('<f4').tofile(o)
    np.concatenate([np.round((P - lo) / (hi - lo) * 65535), G[:, 2:3] / 255 * 65535], 1).astype('<u2').tofile(o)
    np.round(np.clip(C, 0, 1) * 255).astype('u1').tofile(o); G[:, [0, 1]].astype('u1').tofile(o); F.astype('<u2').tofile(o)
print(len(P), 'points', len(F), 'triangles', os.path.getsize(SORTIE), 'bytes', 'box', lo.round(3), hi.round(3), 'neck', z.round(3))
