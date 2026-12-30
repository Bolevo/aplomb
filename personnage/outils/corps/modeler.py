# Models the character: the CC0 stylised woman of the Blender Studio, given the proportions of the
# skeleton the poses were written for, an adult face, hair, clothes and skin weights.
#   python personnage/outils/corps/modeler.py [folder]      writes corps.bin and squelette.json in personnage/, or in the
#   folder given, to compare. Always the same bytes from the same sources (numpy, scipy). base.npz comes from base.py.
import json, os, sys
import numpy as np
from scipy.sparse import coo_matrix, diags
from articulations import N, PAR, T, ICI, source
from cheveux import cheveux
D = np.load(ICI + '/base.npz'); v = D['v'].copy(); f = D['f'].astype(int); sets = D['s'].astype(int)
W = np.zeros((len(v), len(N))); W[np.repeat(np.arange(len(v)), D['n']), D['os']] = D['poids']; W /= W.sum(1, keepdims=True)
n = len(v); ix = {a: i for i, a in enumerate(N)}
e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]), 1), axis=0); e = e[e[:, 0] != e[:, 1]]
Adj = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); Adj = diags(1 / np.asarray(Adj.sum(1)).ravel()) @ Adj
def lisser(x, k, m=1.0, a=.5): # smoothing of anything carried by the points, where m is 1
    m = np.asarray(m, float); m = m[:, None] if m.ndim and x.ndim > 1 else m
    for _ in range(k): x = x + m * a * (Adj @ x - x)
    return x
def tendre(x, k, m): # same, without losing volume
    for _ in range(k): x = lisser(lisser(x, 1, m, .55), 1, m, -.58)
    return x
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def points(*k): m = np.zeros(n); m[np.unique(f[np.isin(sets, k)])] = 1; return m
def normales(v, f):
    a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]); o = np.zeros_like(v)
    for i in range(4): np.add.at(o, f[:, i], a)
    return o / np.maximum(1e-12, np.linalg.norm(o, axis=1, keepdims=True))
sg = np.sign(v[:, 0]); X = np.abs(v[:, 0])

# ---- the face, still at its own size: the sculpture of the base, five broad moves and nothing more. Its nose, lips, jaw and
# chin stay the sculpted ones. To change the face, change a line here; do not add one on top.
def vers(c, k, m): # brings the points closer to c (mirrored), per axis
    C = np.c_[sg * c[0], np.full(n, c[1]), np.full(n, c[2])]; return (v - C) * (np.asarray(k) - 1) * m[:, None]
g = lambda c, r: np.exp(-(((X - c[0]) ** 2 + (v[:, 1] - c[1]) ** 2 + (v[:, 2] - c[2]) ** 2) / r ** 2))
E0 = np.array([.0473081, 1.46327874, .08063169]); KO = .92; RO = .0383909 * KO; oeil = np.sqrt((X - E0[0]) ** 2 + (v[:, 1] - E0[1]) ** 2)
oreille = lisser(points(29), 3) * (points(29) > 0); bas = ss(1.415, 1.335, v[:, 1]) * ss(.03, .10, v[:, 2]) * points(44, 45, 46, 47, 48); coin = g([.0265, 1.388, .130], .012)
v = v + vers([.088, 1.452, .012], [.55, .66, .66], oreille) \
    + vers([0, 1.420, .122], [.66, .90, .78], np.minimum(1, 1.15 * g([0, 1.416, .154], .028))) \
    + vers(E0, [KO, KO, KO], (1 - ss(.036, .066, oeil)) * (v[:, 2] > .03)) \
    + np.c_[sg * .0016 * coin, .0062 * coin, -.0014 * coin] \
    + np.c_[-v[:, 0] * .10 * bas, -.004 * bas, .001 * bas]
# in this order: small ears, a finer nose, eyes of a natural size, a quiet smile, the chin

