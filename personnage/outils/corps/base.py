# The body everything starts from: the stylised woman of the « Human Base Meshes » of Blender Studio (CC0), and the
# weights Blender gives her on the bones of the app. Writes base.npz, next to this file, which modeler.py reads.
# Only needed to start again from another body:
#   blender -b --factory-startup <human base meshes bundle>.blend -P personnage/outils/corps/base.py
import bpy, os, sys, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from articulations import N, PAR, ends, source
CORPS, AILLEURS = 'GEO-body_female_stylized', .636  # her name in the bundle, and how far from the middle she stands

# ---- the mesh: x to her left, y up, z forward (Blender: z up, y backward)
o = bpy.data.objects[CORPS]; m = o.data; v = np.array([o.matrix_world @ p.co for p in m.vertices]); v[:, 0] -= AILLEURS; v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
f = np.array([(*p.vertices, p.vertices[-1])[:4] for p in m.polygons]); s = np.zeros(len(f), int); m.attributes['.sculpt_face_set'].data.foreach_get('value', s)

# ---- the weights, on a body ten times larger: Blender fails on small ones
versB = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1) * 10
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('m'); me.from_pydata(versB(v).tolist(), [], f.tolist()); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
ar = bpy.data.armatures.new('a'); a = bpy.data.objects.new('a', ar); bpy.context.collection.objects.link(a); bpy.context.view_layer.objects.active = a
bpy.ops.object.mode_set(mode='EDIT'); P = source(); H, F = versB(P), versB(ends(P))
for i, n in enumerate(N): b = ar.edit_bones.new(n); b.head = H[i]; b.tail = F[i]; b.use_deform = n != 'root'
for i, n in enumerate(N):
    if PAR[i] >= 0: ar.edit_bones[n].parent = ar.edit_bones[N[PAR[i]]]
bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W = np.zeros((len(v), len(N))); os_ = {g.index: N.index(g.name) for g in o.vertex_groups if g.name in N}
for x in me.vertices:
    for g in x.groups: W[x.index, os_[g.group]] = g.weight
seuls = int((W.sum(1) < 1e-6).sum()); print(len(v), 'points', len(f), 'faces,', seuls, 'without any bone')
if seuls: sys.exit('some points follow no bone: base.npz is not written')

# ---- few bones move each point: only those are kept
p, q = np.nonzero(W > 0)
np.savez_compressed(ICI + '/base.npz', v=v.astype('<f4'), f=f.astype('<u2'), s=s.astype('<u2'), n=np.bincount(p, minlength=len(v)).astype('u1'), os=q.astype('u1'), poids=W[p, q].astype('<f4'))
