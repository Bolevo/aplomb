// Choirzy, a small Shih Tzu who keeps company from his round cushion. Drawn in outils/chien/dessin.py as flat shapes
// laid one on the other, given their relief by outils/chien/modeler.py, and painted here in the same order.
// He is part of the room and stays quiet: he looks at her now and then, looks elsewhere, lays his head on his paws,
// falls asleep, and always sleeps during the quiet breathing.
import * as THREE from 'three';
import adresse from './choirzy.bin?url';
import { clamp, mix, smooth } from './maths';
import { heure } from './matiere';

export interface Choirzy { groupe: THREE.Object3D; /** `oeil`: where the camera stands. */ vivre(t: number, dort: number, oeil: { x: number; y: number; z: number }): void;
  /** 0: near and bright, 1: steps back into the shade, when a limb of the exercise passes in front of him. */
  estomper(k: number): void;
  liberer(): void }
/** Room he takes with his cushion: half width, height (m). */
export const PANIER = { r: 0.27, h: 0.37 };
/** How high he was drawn from (rad): E0 in outils/chien/modeler.py. */
const DESSIN = 0.326;

const hasard = (i: number) => Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
/** A short gesture that comes back now and then: 0…1 and back, `long` seconds in every `tous`. */
function geste(t: number, tous: number, long: number, n: number): number {
  const i = Math.floor(t / tous), x = (t - i * tous - hasard(i + n) * (tous - long)) / long;
  return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0;
}

// ---- his life: a pure function of time, so that a pause or a jump in the session never shows
/** Which slot of about `long` seconds the time is in, and since when: the slots are uneven, nothing beats like a clock. */
function tranche(t: number, long: number, n: number): { i: number; depuis: number } {
  const debut = (i: number) => (i + 0.5 * (hasard(i + n) - 0.5)) * long;
  let i = Math.floor(t / long); if (t < debut(i)) i--; else if (t >= debut(i + 1)) i++;
  return { i, depuis: t - debut(i) };
}
const boucle = <T>(l: readonly T[], i: number): T => l[((i % l.length) + l.length) % l.length];
/** Head up, head down on his paws, asleep. He changes about once a minute. */
const POSTURES = ['haut', 'pose', 'haut', 'dort', 'haut', 'haut', 'pose', 'dort'] as const;
/** Where he looks when his head is up: at her (`elle` = 1) one time in four, or away: to the side or to the floor, never straight ahead. Turn away from her, nod, tilt of the head. */
const REGARDS = [
  { elle: 1, lacet: 0, tangage: -0.02, roulis: 0.03 }, { elle: 0, lacet: 0.50, tangage: 0.02, roulis: -0.02 }, { elle: 0, lacet: 0.40, tangage: 0.22, roulis: 0.05 }, { elle: 0, lacet: 0.45, tangage: -0.06, roulis: 0.02 },
  { elle: 1, lacet: 0, tangage: 0, roulis: 0.13 }, { elle: 0, lacet: 0.46, tangage: 0.12, roulis: 0 }, { elle: 0, lacet: 0.50, tangage: 0.05, roulis: 0.04 }, { elle: 0, lacet: 0.36, tangage: 0.28, roulis: -0.05 },
] as const;
export interface Vie { lacet: number; tangage: number; roulis: number; dx: number; dy: number; dz: number; pose: number; souffle: number; queue: number; oreilles: [number, number]; paupiere: number; regard: [number, number]; /** how much he looks at her */ elle: number }
/** `dort`: 1 while she rests, eyes closed. `vers`, `axe`: where she and the viewer are from him, as angles (+ to the right of the image).
 *  His head is a relief: seen from the viewer it never turns more than half a radian, or an eye would leave his face. */