# eyelids: how much each point turns around the eye when it closes, and the line of the lashes
def cotes(*k): return points(*k) > 0
band, inner, outer, rest = cotes(28), cotes(37), cotes(27), cotes(44)
p = v - np.c_[sg * E0[0], np.full(n, E0[1]), np.full(n, E0[2])]; px = p[:, 0] * sg; phi = np.arctan2(p[:, 1], p[:, 2])
marge = band & inner; order = np.argsort(px[marge]); mx, mp = px[marge], phi[marge]
mid = np.interp(px, [mx.min(), 0, mx.max()], [np.mean(mp[np.argsort(mx)[:4]]), -.05, np.mean(mp[np.argsort(mx)[-4:]])])
up = mp > np.interp(mx, [mx.min(), 0, mx.max()], [np.mean(mp[np.argsort(mx)[:4]]), -.05, np.mean(mp[np.argsort(mx)[-4:]])])
def courbe(sel): c = np.polyfit(mx[sel], mp[sel], 4); return lambda x: np.polyval(c, np.clip(x, mx.min(), mx.max()))
haut, basse = courbe(up), courbe(~up)
fold = np.clip(haut(px) - basse(px), 0, 2) * .69
fixe = rest.astype(float) + (phi < mid) * (band | inner | outer); lid = np.where(band | inner, 1.0, 0.0) * (phi >= mid)
libre = outer & ~band & ~rest & (phi >= mid)
for _ in range(60): lid = np.where(libre, Adj @ lid, lid)
lid *= (outer | band | inner); lid = np.clip(lid, 0, 1) * np.clip(fold, 0, 2) * (np.abs(v[:, 0]) > .005)
# seen through the skin, inside the socket: closes with the lid too
bord_ = ss(1.115, 1.03, np.linalg.norm(p, axis=1) / RO) * (band | inner) * ss(-.021, -.012, px); cil = np.where(phi >= mid - .03, .5 + .5 * bord_, .45 * bord_) * (bord_ > 0)  # upper lashes, then lower ones (seen when the eye is closed)

# ---- the trunk under the clothes: one smooth shape
vy = v[:, 1]; bras = np.isin(np.arange(n), np.where(W[:, [i for i, a in enumerate(N) if a.startswith(('upperarm', 'lowerarm', 'wrist', 'finger'))]].sum(1) > .5)[0])
haut_ = ss(1.00, 1.04, vy) * ss(1.262, 1.235, vy) * ~bras; v = tendre(v, 14, haut_); v = lisser(v, 3, haut_)
bassin = ss(.70, .74, vy) * ss(1.0, .95, vy) * ~bras; v = tendre(v, 10, bassin); v = lisser(v, 1, bassin)
v = lisser(v, 3, ss(1.0, .9, W[:, ix['head']]) * (vy < 1.33) * (vy > .13) * ss(.02, .2, 1 - W[:, [i for i, a in enumerate(N) if a.startswith(('finger', 'wrist'))]].sum(1)))

# ---- from the joints of the mesh to those of the skeleton
P = source(); Q = T.copy(); unit = lambda a: a / np.linalg.norm(a)
for i, a in enumerate(N): # shoulders a little narrower than the first body
    s = 1 if a.endswith('.L') else -1; b = a[:-2]
    if b == 'shoulder01': Q[i, 0] -= s * .004
    elif b.startswith(('upperarm', 'lowerarm', 'wrist', 'finger')): Q[i, 0] -= s * .006
def arc(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); d = a @ b; k = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + k + k @ k / (1 + d)
def repere(a, b): x = unit(a); z = unit(b - x * (b @ x)); return np.stack([x, np.cross(z, x), z], 1)
def ry(d): c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
maps = [None] * len(N); TETE = np.array([.865, .94, .895]); ECHELLE = .95  # the head next to the body: everything on it (hair, eyes, paint) follows this one number
def segment(a, b, r):
    i, j = ix[a], ix[b]; x, y = P[j] - P[i], Q[j] - Q[i]; u = unit(x); maps[i] = (arc(x, y) @ (r * (np.eye(3) - np.outer(u, u)) + np.linalg.norm(y) / np.linalg.norm(x) * np.outer(u, u)), P[i], Q[i])
