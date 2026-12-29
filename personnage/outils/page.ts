import * as THREE from 'three';
import { creerChoirzy } from '../choirzy';
import { creerScene, type Pose } from '../index';
import { lireCorps } from '../corps';
import { habit } from '../corps3d';
import { elan, paupiere, recul, uni } from '../matiere';
import { compiler, poseA } from '../mouvement';
import { MOUVEMENTS } from '../mouvements';
import { poserOmbres } from '../ombres';
import { resoudrePassage, tenir } from '../chair';
import { chemin, surChemin } from '../passage';
import { type Etat, NOMS } from '../solveur';
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const canvas = $<HTMLCanvasElement>('#c'), q = new URLSearchParams(location.search);
const scene = await creerScene(canvas);
if (q.has('test')) {
  $('#b').remove();
  (window as any).nomsPhases = (ex: string) => compiler(MOUVEMENTS[ex], 'D').phases.map((f) => f.id);
  // contact sheet: several moments of several exercises in one image
  (window as any).planche = async (list: { ex: string; cote?: 'G' | 'D'; phase: number; avance: number; tour?: number; oeil?: number; de?: any; k?: number }[], l: number, h: number, cols: number, marges = { haut: 6, droite: 6, bas: 6, gauche: 6 }) => {
    const out = document.createElement('canvas'), g = out.getContext('2d')!;
    out.width = l * cols; out.height = h * Math.ceil(list.length / cols);
    scene.cadrer(l, h, marges);
    list.forEach((p, i) => {
      const base = { souffle: 0.5, t: 0 };
      scene.montrer({ ...base, ...p } as Pose, p.de && { ...base, ...p.de }, p.k ?? 1);
      if (p.tour || p.oeil) { scene.tourner(-(p.tour ?? 0) / 0.35, (p.oeil ?? 0) / 0.2); scene.montrer({ ...base, ...p } as Pose, p.de && { ...base, ...p.de }, p.k ?? 1); }
      if ((p as any).yeux !== undefined) (window as any).yeux.value = (p as any).yeux;
      scene.rendre();
      const x = (i % cols) * l, y = Math.floor(i / cols) * h;
      g.drawImage(canvas, x, y, l, h);
      g.fillStyle = '#fff1da'; g.font = '12px sans-serif'; g.fillText((p as any).nom ?? `${p.ex} ${p.cote ?? ''} ${p.phase}:${p.avance.toFixed(2)}`, x + 6, y + 14);
      if (p.tour || p.oeil) scene.montrer({ ...base, ex: p.ex === 'squat' ? 'accueil' : 'squat', phase: 0, avance: 1 });
    });
    return out.toDataURL('image/jpeg', 0.85);
  };
  // the dog alone, seen from several sides: [turn, height of the eye, second, asleep, width of the view]
  (window as any).chien = async (l: { tour: number; oeil: number; t: number; dort?: number; large?: number; y?: number; x?: number }[], w: number, h: number, cols: number) => {
    const c = document.createElement('canvas'), out = document.createElement('canvas'), g = out.getContext('2d')!, gl = new THREE.WebGLRenderer({ canvas: c, antialias: true }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, w / h, 0.1, 30), chien = await creerChoirzy();
    out.width = w * cols; out.height = h * Math.ceil(l.length / cols); gl.setSize(w, h, false); sc.background = new THREE.Color('#ecc096'); sc.add(chien.groupe);
    l.forEach((v, i) => {
      const d = (v.large ?? 0.75) / 2 / Math.tan((8 * Math.PI) / 180), o = (v.oeil * Math.PI) / 180; chien.groupe.rotation.y = (v.tour * Math.PI) / 180; cam.rotation.set(-o, 0, 0); cam.position.set(v.x ?? 0, (v.y ?? 0.17) + d * Math.sin(o), d * Math.cos(o));
      chien.vivre(v.t, v.dort ?? 0, cam.position); gl.render(sc, cam); g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h);
    });
    return out.toDataURL('image/jpeg', 0.9);
  };
  // the head alone, close, or the bone `os`: [exercise, phase, turn, height of the eye, eyelids, width of the view in metres], or a moment of the way from one exercise to the next, as the app sees it
  (window as any).tete = async (l: { ex: string; phase: number; tour: number; oeil: number; yeux: number; large: number; os?: string; vers?: string; k?: number; avance?: number; nom?: string }[], w: number, h: number, cols: number) => {
    const { default: url } = await import('../corps.bin?url'), corps = lireCorps(await (await fetch(url)).arrayBuffer());
    const c = document.createElement('canvas'), out = document.createElement('canvas'), g = out.getContext('2d')!, gl = new THREE.WebGLRenderer({ canvas: c, antialias: true }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, w / h, 0.1, 30);
    out.width = w * cols; out.height = h * Math.ceil(l.length / cols); gl.setSize(w, h, false); sc.background = new THREE.Color('#2f8580');
    const { corps: body, placer } = habit(corps), sol = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), uni('#35597c')), tour = new THREE.Group(); tour.add(body, sol); sc.add(tour);
    l.forEach((v, i) => {
      const f = compiler(MOUVEMENTS[v.ex], 'D'), pos = (e: string) => MOUVEMENTS[e].position; let E: Etat, vu = v;
      if (v.vers) {
        const g = compiler(MOUVEMENTS[v.vers], 'D'), n = f.phases.length - 1, q = surChemin(chemin({ p: poseA(f, n, 1), tour: f.tour, oeil: f.oeil, position: pos(v.ex) }, { p: poseA(g, 0, 0), tour: g.tour, oeil: g.oeil, position: pos(v.vers) }), v.k!);
        E = resoudrePassage(q.p, q.sol); vu = { ...v, tour: v.tour + q.tour, oeil: v.oeil + f.oeil + (g.oeil - f.oeil) * v.k! };
      } else { E = tenir(poseA(f, v.phase, v.avance ?? 1)); if (v.avance !== undefined) vu = { ...v, tour: v.tour + f.tour, oeil: v.oeil + f.oeil }; }
      poserOmbres(E); placer(E);
      const d = v.large / 2 / Math.tan((8 * Math.PI) / 180) / Math.min(1, w / h), o = (vu.oeil * Math.PI) / 180, a = (-vu.tour * Math.PI) / 180, t = E.p[NOMS.indexOf(v.os ?? 'head')], x = t[0] * Math.cos(a) + t[2] * Math.sin(a), z = -t[0] * Math.sin(a) + t[2] * Math.cos(a), y = t[1] + (v.os ? 0 : v.ex === 'accueil' ? 0.09 : 0.04);
      tour.rotation.y = a; cam.rotation.set(-o, 0, 0); cam.position.set(x, y + d * Math.sin(o), z + d * Math.cos(o)); recul.value = 99; paupiere.value = v.yeux;
      gl.render(sc, cam); g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h);
      if (v.nom) { g.fillStyle = '#fff1da'; g.font = '12px sans-serif'; g.fillText(v.nom, (i % cols) * w + 5, Math.floor(i / cols) * h + 13); }
    });
    return out.toDataURL('image/jpeg', 0.92);
  };
  (window as any).scene = scene; (window as any).yeux = paupiere; (window as any).elan = elan;
  document.title = 'pret';
} else {
  const sel = $<HTMLSelectElement>('#ex'); sel.innerHTML = scene.exercices().map((e) => `<option>${e}`).join('');
  sel.value = q.get('ex') ?? 'chat-vache';
  let play = true, t = 0, last = performance.now(), ph = 0;
  $('#p').onclick = () => { play = !play; };
  const fit = () => scene.cadrer(innerWidth, innerHeight, { haut: 40, droite: 20, bas: 60, gauche: 20 });
  addEventListener('resize', fit); fit();
  canvas.onpointermove = (e) => { if (e.buttons) scene.tourner(e.movementX, e.movementY); };
  sel.onchange = () => { ph = 0; t = 0; };
  let n = 0, acc = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (play) t += dt / 3;
    if (t > 1) { t -= 1; ph++; }
    scene.montrer({ ex: sel.value, cote: $<HTMLSelectElement>('#cote').value as 'G' | 'D', phase: ph, avance: t, souffle: 0.5 + 0.5 * Math.sin(now / 700), t: now / 1000 });
    const a = performance.now(); scene.rendre(); acc += performance.now() - a; n++;
    if (n === 60) { $('#i').textContent = `${(acc / n).toFixed(1)} ms`; n = acc = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
