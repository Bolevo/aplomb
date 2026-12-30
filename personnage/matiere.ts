// The look: flat colours, each with one soft step from light to shade, like a gouache. No light of
// the 3D library, no shadow map: the shade where limbs meet and on the floor comes from ombres.ts.
import * as THREE from 'three';
import { capsules, OCCLUSION } from './ombres';
import S from './squelette.json';

export const PALETTE = {
  mur: '#23706f', arche: '#2f8580', plinthe: '#f3dcc0', sol: '#ecc096', solOmbre: '#a8705a', rainure: '#e0b185',
  tapis: '#35597c', tapisOmbre: '#14283f', filet: '#f0b43c',
  peau: '#efb48f', peauOmbre: '#c98069', joue: '#e67f6e', levres: '#c8645e', cheveux: '#43291f', cheveuxOmbre: '#1f1313', reflet: '#845340',
  haut: '#fbe9cf', hautOmbre: '#c39a86', bas: '#f0b341', basOmbre: '#b9702c',
  pot: '#e46f4a', potOmbre: '#a34034', feuille: '#14605a', feuille2: '#0f514e', feuilleOmbre: '#0a3336',
  poids: '#e46f4a', poidsOmbre: '#8f3a34', elastique: '#fff4e0', elastiqueOmbre: '#b98f86', coussin: '#d9e2d0', coussinOmbre: '#7f9a92',
};
export const couleur = (c: string) => new THREE.Color(c);
/** Tint of the hour, multiplied into every colour (see decor). */
export const heure = { teinte: { value: new THREE.Color(1, 1, 1) } };
/** Where the light comes from: in front, above, on the right of the image. It never turns with the mat. */
export const LUMIERE = new THREE.Vector3(0.36, 0.76, 0.54).normalize();

const SOLEIL = `const vec3 SOLEIL=vec3(${LUMIERE.toArray().map((x) => x.toFixed(4)).join()});`;

/** The face is painted in the measures of the head, whatever its size next to the body (ECHELLE in modeler.py). */
const JOINT = S.tete[S.noms.indexOf('head')], EN_TETE = /* glsl */ `
const float ECHELLE=${S.echelle.toFixed(3)};const vec3 JOINT=vec3(${JOINT.map((x) => x.toFixed(5)).join()});
vec3 enTete(vec3 p){return JOINT+(p-JOINT)/ECHELLE;}`;

export const TON = /* glsl */ `
uniform vec3 uTeinte;
${SOLEIL}
float jour(vec3 n){return dot(n,SOLEIL)*.5+.5;}
float marche(float l){return .60*smoothstep(.40,.58,l)+.40*smoothstep(.12,.86,l);}
vec3 ton(vec3 clair,vec3 ombre,float l){return mix(ombre,clair,marche(l))*(1.+.06*smoothstep(.80,1.,l));}
`;
export const FIN = 'gl_FragColor=vec4(c*uTeinte,1.);\n#include <colorspace_fragment>\n';