sp = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head']
large = dict(zip(sp, [1.12, 1.13, 1.18, 1.20, 1.17, 1.13, 1.10, 1.08, 1.05])); epais = dict(zip(sp, [1.10, 1.11, 1.15, 1.16, 1.14, 1.1, 1.05, 1.02, 1.0]))
for a in sp[:-1]:
    o = 'spine05' if a == 'root' else a; b = sp[sp.index(o) + 1]
    maps[ix[a]] = (np.diag([large[a], (Q[ix[b]][1] - Q[ix[o]][1]) / (P[ix[b]][1] - P[ix[o]][1]), epais[a]]), P[ix[o]], Q[ix[o]])
maps[ix['head']] = (np.diag(TETE), P[ix['head']], Q[ix['head']])
for s, g_ in (('.L', 1), ('.R', -1)):
    for a, b, r in [('clavicle', 'shoulder01', 1.1), ('shoulder01', 'upperarm01', 1.1), ('upperarm01', 'lowerarm01', 1.14), ('upperarm02', 'lowerarm01', 1.14), ('lowerarm01', 'wrist', 1.12), ('lowerarm02', 'wrist', 1.08), ('upperleg01', 'lowerleg01', 1.04), ('upperleg02', 'lowerleg01', 1.05), ('lowerleg01', 'foot', 1.05), ('lowerleg02', 'foot', 1.05)]: segment(a + s, b + s, r)
    w, h = ix['wrist' + s], lambda a, S: S[ix[a + s]]
    M = repere(h('finger3-1', T) - h('wrist', T), h('finger2-1', T) - h('finger5-1', T)) @ repere(h('finger3-1', P) - h('wrist', P), h('finger2-1', P) - h('finger5-1', P)).T * 1.02
    for a in N:
        if a.endswith(s) and a.startswith(('wrist', 'finger')): maps[ix[a]] = (M, P[w], Q[w])
    M = ry(-9 * g_) * 1.03; M[1] = [0, .0668 / P[ix['foot' + s]][1], 0]; t = Q[ix['foot' + s]].copy(); t[1] = .0668
    for a in ('foot' + s, 'toes' + s): maps[ix[a]] = (M, P[ix['foot' + s]], t)
v = sum(W[:, [i]] * ((v - m[1]) @ m[0].T + m[2]) for i, m in enumerate(maps) if m); v[:, 1] = np.maximum(v[:, 1], 0)
J = Q.copy()
for i, a in enumerate(N):
    if a.startswith(('finger', 'toes')): M, p0, q0 = maps[i]; J[i] = (P[i] - p0) @ M.T + q0
M, p0, q0 = maps[ix['head']]; E1 = (E0 - p0) @ M.T + q0
v = lisser(v, 2, (v[:, 1] < 1.40) * (1 - W[:, [i for i, a in enumerate(N) if a.startswith(('finger', 'wrist', 'toes', 'foot'))]].sum(1)))

# ---- hair and clothes: distance to their edge, and their thickness
def implantation(p): # height of the hairline all around the head
    a = np.degrees(np.arctan2(np.abs(p[:, 0]), p[:, 2] - .035)); return np.interp(a, [0, 18, 34, 48, 60, 72, 82, 95, 112, 125, 145, 180], [1.642, 1.641, 1.632, 1.609, 1.584, 1.562, 1.555, 1.558, 1.532, 1.500, 1.472, 1.464])
