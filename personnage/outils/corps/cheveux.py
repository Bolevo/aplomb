# Brown, wavy hair down to the jaw, parted on the side. A few guide strands, drawn by hand from the parting to the tip,
# carry one supple sheet; its locks wave together, and a few loose curls are laid on top. The strands themselves are
# painted by matiere.ts: every point knows its lock and how far down it is, so the lines follow the waves.
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
A = lambda *x: np.array(x, float)
unit = lambda a: a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
COLONNES, LIGNES = 8, 45  # points across a lock (the same in matiere.ts), and from the root to the tip
MECHES = 16                # locks around the head
ONDE = .078                # length of a wave (m)
# The guides, from her right temple, around the back, to her left temple. x: her left, y: up, z: forward (m).
GUIDES = A(
    [(.023, 1.640, .116), (-.029, 1.636, .128), (-.071, 1.592, .098), (-.092, 1.545, .068), (-.097, 1.488, .056), (-.084, 1.428, .056)],
    [(.024, 1.668, .102), (-.038, 1.676, .104), (-.086, 1.622, .068), (-.104, 1.552, .040), (-.108, 1.486, .030), (-.097, 1.420, .032)],
    [(.025, 1.692, .066), (-.043, 1.705, .056), (-.094, 1.636, .028), (-.109, 1.554, .008), (-.113, 1.482, .000), (-.100, 1.414, .004)],
    [(.025, 1.704, .018), (-.043, 1.714, .002), (-.090, 1.648, -.034), (-.103, 1.558, -.050), (-.102, 1.482, -.050), (-.086, 1.410, -.036)],
    [(.025, 1.706, -.014), (-.025, 1.710, -.046), (-.060, 1.652, -.090), (-.069, 1.560, -.106), (-.067, 1.482, -.100), (-.054, 1.408, -.076)],
    [(.026, 1.705, -.026), (.012, 1.703, -.066), (.002, 1.650, -.117), (.000, 1.560, -.130), (.000, 1.482, -.119), (.000, 1.407, -.090)],
    [(.027, 1.706, -.014), (.044, 1.707, -.046), (.063, 1.652, -.088), (.069, 1.560, -.106), (.067, 1.482, -.100), (.054, 1.408, -.076)],
    [(.027, 1.704, .018), (.060, 1.706, .002), (.092, 1.648, -.032), (.103, 1.558, -.050), (.102, 1.482, -.050), (.086, 1.410, -.036)],
    [(.027, 1.692, .066), (.061, 1.696, .054), (.096, 1.636, .028), (.109, 1.554, .008), (.113, 1.482, .000), (.100, 1.414, .004)],
    [(.027, 1.668, .102), (.060, 1.672, .096), (.088, 1.622, .066), (.104, 1.552, .040), (.108, 1.486, .030), (.097, 1.420, .032)],
    [(.026, 1.640, .116), (.054, 1.638, .114), (.079, 1.602, .088), (.094, 1.548, .064), (.097, 1.488, .054), (.084, 1.428, .054)])
# Loose curls: way, thickness, height of the wave, where in the wave it starts.
BOUCLES = [
    ([(.017, 1.650, .117), (-.033, 1.630, .131), (-.073, 1.584, .102), (-.093, 1.535, .077), (-.097, 1.490, .068)], .0085, .0065, .4),
    ([(.031, 1.648, .115), (.060, 1.628, .114), (.084, 1.582, .090), (.095, 1.535, .074), (.098, 1.495, .066)], .0075, .0065, 2.4),
    ([(-.096, 1.520, .050), (-.102, 1.480, .046), (-.096, 1.440, .050), (-.090, 1.408, .056)], .0085, .0080, 1.0),
    ([(.096, 1.520, .046), (.103, 1.480, .042), (.097, 1.440, .046), (.092, 1.412, .052)], .0085, .0080, 4.0)]