/** A plain object: weights, cushion, pot, leaves. */
export function aplat(clair: string, ombre: string, o: { side?: THREE.Side } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide, uniforms: { uTeinte: heure.teinte, cA: { value: couleur(clair) }, cB: { value: couleur(ombre) } },
    vertexShader: 'varying vec3 vN;void main(){vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${TON}uniform vec3 cA,cB;varying vec3 vN;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=ton(cA,cB,jour(n));${FIN}}`,
  });
}
/** One colour, no light. */
export function uni(c: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { uTeinte: heure.teinte, cA: { value: couleur(c) } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 uTeinte,cA;void main(){vec3 c=cA;${FIN}}` });
}

// Skin, clothes, hair and face are painted from the position at rest: sharp at any size, no texture.
// p: position at rest (m). t: x arm share (0…200/255) or eye (255), y eyelid, z lashes, w distance to the hairline.
// Hair has x = 230; then y says how free it is, z how far down the strand (0 the parting, 1 the tip), w its column, 8 to a lock. The lining under it has x = 240.
const PEINTURE = /* glsl */ `
float grain,maille,rang; // size of a pixel on the skin (m), across the locks, along a strand. Measured in main: inside a branch a graphics chip may give anything, and draws stray marks
float net(float d,float w){return smoothstep(-w,w,d);}
float aa(float d){return net(d,grain);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void teinture(vec3 p,vec4 t,float face,out vec3 a,out vec3 b){
  float x=abs(p.x);
  if(t.x>.85){ // locks: broad and quiet, like the clothes. Darker between two of them, lighter where a wave turns to the light
    float m=t.w*31.875,i=floor(m),f=fract(m)-.5,u=t.z,h=fract(sin(i*12.99)*437.58);
    a=c_hair;b=mix(c_hairS,c_hair,.20);
    float k=smoothstep(.20,.50,abs(f))*smoothstep(.06,.40,u);a=mix(a,c_hairS,k*.50);
    k=net(.030*(1.-.5*u)-abs(f-.12+.10*h),maille)*smoothstep(.15,.45,u);a=mix(a,c_hairS,k*.30);
    k=max(sin(u*24.+h*2.+1.),0.)*smoothstep(.02,.2,u)*(1.-.6*smoothstep(.8,1.,u))*(1.-smoothstep(.04,.26,abs(f+.06)));a=mix(a,c_shine,k*.55);
    if(t.x>.92)a=mix(a,c_hairS,.5*smoothstep(.02,.15,u));return;
  }
  a=c_skin;b=c_skinS;
  // top: neck and armholes; leggings: from the waist to the calf
  vec2 neck=vec2(x/.070,(p.y-1.352)/(p.z>.01?.105:.075));
  float hole=mix(.112,mix(.140,.172,smoothstep(1.20,1.13,p.y)),smoothstep(1.30,1.20,p.y))-x;
  float torse=step(t.x,.72)*step(p.y,1.40);
  float top=min(min(min((length(neck)-1.)*.07,hole),p.y-1.018),(.56-t.x)*.07);
  float k=aa(top)*torse;a=mix(a,c_top,k);b=mix(b,c_topS,k);
  float legs=min(1.024-p.y,p.y-.235)+step(.30,x)*-9.;
  k=aa(legs)*step(t.x,.5);a=mix(a,c_leg,k);b=mix(b,c_legS,k);
  float seam=max(.0011-abs(p.y-.988),.0011-abs(p.y-.249));k*=aa(seam)*.35;a=mix(a,b,k);
  // hands and feet: warmer at the tips
  if(p.y>1.40){
    p=enTete(p);x=abs(p.x);
    float hair=(t.w-.5)*.064,front=smoothstep(.045,.075,p.z)*face;
    // cheeks and nose, a breath of warmth
    vec2 q=vec2(x,p.y);
    a=mix(a,c_joue,front*(.32*(1.-smoothstep(.0,.028,length((q-vec2(.052,1.500))*vec2(.85,1.))))+.22*(1.-smoothstep(.0,.014,length(q-vec2(0.,1.502))))));
    // mouth: two lips and the line between them, a little raised at the corners
    float w=x/.0272,mid=1.4588+.0056*w*w;
    float haut=.0080*(1.-w*w)*(1.-.20*(1.-smoothstep(.0,.22,w))),bas=.0112*sqrt(max(0.,1.-w*w));
    float levre=smoothstep(.060,.080,p.z);
    float lips=min(min(p.y-(mid-bas),(mid+haut)-p.y),(1.-w)*.02);
    k=smoothstep(-.0006,.0009,lips)*levre;a=mix(a,c_lip,k*.80);b=mix(b,c_lip*.62,k*.80);
    k=aa(.0010*(1.25-w*.9)-abs(p.y-mid))*step(w,1.12)*levre;a=mix(a,c_lip*.36,k*.9);b=mix(b,c_lip*.28,k*.9);
    // eyebrows
    vec2 e=vB-vec2(.0402,1.5386);
    float arc=e.y-(.0266+.0040*(1.-pow((e.x-.004)/.024,2.))-.05*max(0.,e.x-.012)),fine=mix(.0040,.0014,smoothstep(-.012,.025,e.x))*smoothstep(-.0245,-.0150,e.x)*(1.-smoothstep(.0205,.0265,e.x));
    k=aa(fine-abs(arc))*front*step(-.026,e.x)*step(e.x,.028)*.92;a=mix(a,c_hair*.8,k);b=mix(b,c_hairS,k);
    // lashes
    float clos=smoothstep(.72,.92,uPaupiere);k=max(net(t.z-.70,rang),aa(mix(.0013,.0004,smoothstep(.0610,.0668,x))-seg(q,vec2(.0605,1.5372),vec2(.0668,1.5410)))*front)*.95*(1.-clos);
    e=(vB-vec2(.0415,1.5232))/.0215;k=max(k,aa((.062*(1.-e.x*e.x)+.012-abs(e.y-.20*e.x*e.x)))*step(abs(e.x),1.)*clos*front*.95); // closed: one soft curve
    a=mix(a,c_hairS,k);b=mix(b,c_hairS,k);
    // hair, soft at its root, and the headband
    k=smoothstep(-.0012,.0022,hair);
    a=mix(a,c_hair*.8,k);b=mix(b,c_hairS*.9,k);
  }
}`;
const OEIL = /* glsl */ `
vec3 oeil(vec3 p,float l){
  vec3 d=(p-vec3(sign(p.x)*uOeil.x,uOeil.yz))/uRayon;
  vec2 q=d.xy-vec2(uRegard.x+sign(p.x)*-.02,uRegard.y);float r=length(q),w=grain/uRayon.x;
  vec3 c=mix(vec3(.93,.87,.82),vec3(.62,.50,.50),smoothstep(.02,.52,d.y+abs(d.x)*.25));
  vec3 iris=mix(c_hairS,mix(vec3(.060,.022,.012),vec3(.235,.095,.036),smoothstep(.15,-.45,q.y)),1.-smoothstep(.37,.47,r));
  c=mix(c,iris,1.-smoothstep(.465-w,.465+w,r));
  c=mix(c,vec3(.012,.006,.010),1.-smoothstep(.215-w,.215+w,r));
  c=mix(c,vec3(1.),1.-smoothstep(.095-w,.095+w,length(q-vec2(.13,.17))));c=mix(c,vec3(1.),.5*(1.-smoothstep(.04-w,.04+w,length(q-vec2(-.17,-.17)))));
  return c*mix(.62,1.,marche(l));
}`;

/** Distance of the middle of the body: the far limbs fade a little into the air of the room. */
export const recul = { value: 0 };
/** Eyelids (0 open, 1 closed) and where she looks (share of the eye, right and up). */
/** How far the tips of the hair lag behind the head (metres). */
export const elan = { value: new THREE.Vector3() };
export const paupiere = { value: 0.1 }, regard = { value: new THREE.Vector2(0, 0) };
export function corpsPeint(): THREE.ShaderMaterial {
  const P = PALETTE, u = { skin: P.peau, skinS: P.peauOmbre, joue: P.joue, lip: P.levres, hair: P.cheveux, hairS: P.cheveuxOmbre, shine: P.reflet, top: P.haut, topS: P.hautOmbre, leg: P.bas, legS: P.basOmbre };
  return new THREE.ShaderMaterial({
    uniforms: {
      ...Object.fromEntries(Object.entries(u).map(([k, v]) => ['c_' + k, { value: couleur(v) }])), ...capsules,
      uTeinte: heure.teinte, uRecul: recul, uPaupiere: paupiere, uRegard: regard, uElan: elan, uOeil: { value: new THREE.Vector3(...(S.oeil as [number, number, number])) }, uRayon: { value: new THREE.Vector3(...(S.rayon as [number, number, number])) }, uAir: { value: couleur(P.arche) },
    },
    vertexShader: /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
${SOLEIL}${EN_TETE}
${OCCLUSION}
attribute vec4 tag;uniform vec3 uElan;uniform float uPaupiere;uniform vec3 uOeil;centroid varying vec3 vR,vN,vV;centroid varying vec4 vT;centroid varying float vD,vO,vF;centroid varying vec2 vB;
void main(){
  vec3 transformed=position,objectNormal=normal;
  bool meche=tag.x>.85&&tag.x<.95;
  if(tag.y>0.&&!meche){ // the lid slides over the eye
    float a=tag.y*1.6*uPaupiere,s=sin(a),c=cos(a);vec2 q=transformed.yz-uOeil.yz;
    transformed.yz=uOeil.yz+vec2(q.x*c-q.y*s,q.y*c+q.x*s)*(1.+.05*uPaupiere*min(1.,tag.y*1.6));objectNormal=normalize(mix(objectNormal,normalize(transformed-vec3(sign(position.x)*uOeil.x,uOeil.y-.02,uOeil.z-.02)),min(1.,tag.y*1.6)*smoothstep(0.,.6,uPaupiere)));
  }
  if(uPaupiere>.2&&tag.x<.5&&position.y>1.40){ // a closed eye is one round shape, up to its corners
    vec3 o=vec3(sign(position.x)*uOeil.x,uOeil.yz);float k=smoothstep(.2,.8,uPaupiere)*(1.-smoothstep(.015,.036,length(position.xy-o.xy)))*step(uOeil.z-.02,position.z);
    objectNormal=normalize(mix(objectNormal,normalize(transformed-o+vec3(0.,.012,.02)),.85*k));
  }
  vec3 n0=objectNormal;
  vB=abs(enTete(vec3(position.x,transformed.yz)).xy); // brows and closed eyes are drawn on the face: the lid slides under them
  #include <skinbase_vertex>
  vec3 q0=enTete(position);
  if(meche&&q0.y<1.58){ // the cut keeps its shape: what hangs below the temples only leans towards the floor, and opens a little when the head is upside down
    vec3 g=vec3(0.,-1.,0.)*mat3(boneMatX),d=normalize(vec3(position.x,0.,position.z+.01));float h=1.58-q0.y,envers=max(0.,g.y);h*=h/(h+.03);
    vec2 k=g.xz*vec2(mix(.45,.12,smoothstep(-.3,.5,-g.x*d.x)),.50)+d.xz*.12*envers; // there is room behind the neck, not over the ears
    transformed+=vec3(k.x,.42*envers,k.y)*h;
    n0=normalize(vec3(normal.x,normal.y+dot(k,normal.xz),normal.z));
    const vec3 C=JOINT+(vec3(0.,1.575,.004)-JOINT)*ECHELLE,R=vec3(.088,.128,.112)*ECHELLE;transformed=C+(transformed-C)*max(1.,min(1.05,length((position-C)/R))/length((transformed-C)/R)); // never into the head
  }
  objectNormal=n0;
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  if(meche){ // hair follows the head a moment later, and lies down on the floor
    transformed+=uElan*tag.y;
    float h=transformed.y-.006;transformed.y=.006+(h>.03?h:.03*exp(min(0.,h/.03-1.)));
  }
  vec3 n=normalize(objectNormal);
  vO=occlusion(transformed,n)*(1.-.50*ombreTete(transformed)*smoothstep(1.445,1.415,position.y)*mix(.6,1.,smoothstep(1.26,1.34,position.y))*step(tag.x,.85));vF=smoothstep(.15,.45,normal.z);
  vN=mat3(modelMatrix)*n;vR=position;vT=tag;
  vec4 w=modelMatrix*vec4(transformed,1.);vV=cameraPosition-w.xyz;vec4 v=viewMatrix*w;vD=-v.z;gl_Position=projectionMatrix*v;
}`,
    fragmentShader: /* glsl */ `
centroid varying vec3 vR,vN,vV;centroid varying vec4 vT;centroid varying float vD,vO,vF;centroid varying vec2 vB;uniform float uRecul,uPaupiere;uniform vec2 uRegard;uniform vec3 uOeil,uRayon,uAir,${Object.keys(u).map((k) => 'c_' + k).join()};
${TON}${EN_TETE}${PEINTURE}${OEIL}
void main(){
  grain=max(length(fwidth(vR))*.6,1e-5);maille=max(fwidth(vT.w)*24.,1e-4);rang=max(fwidth(vT.z)*.75,1e-4);
  vec3 n=normalize(vN);float l=jour(n)*vO,view=clamp(dot(n,normalize(vV)),0.,1.);vec3 c;
  if(vT.x>.95)c=oeil(vR,l);
  else{
    vec3 a,b;teinture(vR,vT,vF,a,b);c=ton(a,b,l);
    // the edge of a limb is a little deeper: one tells it from what is behind
    c=mix(c,b,(vT.x>.85?.2:.38)*pow(1.-view,2.5));
    // light of the wall on the edges turned away from the sun
    c+=uAir*(vT.x>.85?.03:.30*(1.-smoothstep(1.34,1.40,vR.y)))*pow(1.-view,3.)*smoothstep(.52,.2,jour(n)); // not under the chin: it would draw a line between the head and the neck
  }
  c=mix(c,uAir*.55,(vT.x>.85&&vT.x<.95?.06:.16)*smoothstep(.0,.30,vD-uRecul));
  ${FIN}
}`,
  });
}