tete = W[:, ix['head']] + W[:, ix['neck03']] + W[:, ix['neck02']]
chev = np.where(tete > .3, v[:, 1] - implantation(v), -.05); chev = np.where(points(29) > 0, -.05, chev); chev = lisser(chev, 4, tete > .3)
nor = normales(v, f); H = np.array([0, 1.60, .02])
v += nor * (.0125 * ss(-.002, .030, chev) + .004 * ss(.03, .09, chev))[:, None]
v = lisser(v, 4, ss(.012, .03, chev))
def debardeur(p): # neck and armholes of the top, as painted by the shader
    x = np.abs(p[:, 0]); front = p[:, 2] > .01; c = (np.sqrt((x / .070) ** 2 + ((p[:, 1] - 1.352) / np.where(front, .105, .075)) ** 2) - 1) * .07; h = np.interp(p[:, 1], [1.13, 1.20, 1.30], [.172, .140, .112]) - x; return np.minimum(c, h)
bras = W[:, [i for i, a in enumerate(N) if a.startswith(('upperarm', 'lowerarm', 'wrist', 'finger'))]].sum(1)
tissu = np.where((v[:, 1] < 1.40) & (bras < .9), debardeur(v), -.05); tissu = np.where(v[:, 1] < 1.0, .02, tissu); tissu = np.minimum(tissu, v[:, 1] - .235); tissu = np.where(np.abs(v[:, 0]) > .30, -.05, tissu)
v += normales(v, f) * (.0026 * ss(-.003, .006, tissu))[:, None]

# ---- skin weights: a little softer, four bones at most
W2 = lisser(W, 3, 1 - W[:, [i for i, a in enumerate(N) if a.startswith(('finger',))]].sum(1))
cou_de_pied = ss(.025, .045, v[:, 1]) * ss(.17, .12, v[:, 1]) * (np.abs(v[:, 0]) < .2); W2 = lisser(W2, 10, cou_de_pied)  # the heel comes towards the calf without a crease
W2[:, 0] = 0
# ---- the hips: a bone more on each side (upperleg00), that turns half as much as the thigh, for the buttock (solveur.ts, `fesse`).
# Seen from the joint, what lies under it goes with the thigh, what lies above its back stays with the pelvis, and the skin between
# them opens evenly like a fan: with the leg folded, the buttock stays round.
N = N + ['upperleg00.L', 'upperleg00.R']; PAR = PAR + [0, 0]; J = np.r_[J, J[[ix['upperleg01.L'], ix['upperleg01.R']]]]; ix = {a: i for i, a in enumerate(N)}; W2 = np.c_[W2, np.zeros((n, 2))]
JAMBE = [[ix[a + s] for a in ('upperleg01', 'upperleg02')] for s in ('.L', '.R')]; DOS = [ix[a] for a in ('spine05', 'spine04', 'spine03', 'spine02')]
m = (W2[:, JAMBE[0] + JAMBE[1] + DOS].sum(1) > .9) * ss(.60, .68, v[:, 1]); jambe = np.stack([W2[:, j].sum(1) for j in JAMBE], 1); fesse, cuisse = np.zeros((n, 2)), np.zeros((n, 2))
for k, (s, g_) in enumerate((('.L', 1), ('.R', -1))):
    d = v - J[ix['upperleg01' + s]]; phi = np.abs(np.degrees(np.arctan2(-d[:, 2], -d[:, 1]))); w = 1 - np.where(d[:, 2] < 0, ss(12, 125, phi), ss(25, 165, phi)); w = .5 + (w - .5) * ss(0, .06, np.hypot(d[:, 1], d[:, 2]))
    milieu = ss(-.015, .065, g_ * v[:, 0]); part = lambda w: np.stack([1 - (2 * w - 1) ** 2, np.maximum(0, 2 * w - 1) ** 2])  # shares of the buttock and of the thigh
    entre = .5 * ss(70, 30, phi)[None]; fesse[:, k], cuisse[:, k] = part(w * milieu) * (1 - entre) + part(w) * milieu * entre  # flat between the legs, two buttocks behind
    aine = ss(.02, .06, d[:, 2]); devant = part(np.clip(jambe[:, k], 0, 1) * ss(.975, .86, v[:, 1])); fesse[:, k] += (devant[0] - fesse[:, k]) * aine; cuisse[:, k] += (devant[1] - cuisse[:, k]) * aine  # the crease of the groin is shorter