def bande(nl, nc, base):  # triangles of a grid of nl columns and nc rows
    i = np.arange(nl * nc).reshape(nl, nc) + base; a, b, c, d = i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]
    return np.concatenate([np.stack([a, d, c], -1).reshape(-1, 3), np.stack([a, c, b], -1).reshape(-1, 3)])
def cheveux(peau):
    """The mesh of the hair: points, triangles, normals, row (0…1), freedom (0…1), column (0…255), and which points are the lining."""
    sol, nor = peau; arbre = cKDTree(sol)
    def dehors(q, h):  # keeps a point at least h above the skin
        s = q.reshape(-1, 3); _, i = arbre.query(s); d = ((s - sol[i]) * nor[i]).sum(-1); return (s + nor[i] * np.maximum(0, np.broadcast_to(h, q.shape[:-1]).ravel() - d)[:, None]).reshape(q.shape)
    def souple(q, h):  # the same, without the small steps of the mesh below
        for g in (6, 4, 2.5): q = q + gaussian_filter(dehors(q, h) - q, (g * .5, g, 0), mode='nearest')
        return q
    # the sheet
    k = GUIDES[:, 3]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))]; l = l / l[-1] * MECHES
    n = MECHES * COLONNES + 1; col = np.arange(n) / COLONNES; tour = CubicSpline(l, GUIDES)
    phase = lambda c: .9 * np.sin(c * 1.7) + .5 * np.sin(c * 2.9 + 1)  # neighbours wave almost together
    u0 = np.linspace(0, 1, 121)
    def nappe(c, u):  # the smooth surface under the waves; c: (n, m) locks, u: (n, m) 0 at the parting, 1 at the tip
        C = np.clip(c, 0, MECHES); q = np.linspace(0, MECHES, 193); G = CubicSpline(np.linspace(0, 1, 6), np.moveaxis(tour(q), 1, 0))(u0)  # (121, 193, 3)
        x = C / MECHES * 192; y = np.clip(u, 0, 1) * 120; i, j = np.minimum(x.astype(int), 191), np.minimum(y.astype(int), 119); fx, fy = (x - i)[..., None], (y - j)[..., None]
        return (G[j, i] * (1 - fx) + G[j, i + 1] * fx) * (1 - fy) + (G[j + 1, i] * (1 - fx) + G[j + 1, i + 1] * fx) * fy
    LONG = .30  # about the length of a strand
    crete = (.5 + .5 * np.cos(2 * np.pi * (col - .5)))[:, None]  # 1 in the middle of a lock, 0 between two
    alea = np.sin(np.floor(col) * 12.9898) * 43758.5453; alea = (alea - np.floor(alea))[:, None]
    fin = 1 - .075 * (1 - crete) ** 1.4 - .025 * alea * crete; r = np.linspace(0, 1, LIGNES)[None] ** .92; u = r * fin
    a = 2 * np.pi * u * LONG / ONDE + phase(col)[:, None]; libre = ss(.30, .62, u); cote = .30 * ss(.22, .60, u) * np.sin(a)
    c = col[:, None] + cote * ss(0, .8, np.minimum(col, MECHES - col))[:, None]; v = nappe(c, u)
    e = 2e-3; N = unit(np.cross(nappe(c, u + e) - nappe(c, u - e), nappe(c + .05, u) - nappe(c - .05, u))); N *= np.sign((N * (v - A(0, 1.56, 0))).sum(-1, keepdims=True))
    N = np.where((u < .04)[..., None], unit(v - A(.0, 1.60, .0)), N)
    relief = .0060 * (crete ** .7 - .5) * ss(.06, .45, u) + .0065 * libre * np.cos(a) + .010 * ss(.02, .30, u) * (1 - .7 * ss(.80, 1, r))
    v = souple(v + N * relief[..., None], .008 + .004 * crete); m = v.shape[1]
    dd = np.gradient(v, axis=0), np.gradient(v, axis=1); M = unit(np.cross(dd[1], dd[0])); M *= np.sign((M * N).sum(-1, keepdims=True)); M = np.where((np.linalg.norm(dd[0], axis=-1) < 4e-4)[..., None], N, M)
    ep = .014 * ss(0, .2, 1 - r) * ss(.0, .25, u) + .0012; dos = dehors(v - N * ep[..., None], .001)  # the inside, a dark lining
    V, F, NV, L, B, C = [v.reshape(-1, 3)], [bande(n, m, 0)], [M.reshape(-1, 3)], [np.broadcast_to(r, (n, m)).ravel()], [(libre * r).ravel()], [np.repeat(np.arange(n), m)]
    pas = 2; w = dos[:, ::pas]; mw = w.shape[1]; V.append(w.reshape(-1, 3)); F.append(bande(n, mw, n * m)[:, ::-1]); NV.append(-N[:, ::pas].reshape(-1, 3)); L.append(np.broadcast_to(r, (n, m))[:, ::pas].ravel()); B.append((libre * r)[:, ::pas].ravel()); C.append(np.repeat(np.arange(n), mw))
    # the edge between the two: along the tips, and along the face
    i, j = np.arange(n * m).reshape(n, m), np.arange(n * mw).reshape(n, mw) + n * m; bas = np.stack([i[:, -1], j[:, -1]], 1); F.append(bas.ravel()[bande(n, 2, 0)])
    for k_, s in ((0, 1), (-1, -1)): b = np.stack([i[k_, ::pas], j[k_]], 1).ravel(); F.append(b[bande(mw, 2, 0)][:, ::s])
    # loose curls
    base = n * m + n * mw; nc, nt = 40, 6
    for way, ray, onde, ph in BOUCLES:
        w = CubicSpline(np.linspace(0, 1, len(way)), A(*way))(np.linspace(0, 1, nc)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; t = s / s[-1]; T = unit(np.gradient(w, axis=0)); _, k = arbre.query(w); H = unit(nor[k] - (nor[k] * T).sum(-1, keepdims=True) * T); S = np.cross(T, H)
        g = 2 * np.pi * s / (ONDE * .72) + ph; o = (onde * ss(0, .5, t))[:, None]; w = w + o * (np.sin(g)[:, None] * S + .6 * np.cos(g)[:, None] * H); T = unit(np.gradient(w, axis=0)); H = unit(H - (H * T).sum(-1, keepdims=True) * T); S = np.cross(T, H)
        z = ray * np.interp(t, [0, .2, .65, .88, 1], [.35, .95, 1, .62, .06]); w = dehors(w, .004 + z * .5); th = np.linspace(-np.pi, np.pi, 2 * nt + 1); X = (w[None] + z[None, :, None] * (1.6 * np.sin(th)[:, None, None] * S[None] + .85 * np.cos(th)[:, None, None] * H[None]))
        V.append(X.reshape(-1, 3)); F.append(bande(2 * nt + 1, nc, base)); base += X.shape[0] * nc; NV.append(unit(.65 * np.sin(th)[:, None, None] * S[None] + np.cos(th)[:, None, None] * H[None]).reshape(-1, 3)); L.append(np.tile(t * .8 + .2, 2 * nt + 1)); depuis = ss(1.56, 1.50, w[:, 1]); B.append(np.tile(np.maximum(t ** 1.5, depuis * .5) * .9, 2 * nt + 1)); C.append(np.repeat((MECHES + 1.5) * COLONNES + np.round(np.clip(th / (np.pi / 2), -1, 1) * COLONNES / 2), nc))
    V, F, NV, L, B, C = map(np.concatenate, (V, F, NV, L, B, C))
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = np.where(((c * NV[F].sum(1)).sum(1) < 0)[:, None], F[:, ::-1], F)
    print('hair', MECHES, 'locks', len(BOUCLES), 'curls', len(V), 'points', len(F), 'triangles'); return V, F, NV, L, np.clip(B, 0, 1), C, (np.arange(len(V)) >= n * m) & (np.arange(len(V)) < n * m + n * mw)
