// Shade without shadow maps. The body is also a set of round-ended cylinders: how much of the sky and
// of the sun they hide gives the soft shade between limbs, and the one that lays the body on the floor.
import * as THREE from 'three';
import { type V3, add, lerp3, rot, sub } from './maths';
import { type Etat, NOMS, REPOS } from './solveur';

const MAX = 20;
export const capsules = { uA: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: MAX }, () => new THREE.Vector3()) } };

const DISTANCE = /* glsl */ `
vec3 proche(vec3 p,vec3 a,vec3 b){vec3 d=b-a;return a+d*clamp(dot(p-a,d)/max(1e-6,dot(d,d)),0.,1.)-p;}
`;
/** Share of the sky seen from a point of the skin. */
export const OCCLUSION = /* glsl */ `
uniform vec4 uA[${MAX}];uniform vec3 uB[${MAX}];
${DISTANCE}
float occlusion(vec3 p,vec3 n){
  float o=1.;
  for(int i=0;i<${MAX};i++){float r=uA[i].w;if(r<=0.)continue;vec3 d=proche(p+n*.004,uA[i].xyz,uB[i]);float k=length(d),h=dot(n,d)/k;o*=1.-.62*clamp(max(0.,h)*r*r/(k*k),0.,1.);}
  return mix(1.,o,.85);
}
/** How much the head (the fifth cylinder) stands between a point and the sun: it ties the head to the neck. */
float ombreTete(vec3 p){
  vec3 a=uA[4].xyz,ba=uB[4]-a,oa=p-a;float r=uA[4].w*1.08,oad=dot(oa,SOLEIL),dba=dot(SOLEIL,ba),bb=dot(ba,ba),ob=dot(oa,ba);
  float y=clamp((ob-oad*dba)/max(1e-5,bb-dba*dba),0.,1.);vec3 q=a+ba*y-p;float t=max(0.,dot(q,SOLEIL)),pen=.012+t*.10;
  return 1.-smoothstep(r-pen,r+pen,length(q-SOLEIL*t));
}`;

const ix = (n: string) => NOMS.indexOf(n);
type Bout = (E: Etat) => V3;
const os = (n: string, d: V3 = [0, 0, 0]): Bout => { const i = ix(n); return (E) => add(E.p[i], rot(E.q[i], d)); };
const entre = (a: Bout, b: Bout, k: number): Bout => (E) => lerp3(a(E), b(E), k);
/** The front of the foot, before the toes: bent back, they would lay a dark spot on the sole. */
const avantPied = (s: string): V3 => add(sub(REPOS[ix('toes' + s)], REPOS[ix('foot' + s)]), [0, 0.005, 0.02]);
const CORPS: [Bout, Bout, number][] = [
  [os('upperleg01.L', [-0.01, 0.02, -0.015]), os('upperleg01.R', [0.01, 0.02, -0.015]), 0.098],
  [os('spine04', [0, 0, 0.02]), os('spine02', [0, 0.04, 0.012]), 0.092],
  [os('spine01', [-0.05, 0.02, 0.0]), os('spine01', [0.05, 0.02, 0.0]), 0.098],
  [os('neck01'), os('head', [0, 0.02, 0]), 0.045],
  [os('head', [0, 0.066, 0.028]), os('head', [0, 0.114, -0.005]), 0.086],
  ...(['.L', '.R'].flatMap((s): [Bout, Bout, number][] => [
    [os('upperarm01' + s), os('lowerarm01' + s), 0.041], [os('lowerarm01' + s), os('wrist' + s), 0.033], [os('wrist' + s), os('finger3-2' + s), 0.021],
    [entre(os('upperleg01' + s), os('lowerleg01' + s), 0.12), os('lowerleg01' + s), 0.066], [os('lowerleg01' + s), entre(os('lowerleg01' + s), os('foot' + s), 0.86), 0.045], [os('foot' + s, [0, -0.035, 0.01]), os('foot' + s, avantPied(s)), 0.03],
  ])),
];
/** Places the cylinders on the body, and a few more for what lies around (cushion…). */
export function poserOmbres(E: Etat, plus: [V3, V3, number][] = []): void {
  const A = capsules.uA.value, B = capsules.uB.value; let n = 0;
  for (const [a, b, r] of CORPS) { const p = a(E), q = b(E); A[n].set(p[0], p[1], p[2], r); B[n++].set(q[0], q[1], q[2]); }
  for (const [p, q, r] of plus) if (n < MAX) { A[n].set(p[0], p[1], p[2], r); B[n++].set(q[0], q[1], q[2]); }
  while (n < MAX) A[n++].w = 0;
}

/** The floor around the mat, seen from above: how much light it gets. Drawn small, once per image. */
export const SOL = 1.7; // half size, in metres
export interface OmbreAuSol { texture: THREE.Texture; dessiner(gl: THREE.WebGLRenderer, soleil: THREE.Vector3): void; liberer(): void }
export function creerOmbreAuSol(): OmbreAuSol {
  const rt = new THREE.WebGLRenderTarget(384, 384, { depthBuffer: false, generateMipmaps: false }), dir = { value: new THREE.Vector3() };
  const m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { ...capsules, uDir: dir },
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy*vec2(1.,-1.)*' + SOL.toFixed(2) + ';gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */ `
uniform vec4 uA[${MAX}];uniform vec3 uB[${MAX}];uniform vec3 uDir;varying vec2 vP;
${DISTANCE}
void main(){
  vec3 p=vec3(vP.x,0.,vP.y);float ciel=1.,vu=1.;
  for(int i=0;i<${MAX};i++){
    float r=uA[i].w;if(r<=0.)continue;vec3 a=uA[i].xyz,b=uB[i];
    vec3 d=proche(p,a,b);float k=max(length(d),r*.7);ciel*=1.-.9*clamp(max(0.,d.y)/k*r*r/(k*k),0.,1.);
    // soft shadow of the sun: wider and lighter as the limb is higher
    vec3 ba=b-a,oa=p-a;float oad=dot(oa,uDir),dba=dot(uDir,ba),bb=dot(ba,ba),ob=dot(oa,ba);
    vec2 h=vec2(-oad*bb+dba*ob,ob-oad*dba)/max(1e-5,bb-dba*dba);h.y=clamp(h.y,0.,1.);vec3 q=a+ba*h.y;float t=max(.0,dot(q-p,uDir));
    float e=length(q-p-uDir*t),pen=.022+t*.16,s=1.-smoothstep(r-pen,r+pen,e);s*=min(1.,(r*2.2+.03)/(r+pen));
    vu*=1.-s;
  }
  gl_FragColor=vec4(ciel,1.-(1.-vu)*.62,0.,1.);
}` });
  const plein = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(), cam = new THREE.Camera(); plein.frustumCulled = false; scene.add(plein);
  return {
    texture: rt.texture,
    dessiner(gl, soleil) { dir.value.copy(soleil); const was = gl.getRenderTarget(); gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(was); },
    liberer() { rt.dispose(); m.dispose(); plein.geometry.dispose(); },
  };
}