for x, anc in ((fesse, 0), (cuisse, jambe)): x += (anc - x) * (1 - m)[:, None]; x[:] = lisser(x, 14, m)
bas = W2[:, DOS] + 1e-4 * np.array([1, 0, 0, 0]); bas *= (np.clip(1 - fesse.sum(1) - cuisse.sum(1), 0, 1) / bas.sum(1))[:, None]; W2[np.ix_(m > 0, DOS)] = bas[m > 0]
for k, s in enumerate(('.L', '.R')): j = W2[:, JAMBE[k]] + 1e-4 * np.array([1, 0]); j *= (cuisse[:, k] / j.sum(1))[:, None]; W2[np.ix_(m > 0, JAMBE[k])] = j[m > 0]; W2[:, ix['upperleg00' + s]] = fesse[:, k]
W2 /= W2.sum(1, keepdims=True)
tag = np.zeros((n, 4), np.uint8); tag[:, 0] = np.round(np.clip(bras, 0, 1) * 200); tag[:, 1] = np.round(np.clip(lid / 1.6, 0, 1) * 255); tag[:, 2] = np.round(np.clip(cil, 0, 1) * 255); tag[:, 3] = np.round(np.clip(chev / .064 + .5, 0, 1) * 255)

peau_ = points(29, 27, 28, 37)
# ---- eyes and hair
def boule(c, r, nu, nv, axe=2, a=np.pi, bosse=None): # a sphere, or its front cap, with the pole on an axis
    t = np.linspace(0, a, nv + 1); u = np.linspace(0, 2 * np.pi, nu, endpoint=False); V, F = [[0, 0, 1]], []
    for th in t[1:]: V += [[np.sin(th) * np.cos(x), np.sin(th) * np.sin(x), np.cos(th)] for x in u]
    for j in range(nu): F.append([0, 1 + j, 1 + (j + 1) % nu, 1 + (j + 1) % nu])
    for i in range(nv - 1):
        for j in range(nu): a_, b_ = 1 + i * nu + j, 1 + i * nu + (j + 1) % nu; F.append([a_, a_ + nu, b_ + nu, b_])
    V = np.array(V); k = 1 if bosse is None else bosse(V)[:, None]; V = V * k
    if axe == 1: V = V[:, [1, 2, 0]]
    return V * r + c, np.array(F)
parts = []
sc = TETE * RO
for s in (1, -1): V, F = boule(E1 * [s, 1, 1], sc, 20, 9, 2, 1.75); parts.append((V, F, 255))
tete_ = (tete > .3) & (points(29) == 0); V, F, NC, rang, libre, colonne, doublure = cheveux((v[tete_], normales(v, f)[tete_])); parts.append((V, np.c_[F, F[:, 2]], 230))
m0 = sum(len(p[0]) for p in parts)
for V, F, code in parts:
    k = len(v); v = np.r_[v, V]; f = np.r_[f, F + k]; w = np.zeros((len(V), len(N))); w[:, ix['head']] = 1; W2 = np.r_[W2, w]; t = np.zeros((len(V), 4), np.uint8); t[:, 0] = code
    if code == 230: t[:, 1] = np.round(libre * 255); t[:, 2] = np.round(rang * 255); t[:, 3] = colonne; t[:, 0] += (10 * doublure).astype(np.uint8)
    tag = np.r_[tag, t]
JT = J[ix['head']]; v = v + (v - JT) * (ECHELLE - 1) * W2[:, [ix['head']]]; E1 = JT + (E1 - JT) * ECHELLE; sc = sc * ECHELLE
nor = normales(v, f); nor[-len(NC):] = NC
visage = np.r_[(W[:, ix['head']] > .5) * (chev < 0) * (1 - np.clip(peau_, 0, 1)), np.zeros(m0)]; doux = nor[:n].copy() # softer light on the face than its shape would give
orbite = np.exp(-((np.abs(v[:n, 0]) - E1[0] + .004) ** 2 / .024 ** 2 + (v[:n, 1] - E1[1] - .006) ** 2 / .018 ** 2)) * (v[:n, 2] > E1[2] - .03)  # the more so in the hollow of the eyes
doux = lisser(doux, 14, visage[:n]); nor[:n] += (doux - nor[:n]) * (.55 + .30 * orbite)[:, None]; nor /= np.linalg.norm(nor, axis=1, keepdims=True)