export function vie(t: number, dort: number, vers: number, axe: number): Vie {
  const p = tranche(t, 62, 3), etat = (i: number) => (i < 0 ? 'haut' : boucle(POSTURES, i)), a = etat(p.i - 1), b = etat(p.i);
  const bas = (x: string) => (x === 'haut' ? 0 : 1), k = smooth(0, 4.5, p.depuis);
  const pose = mix(mix(bas(a), bas(b), k), 1, dort); // 0 head up, 1 head down
  // the eyes close once the head is down, and open before it rises
  const ferme = Math.max(b === 'dort' ? smooth(6, 11, p.depuis) : 0, a === 'dort' ? 1 - smooth(0, 1.6, p.depuis) : 0, smooth(0.5, 1, dort)), eveil = 1 - ferme;
  // where he looks: the eyes leave first, the head follows
  const g = tranche(t, 19, 57), r0 = boucle(REGARDS, g.i - 1), r1 = boucle(REGARDS, g.i), q = smooth(0.35, 3.6, g.depuis), oeil = smooth(0, 0.5, g.depuis);
  const cote = vers < axe ? -1 : 1, elle = clamp(vers - axe, -0.45, 0.45), tour = (r: (typeof REGARDS)[number]) => (r.elle ? elle : -cote * r.lacet);
  const lacet = mix(tour(r0), tour(r1), q), suite = mix(tour(r0), tour(r1), oeil) - lacet, haut = 1 - pose;
  const s = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 4.1);
  const o = tranche(t, 6.5, 91), saut = (i: number, n: number) => hasard(i * 3 + n) - 0.5, pas = smooth(0, 0.08, o.depuis); // the eyes also move a little on their own
  const remue = geste(t, 47, 5, 11) * mix(r0.elle, r1.elle, q) * haut;
  const oreille = (n: number) => 0.10 * geste(t, 37, 0.7, n) + 0.012 * Math.sin(t * 0.5 + n);
  return {
    lacet: axe + haut * (lacet + 0.02 * Math.sin(t * 0.31)) + pose * -cote * 0.3,
    tangage: haut * (mix(r0.tangage, r1.tangage, q) + 0.01 * Math.sin(t * 0.53)) - 0.010 * s + pose * 0.14,
    roulis: haut * cote * mix(r0.roulis, r1.roulis, q) + pose * 0.13,
    dx: 0.008 * pose, dy: 0.0035 * s * haut + 0.0025 * s * pose - 0.096 * pose, dz: 0.03 * pose,
    pose, souffle: s * mix(1, 1.35, ferme), queue: (0.22 * remue + 0.02) * eveil,
    oreilles: [oreille(5) + 0.03 * pose, oreille(8) + 0.03 * pose],
    paupiere: Math.max(ferme, 0.34 * pose, geste(t, 5.3, mix(0.26, 0.5, pose), 21)),
    regard: [clamp(suite * 0.8 * haut + (mix(saut(o.i - 1, 0), saut(o.i, 0), pas) * 0.14 + pose * mix(-cote * 0.15, elle * 0.4, mix(r0.elle, r1.elle, oeil))), -0.24, 0.24), mix(saut(o.i - 1, 1), saut(o.i, 1), pas) * 0.06 + 0.05 * pose],
    elle: mix(r0.elle, r1.elle, q) * haut * eveil,
  };
}