# ---- files
top = np.argsort(-W2, 1)[:, :4]; w4 = np.take_along_axis(W2, top, 1); w4[w4 < .012] = 0; w4 /= w4.sum(1, keepdims=True); b4 = np.floor(w4 * 255 + .5).astype(int); b4[:, 0] += 255 - b4.sum(1)
tri = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
tri = tri[np.argsort(tri.min(1), kind='stable')]
lo, hi = v.min(0), v.max(0); q = np.round((v - lo) / (hi - lo) * 65535).astype('<u2'); m = len(v)
sortie = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(ICI))
open(sortie + '/corps.bin', 'wb').write(q.tobytes() + tri.astype('<u2').tobytes() + np.round(np.clip(nor, -1, 1) * 127).astype(np.int8).tobytes() + top.astype(np.uint8).tobytes() + b4.astype(np.uint8).tobytes() + tag.tobytes())
def part(a):
    s = {'.L': 'G', '.R': 'D'}.get(a[-2:], ''); b = a[:-2] if s else a
    for k, r in (('wrist', 'main'), ('finger', 'main'), ('lowerarm', 'avantbras'), ('upperarm', 'bras'), ('foot', 'pied'), ('toes', 'pied'), ('lowerleg', 'tibia'), ('upperleg', 'cuisse'), ('head', 'tete'), ('neck', 'tete')):
        if b.startswith(k): return r + s
    return 'tronc'
want = dict(main=60, avantbras=24, bras=14, pied=60, tibia=34, cuisse=40, tete=50, tronc=120); G = {}
for i in range(m):
    if tag[i, 0] < 230: G.setdefault(part(N[top[i, 0]]), []).append(i)
def semer(l, k): # an even sample of the skin: k points, each one as far as can be from those before
    l = np.array(l); d = np.full(len(l), 1e9); c = 0; o = []
    for _ in range(min(len(l), k)): o.append(int(l[c])); d = np.minimum(d, ((v[l] - v[l[c]]) ** 2).sum(1)); c = int(d.argmax())
    return o
contacts = {k: semer(l, want[k.rstrip('GD')]) for k, l in G.items()}
# what a hand can rest on (peau.ts): closer together, and for the head what is seen of it, hair or skin
dense = dict(main=110, avantbras=50, bras=60, pied=100, tibia=90, cuisse=170, tete=230, tronc=360); loin = {}
for i in range(m):
    if part(N[top[i, 0]]) == 'tete' and v[i, 1] > JT[1] - .03: a = v[i] - JT - [0, .07, 0]; r_ = np.linalg.norm(a); k = (int(np.arccos(a[1] / r_) / np.pi * 14), int((np.arctan2(a[2], a[0]) / np.pi + 1) * 14)); loin[k] = max(loin.get(k, (0, 0)), (r_, i))
peau = {k: semer(sorted(i for _, i in loin.values()) if k == 'tete' else l, dense[k.rstrip('GD')]) for k, l in G.items()}
r = lambda a: [round(float(x), 6) for x in a]
json.dump({'sommets': m, 'triangles': len(tri), 'bas': r(lo), 'haut': r(hi), 'noms': N, 'parent': PAR, 'tete': [[round(float(x), 5) for x in p] for p in J], 'oeil': r(E1), 'rayon': r(sc), 'echelle': ECHELLE, 'contacts': contacts, 'peau': peau}, open(sortie + '/squelette.json', 'w'), separators=(',', ':'))
print(m, 'points', len(tri), 'triangles', 'eye', E1.round(4), 'top', hi.round(3), 'low', lo.round(3), 'hairline front/ear ok')