export async function creerChoirzy(): Promise<Choirzy> {
  const res = await fetch(adresse);
  if (!res.ok) throw new Error(String(res.status));
  const b = await res.arrayBuffer(), [nv, nt] = new Uint32Array(b, 0, 2), k = new Float32Array(b, 8, 15);
  const OEIL = [k[9], k[10]], R_OEIL = [k[11], k[12]], HAUT = k[13], RAYON = k[14]; // an eye from the neck, its two radii, top and radius of the cushion
  let at = 68; const part = <T>(C: new (b: ArrayBuffer, o: number, n: number) => T, n: number, bytes: number) => { const a = new C(b, at, n); at += n * bytes; return a; };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('lieu', new THREE.BufferAttribute(part(Uint16Array, nv * 4, 2), 4, true));
  geo.setAttribute('teinte', new THREE.BufferAttribute(part(Uint8Array, nv * 4, 1), 4, true));
  geo.setAttribute('genre', new THREE.BufferAttribute(part(Uint8Array, nv * 2, 1), 2));
  geo.setIndex(new THREE.BufferAttribute(part(Uint16Array, nt * 3, 2), 1));
  const cou = new THREE.Vector3(k[6], k[7], k[8]);
  const u = {
    uTeinte: heure.teinte, uBas: { value: new THREE.Vector3(k[0], k[1], k[2]) }, uTaille: { value: new THREE.Vector3(k[3] - k[0], k[4] - k[1], k[5] - k[2]) },
    uTete: { value: new THREE.Matrix4() }, uOreille: { value: new THREE.Vector2() }, uQueue: { value: new THREE.Vector2() }, uSouffle: { value: 0 }, uPose: { value: 0 }, uPaupiere: { value: 0 }, uRegard: { value: new THREE.Vector2() },
    uFond: { value: 0 }, uPenche: { value: new THREE.Vector2(1, 0) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, // painted after the room, one shape over the other
    vertexShader: /* glsl */ `
attribute vec4 lieu,teinte;attribute vec2 genre;uniform vec3 uBas,uTaille;uniform mat4 uTete;uniform vec2 uOreille,uQueue;uniform float uSouffle,uPose;uniform vec2 uPenche;
const float PIVOT=.13;const vec2 QUEUE=vec2(-.160,.0),OREILLE=vec2(.054,.108),OEIL=vec2(${OEIL.map((x) => x.toFixed(5)).join()}),COU=vec2(${cou.x.toFixed(5)},${cou.y.toFixed(5)});
varying vec3 vP;varying vec4 vC;varying vec2 vE;varying float vM,vY,vG;
void main(){
  vec3 p=uBas+lieu.xyz*uTaille;float g=lieu.w,k=genre.x;vP=p;vM=genre.y;vG=k;
  float cote=p.x>COU.x?1.:-1.;vE=(p.xy-COU-vec2(cote*OEIL.x,OEIL.y))/vec2(${R_OEIL.map((x) => x.toFixed(5)).join()});
  if(k>1.5&&k<3.5){
    if(k>2.5){float a=(cote>0.?uOreille.x:-uOreille.y)*g*g,c=cos(a),s=sin(a);vec2 r=COU+vec2(cote*OREILLE.x,OREILLE.y),q=p.xy-r;p.xy=r+vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
    p=(uTete*vec4(p,1.)).xyz;
  }else if(k>4.5){p+=vec3(.0,.0045,.003)*uSouffle*g;p.y-=uPose*.010*g*g;} // the nape goes with the back
  else if(k>3.5){ // the tail turns around its root, its tip a moment later
    float a=uQueue.x*g*g*sin(uQueue.y-1.4*g),c=cos(a),s=sin(a);vec2 q=p.xz-QUEUE;p.xz=QUEUE+vec2(q.x*c+q.y*s,q.y*c-q.x*s);p.y+=.06*max(0.,a)*g;
  }else if(k>.5){p+=vec3(.0,.0045,.003)*uSouffle*g;p.y-=uPose*(.010*g*g+.055*smoothstep(COU.y-.07,COU.y+.02,p.y)*smoothstep(.015,.06,p.x));} // breath: the back and the chest rise; his head down, he sinks a little
  if(k>.5){vec2 q=p.yz-vec2(${HAUT.toFixed(3)},PIVOT);p.yz=vec2(${HAUT.toFixed(3)},PIVOT)+vec2(q.x*uPenche.x+q.y*uPenche.y,q.y*uPenche.x-q.x*uPenche.y);} // seen from high up, he leans back to face the viewer: a relief has no top
  else if(genre.y<.5)k=1.-.6*smoothstep(.1,.5,uPenche.y);
  vC=vec4(pow(teinte.rgb,vec3(2.2)),teinte.a*(genre.x<.5&&genre.y<.5?k:genre.x>4.5?smoothstep(.45,.9,uPose):1.)); // the nape shows once the head is down
  vec4 w=modelMatrix*vec4(p,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;
}`,
    fragmentShader: /* glsl */ `
varying vec3 vP;varying vec4 vC;varying vec2 vE;varying float vM,vY,vG;uniform float uPaupiere,uFond,uPose;uniform vec3 uTeinte;uniform vec2 uRegard;
float aa(float d){float w=max(fwidth(d),1e-5);return smoothstep(-w*.75,w*.75,d);}
vec3 rvb(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
void main(){
  vec3 c=vC.rgb;float a=vC.a;
  if(vM>.5&&vM<1.5){ // eyes: amber, a dark rim, one spark; the lid comes down over them
    vec2 q=vE-uRegard;float r=length(q);
    c=mix(c,mix(rvb(190.,112.,56.),rvb(132.,68.,38.),smoothstep(-.35,.35,q.y)),aa(.80-r));
    c=mix(c,rvb(30.,22.,26.),aa(.55-length(q-vec2(0.,.04))));
    c=mix(c,vec3(1.),aa(.19-length(q-vec2(.20,.28))));c=mix(c,vec3(1.),.45*aa(.08-length(q-vec2(-.24,-.26))));
    float bord=mix(1.05,-.42,uPaupiere)-.30*vE.x*vE.x*(1.-2.*uPaupiere),h=vE.y-bord;
    c=mix(c,rvb(125.,78.,54.),aa(h));c=mix(c,rvb(43.,28.,28.),aa(.13-abs(h))*step(.02,uPaupiere));c=mix(c,rvb(125.,78.,54.),aa(-.13-h)*smoothstep(.75,.95,uPaupiere));
  }else if(vM>2.5){ // side of the cushion: navy cloth in panels, a stitched seam between them, a small handle
    float t=atan(vP.x,vP.z),h=vP.y/${HAUT.toFixed(3)},l=smoothstep(-.5,.9,vP.x*3.2+vP.z*1.6)*.5+.5*smoothstep(.0,.75,h);
    c=mix(rvb(28.,50.,86.),rvb(48.,78.,122.),l);c=mix(c,rvb(70.,102.,148.),.55*smoothstep(.80,.93,h));
    float n=t/.5236+.35,d=abs(fract(n)-.5)*.5236*.262,x=(fract(n)-.5)*.5236*.262;
    c=mix(c,rvb(24.,44.,80.),.75*aa(.0013-d));
    c=mix(c,rvb(150.,176.,210.),.75*aa(.0007-abs(abs(x-.006)-.0))*step(.35,fract(h*6.))*step(.08,h)*step(h,.90));
    vec2 q=vec2((t-.62)*.27,(h-.52)*${HAUT.toFixed(3)});float b=max(abs(q.x)-.030,abs(q.y)-.0095);
    c=mix(c,rvb(62.,94.,138.),aa(-b));c=mix(c,rvb(150.,176.,210.),.7*aa(.0006-abs(b+.0022))*step(.4,fract((q.x+q.y)*180.)));
    c*=mix(.62,1.,smoothstep(.0,.30,h));
  }else if(vM>1.5){ // top: cream linen, wide blue checks
    vec2 p=mat2(.906,.423,-.423,.906)*vP.xz,q=abs(fract(p/.0800+.5)-.5)*.0800,f=vec2(aa(.0102-q.x),aa(.0102-q.y));float r=length(vP.xz);
    c=rvb(247.,232.,206.);c=mix(c,rvb(132.,158.,184.),max(f.x,f.y));c=mix(c,rvb(78.,110.,152.),f.x*f.y);
    c*=mix(vec3(.80,.78,.84),vec3(1.),smoothstep(.0,.030,${RAYON.toFixed(3)}-r)*(.55+.45*smoothstep(-.24,.05,vP.x+vP.z*.6)));
    c=mix(c,rvb(74.,112.,164.),aa(r-${(RAYON - 0.004).toFixed(3)}));
  }
  // his head lies on his paws: its soft shade under the chin
  if(uPose>0.&&vG>.5&&vG<1.5){vec2 q=(vP.xy-vec2(${(cou.x + 0.012).toFixed(4)},${(cou.y - 0.065).toFixed(4)}))/vec2(.125,.082);c*=mix(vec3(1.),vec3(.70,.62,.66),uPose*(1.-smoothstep(.55,1.25,length(q))));}
  c=mix(c,c*mix(vec3(.36,.31,.32),vec3(.17,.25,.25),smoothstep(.03,.14,vY)),uFond); // in the shade of the wall: his own colours, darker, so that a face in front of him stands out
  gl_FragColor=vec4(c*uTeinte,a);
  #include <colorspace_fragment>
}`,
  });
  const chien = new THREE.Mesh(geo, mat), groupe = new THREE.Group(); chien.frustumCulled = false; groupe.add(chien);
  const e = new THREE.Euler(), m = new THREE.Matrix4(), retour = new THREE.Matrix4().makeTranslation(-cou.x, -cou.y, -cou.z);
  return {
    groupe,
    vivre(t, dort, oeil) {
      const { x: cx, y: cy, z: cz } = groupe.position, plonge = Math.atan2(oeil.y - cy - HAUT, Math.hypot(oeil.x - cx, oeil.z - cz)), penche = Math.max(0, plonge - DESSIN - 0.08), x = vie(t, dort, Math.atan2(-cx, -cz), Math.atan2(oeil.x - cx, oeil.z - cz));
      e.set(x.tangage, x.lacet, x.roulis);
      u.uTete.value.makeTranslation(cou.x + x.dx, cou.y + x.dy, cou.z + x.dz).multiply(m.makeRotationFromEuler(e)).multiply(retour);
      u.uPenche.value.set(Math.cos(penche), Math.sin(penche)); u.uSouffle.value = x.souffle; u.uPose.value = x.pose; u.uQueue.value.set(x.queue, t * 4.2);
      u.uOreille.value.set(x.oreilles[0], x.oreilles[1]); u.uPaupiere.value = x.paupiere; u.uRegard.value.set(x.regard[0], x.regard[1]);
    },
    estomper(x) { u.uFond.value = 0.75 * x; },
    liberer() { geo.dispose(); mat.dispose(); },
  };
}
