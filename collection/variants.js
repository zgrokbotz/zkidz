/* Shiny palettes, Gold aura, Gold pose and sparkle trail for a built character (cosmetic only).
   Rules from Zharacters' shiny spec: clone materials before tinting (clay() shares them), never touch eyes / nose / smile (#0b0a0c),
   eye-shine (MeshBasic white) or shader paint (zkPaint / zkCream belly, muzzle, spots) unless a shader tint recolours the belly disc.
   Materials are matched by their built hex. Lulu uses the luluSplitHot root-x split; Bubbles uses bubblesElectric (same recipe as Violet, plus a post-light BlueViolet chroma lock). */
import * as THREE from '../vendor/three.module.min.js?v=20261124-3';
import { SHINY_SPEC, GOLD_POSES, GOLD_AURA } from './shiny-spec.js?v=20261206-6';

export const SHINY_CHARS = Object.keys(SHINY_SPEC);
export const hasShinySpec = id => !!SHINY_SPEC[id];
export const goldPoseOf = id => GOLD_POSES[id] || null;

function hexOf(m){ return m && m.color ? '#'+m.color.getHexString() : ''; }
function cloneMat(m){
  const c=m.clone();
  c.onBeforeCompile=m.onBeforeCompile; c.customProgramCacheKey=m.customProgramCacheKey;   // keep zkPaint / zkCream / neck shader hooks
  c.userData={ ...(m.userData||{}), zkShared:false, zkVariantOf:m.uuid };
  return c;
}
function chainCompile(mat, key, hook){
  const prev=mat.onBeforeCompile, prevKey=mat.customProgramCacheKey;
  mat.onBeforeCompile=function(sh){ if(prev) prev.call(this, sh); hook(sh); };
  mat.customProgramCacheKey=()=>(prevKey?prevKey():'')+'|'+key;
}
function setPhys(c, p, col){
  if(!p || !c.isMeshPhysicalMaterial) return;
  if(p.iridescence!=null) c.iridescence=p.iridescence;
  if(p.iridescenceIOR!=null) c.iridescenceIOR=p.iridescenceIOR;
  if(p.iridescenceThicknessRange) c.iridescenceThicknessRange=p.iridescenceThicknessRange.slice();
  if(p.sheenIntensity!=null) c.sheen=p.sheenIntensity;
  if(p.sheen) c.sheenColor.set(p.sheen);
  if(p.sheenRoughness!=null) c.sheenRoughness=p.sheenRoughness;
  if(p.clearcoat!=null) c.clearcoat=p.clearcoat;
  if(p.clearcoatRoughness!=null) c.clearcoatRoughness=p.clearcoatRoughness;
  if(p.roughness!=null) c.roughness=p.roughness;
  if(p.metalness!=null) c.metalness=p.metalness;
  if(p.envMapIntensity!=null) c.envMapIntensity=p.envMapIntensity;
  if(p.emissive){ c.emissive.set(p.emissive); c.emissiveIntensity=p.emissiveIntensity??c.emissiveIntensity; }
  else if(p.emissiveIntensity!=null && col){ c.emissive.set(col); c.emissiveIntensity=p.emissiveIntensity; }
}
function isAccessory(mesh, root){ for(let n=mesh; n && n!==root; n=n.parent){ if(n.userData && (n.userData.slot || n.userData.acc || n.userData.itemId || n.userData.zkFx)) return true; } return false; }
/** Hex as sRGB 0–1. THREE.Color stores linear, so never feed .r/.g/.b into zkSrgb. */
function srgbVec(hex){ const n=parseInt(String(hex).replace("#",""),16); return `vec3(${((n>>16)&255)/255}, ${((n>>8)&255)/255}, ${(n&255)/255})`; }

const SRGB = `vec3 zkSrgb(vec3 c){ return mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(0.04045, c)); }
float zkN3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }`;
function ensureZkSrgb(sh){
  if(sh.fragmentShader.includes('vec3 zkSrgb')) return;
  if(sh.fragmentShader.includes('#include <common>'))
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>', SRGB+'\n#include <common>');
  else
    sh.fragmentShader=sh.fragmentShader.replace('void main(){', SRGB+'\nvoid main(){').replace('void main() {', SRGB+'\nvoid main() {');
}

function injectRootPos(sh, uni){
  sh.uniforms.zkRootInv = uni;
  if(!sh.vertexShader.includes('vSplitP')){
    sh.vertexShader = 'varying vec3 vSplitP; uniform mat4 zkRootInv;\n'+sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSplitP = (zkRootInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vSplitP;\n'+sh.fragmentShader;
  }
}
function injectBeforeOutput(sh, glsl){
  const hooks=['#include <opaque_fragment>','#include <output_fragment>','gl_FragColor = vec4( outgoingLight, diffuseColor.a );'];
  for(const h of hooks){ if(sh.fragmentShader.includes(h)){ sh.fragmentShader=sh.fragmentShader.replace(h, glsl+'\n'+h); return; } }
}
/** After outgoingLight is computed — and after clay's warm rim, if present — so a warm key cannot wash the tint. */
function injectLitHook(sh, body){
  if(sh.fragmentShader.includes('/*zkLitTint*/')) return;
  const tagged='\n/*zkLitTint*/'+body+'\n';
  const afterRim='outgoingLight += diffuseColor.rgb * vec3(0.10, 0.05, 0.03) + zkCream * zkM * 0.13;';
  const afterOut='vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
  if(sh.fragmentShader.includes(afterRim)) sh.fragmentShader=sh.fragmentShader.replace(afterRim, afterRim+tagged);
  else if(sh.fragmentShader.includes(afterOut)) sh.fragmentShader=sh.fragmentShader.replace(afterOut, afterOut+tagged);
  else injectBeforeOutput(sh, '/*zkLitTint*/'+body);
}

function applyLuluSplit(o, spec){
  const split=spec.split||{}, uni={ value:new THREE.Matrix4() };
  const bases=new Set((spec.mats||[]).map(m=>(m.base||'').toLowerCase()).filter(Boolean));
  const clones=new Map();
  o.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.material || Array.isArray(mesh.material) || isAccessory(mesh,o)) return;
    const m=mesh.material; if(m.isMeshBasicMaterial || (m.transparent && m.opacity<.9)) return;
    if(!bases.has(hexOf(m))) return;
    let c=clones.get(m);
    if(!c){
      c=cloneMat(m);
      if(split.sheenIntensity!=null && c.isMeshPhysicalMaterial){ c.sheen=split.sheenIntensity; if(split.sheen) c.sheenColor.set(split.sheen); }
      if(split.clearcoat!=null && c.isMeshPhysicalMaterial) c.clearcoat=split.clearcoat;
      setPhys(c, spec.pearl);
      const olive=srgbVec(split.olive||'#0E1014'), navy=srgbVec(split.navy||'#0A0E18');
      const speck=srgbVec(split.speckle||'#6E5A38');
      const core=srgbVec(split.core||'#FF3F06'), hi=srgbVec(split.highlight||'#FF6414');
      chainCompile(c, 'luluSplitHot', sh=>{
        injectRootPos(sh, uni);
        ensureZkSrgb(sh);
        sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          {
            float x = vSplitP.x;
            float w = max(fwidth(x) * 0.7, 0.0035);
            float side = smoothstep(-w, w, x);
            vec3 nearBlack = zkSrgb(${olive});
            vec3 navyC = zkSrgb(${navy});
            float n1 = fract(sin(dot(floor(vSplitP * 11.0), vec3(17.1, 31.7, 8.3))) * 43758.5453);
            float n2 = fract(sin(dot(vSplitP * 8.0, vec3(12.9, 4.1, 19.6))) * 23421.631);
            vec3 dark = mix(nearBlack, navyC, 0.45 + 0.50 * n1);
            dark *= 0.90 + 0.06 * n2;
            vec3 cell = floor(vSplitP * ${Number(split.speckleScale||16)}.0);
            vec2 jit = vec2(zkN3(cell), zkN3(cell+17.0));
            vec3 q = vSplitP * ${Number(split.speckleScale||16)}.0 - cell - 0.35 * vec3(jit.x, jit.y, 0.0);
            float d = length(q.xy);
            float sp = (1.0 - smoothstep(${Number(split.speckleInner||0.08)}, ${Number(split.speckleOuter||0.18)}, d)) * step(${Number(split.speckleThreshold||0.8)}, zkN3(cell+3.0));
            dark = mix(dark, zkSrgb(${speck}), sp * ${Number(split.speckleAmount||0.4)});
            vec3 coreC = zkSrgb(${core});
            vec3 hiC = zkSrgb(${hi});
            float om = clamp(0.22 + vSplitP.z * 0.15 + vSplitP.y * 0.08, 0.0, 1.0);
            diffuseColor.rgb = mix(dark, mix(coreC, hiC, om), side);
          }`);
        injectBeforeOutput(sh, `{
          float dark = 1.0 - smoothstep(-0.01, 0.01, vSplitP.x);
          float warm = outgoingLight.r - outgoingLight.b;
          outgoingLight.r -= dark * clamp(warm, 0.0, 1.0) * 0.92;
          outgoingLight.g -= dark * clamp(outgoingLight.g - outgoingLight.b * 0.96, 0.0, 1.0) * 0.88;
          outgoingLight.b += dark * clamp(warm, 0.0, 1.0) * 0.40;
          float luma = dot(outgoingLight, vec3(0.3, 0.6, 0.1));
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.82, 0.86, 1.08), dark * smoothstep(0.06, 0.20, luma));
        }`);
      });
      c.needsUpdate=true; clones.set(m,c);
    }
    mesh.material=c;
  });
  o.userData.zkRootUni=uni;
  o.userData.zkShiny='lulu'; o.userData.zkVariantMats=[...(o.userData.zkVariantMats||[]), ...clones.values()];
  return clones.size;
}

function applyBubblesViolet(o, spec){
  const v=spec.electric||spec.violet||{}, ph=spec.partHex||{};
  const bodyHex=(spec.mats||[]).map(m=>(m.base||'').toLowerCase());
  const frond=(ph.frond||'#d64485').toLowerCase(), stalk=(ph.stalk||'#ff8fb8').toLowerCase(), toe=(ph.toe||'#e0789c').toLowerCase();
  const uni={ value:new THREE.Matrix4() };
  const clones=new Map();
  const col=srgbVec;
  const tintKey=spec.tint||'bubblesElectric';
  o.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.material || Array.isArray(mesh.material) || isAccessory(mesh,o)) return;
    const m=mesh.material; if(m.isMeshBasicMaterial || (m.transparent && m.opacity<.9)) return;
    const hx=hexOf(m); let kind=null;
    if(hx===frond) kind='frond'; else if(hx===stalk) kind='stalk'; else if(hx===toe) kind='toe';
    else if(bodyHex.includes(hx)) kind='body';
    if(!kind) return;
    const ck=kind+'|'+hx;
    let c=clones.get(m+'@'+kind) || clones.get(m);
    if(!c){
      c=cloneMat(m);
      setPhys(c, spec.pearl, v.body);
      // option finish wins over the generic pearl sheen (which is a warm cream)
      if(c.isMeshPhysicalMaterial){
        if(v.sheenIntensity!=null) c.sheen=v.sheenIntensity;
        if(v.sheen) c.sheenColor.set(v.sheen);
        if(v.clearcoat!=null) c.clearcoat=Math.max(c.clearcoat||0, v.clearcoat);
        if(v.roughnessMax!=null) c.roughness=Math.min(c.roughness??.8, v.roughnessMax);
      }
      const K=kind;
      chainCompile(c, tintKey+'-'+K, sh=>{
        injectRootPos(sh, uni);
        ensureZkSrgb(sh);
        if(K==='body'){
          sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            {
              vec3 p = vSplitP;
              vec3 bodyC = zkSrgb(${col(v.body||'#9B30FF')});
              vec3 hiC = zkSrgb(${col(v.bodyHighlight||'#B448FF')});
              vec3 colr = mix(bodyC, hiC, zkN3(p * 3.2) * 0.35);
              float sp = (1.0 - smoothstep(${Number(v.speckleInner||0.07)}, ${Number(v.speckleOuter||0.16)}, length(fract(p * ${Number(v.speckleScale||22)}.0) - 0.5)))
                * step(${Number(v.speckleThreshold||0.78)}, zkN3(floor(p * ${Number(v.speckleScale||22)}.0)));
              float dust = 0.55 * step(0.88, zkN3(p * 28.0));
              float face = (p.y > 1.35 && p.z > 0.05 && abs(p.x) < 0.55) ? ${Number(v.faceSpeckleMul||0.25)} : 1.0;
              colr = mix(colr, zkSrgb(${col(v.speckles||v.speckle||'#3A0080')}), clamp(sp * ${Number(v.speckleAmount||0.72)} * face + dust * 0.25 * face, 0.0, 1.0));
              diffuseColor.rgb = colr;
            }`);
          // Keep the built zkPaint disc; only change its cream to the spec belly.
          sh.fragmentShader=sh.fragmentShader.replace('mix(base, vec3(1.0, 0.9, 0.9), belly)', `mix(base, zkSrgb(${col(v.belly||'#EDD4FF')}), belly)`);
        } else if(K==='frond'){
          sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            {
              float t = max(0.0, smoothstep(0.00, 0.13, vSplitP.x));
              vec3 baseC = zkSrgb(${col(v.frond||'#9A20D0')});
              vec3 tipC = zkSrgb(${col(v.frondTip||'#6A1098')});
              diffuseColor.rgb = mix(baseC, tipC, pow(t, 0.70));
            }`);
        } else if(K==='stalk'){
          sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { diffuseColor.rgb = zkSrgb(${col(v.stalk||'#8A18C8')}); }`);
        } else {
          sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { diffuseColor.rgb = zkSrgb(${col(v.toe||'#5A10A0')}); }`);
        }
        // Post-light chroma lock toward BlueViolet + a slight value lift.
        // Stronger on the body, milder on dark gills and the bright belly.
        if(tintKey==='bubblesElectric' || v.litHueLock!==false){
          injectLitHook(sh, `{
            vec3 tgt = vec3(0.270, 0.018, 0.960);
            float luma = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
            float tl = dot(tgt, vec3(0.2126, 0.7152, 0.0722));
            vec3 shifted = (tgt / max(tl, 0.001)) * luma;
            float w = (0.58 + 0.30 * smoothstep(0.05, 0.18, luma)) * (1.0 - 0.55 * smoothstep(0.40, 0.75, luma));
            outgoingLight = mix(outgoingLight, shifted, w);
            outgoingLight = clamp(outgoingLight * 1.05, 0.0, 1.0);
          }`);
        }
      });
      c.needsUpdate=true; clones.set(m,c);
    }
    mesh.material=c;
  });
  o.userData.zkRootUni=uni;
  o.userData.zkShiny='bubbles'; o.userData.zkVariantMats=[...(o.userData.zkVariantMats||[]), ...clones.values()];
  return clones.size;
}

/** Recolour a built character in place. Returns the number of materials tinted. */
export function applyShiny(o, charId){
  const spec=SHINY_SPEC[charId]; if(!o || !spec || o.userData.zkShiny) return 0;
  if(spec.mode==='shader-split') return applyLuluSplit(o, spec);
  if(spec.mode==='shader-tint') return applyBubblesViolet(o, spec);
  const rules=new Map(spec.mats.map(m=>[ (m.base||'').toLowerCase(), m ]));
  const pearlOn=spec.pearl && spec.pearl.appliesTo ? new Set(spec.pearl.appliesTo) : null;
  const clones=new Map();
  o.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.material || Array.isArray(mesh.material) || isAccessory(mesh, o)) return;
    const m=mesh.material; if(m.isMeshBasicMaterial || m.transparent && m.opacity<.9) return;   // eye-shine / ghost
    const rule=rules.get(hexOf(m)); if(!rule || !rule.shiny) return;
    let c=clones.get(m);
    if(!c){ c=cloneMat(m); c.color.set(rule.shiny);
      if(rule.finish==='goldMetal') setPhys(c, spec.goldMetal, rule.shiny);
      else if(!pearlOn || pearlOn.has(rule.key)) setPhys(c, spec.pearl, rule.shiny);
      c.needsUpdate=true; clones.set(m,c); }
    mesh.material=c;
  });
  o.userData.zkShiny=charId; o.userData.zkVariantMats=[...(o.userData.zkVariantMats||[]), ...clones.values()];
  return clones.size;
}

let haloTex=null;
function haloTexture(){
  if(haloTex) return haloTex;
  const s=256, cv=document.createElement('canvas'); cv.width=cv.height=s; const g=cv.getContext('2d');
  const gr=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  gr.addColorStop(0, GOLD_AURA.inner+'ff'); gr.addColorStop(.22, GOLD_AURA.mid+'ff'); gr.addColorStop(.48, GOLD_AURA.outer+'d0'); gr.addColorStop(.72, GOLD_AURA.outer+'80'); gr.addColorStop(.88, GOLD_AURA.outer+'36'); gr.addColorStop(1, GOLD_AURA.outer+'00');
  g.fillStyle=gr; g.fillRect(0,0,s,s);
  haloTex=new THREE.CanvasTexture(cv); haloTex.colorSpace=THREE.SRGBColorSpace; return haloTex;
}
let starTex=null;
function starTexture(){
  if(starTex) return starTex;
  const s=64, cv=document.createElement('canvas'); cv.width=cv.height=s; const g=cv.getContext('2d');
  g.clearRect(0,0,s,s);
  const cx=s/2, cy=s/2;
  const gr=g.createRadialGradient(cx,cy,0,cx,cy,s*0.26);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.5,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr; g.beginPath(); g.arc(cx,cy,s*0.26,0,7); g.fill();
  g.fillStyle='#ffffff';
  g.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4 - Math.PI/2, r=i%2? s*0.10 : s*0.46;
    const x=cx+Math.cos(a)*r, y=cy+Math.sin(a)*r;
    if(i) g.lineTo(x,y); else g.moveTo(x,y);
  }
  g.closePath(); g.fill();
  starTex=new THREE.CanvasTexture(cv); starTex.colorSpace=THREE.SRGBColorSpace; return starTex;
}
let rayTex=null;
function rayTexture(){
  if(rayTex) return rayTex;
  const w=32, h=256, cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,'rgba(255,240,180,0)'); gr.addColorStop(.2,'rgba(255,226,122,.55)'); gr.addColorStop(.5,'rgba(255,210,80,.85)'); gr.addColorStop(.8,'rgba(255,226,122,.45)'); gr.addColorStop(1,'rgba(255,240,180,0)');
  g.fillStyle=gr; g.fillRect(w*0.35,0,w*0.3,h);
  const side=g.createLinearGradient(0,0,w,0);
  side.addColorStop(0,'rgba(255,220,100,0)'); side.addColorStop(.5,'rgba(255,220,100,.35)'); side.addColorStop(1,'rgba(255,220,100,0)');
  g.fillStyle=side; g.fillRect(0,0,w,h);
  rayTex=new THREE.CanvasTexture(cv); rayTex.colorSpace=THREE.SRGBColorSpace; return rayTex;
}

/** Soft gold halo behind the character, a gentle pulse, plus drifting motes and light shafts. Sprites only — no point light. */
export function addGoldAura(o, h=1.4, charId){
  if(!o || o.userData.zkAura) return null;
  const mkHalo=(op, push, sc, key)=>{
    const mat=new THREE.SpriteMaterial({ map:haloTexture(), color:0xffffff, transparent:true, opacity:op, depthWrite:false, depthTest:true, fog:false, toneMapped:false });
    mat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', `mvPosition.xyz += normalize(mvPosition.xyz) * ${push.toFixed(2)};\n\tgl_Position = projectionMatrix * mvPosition;`); };
    mat.customProgramCacheKey=()=>'zkAuraPush'+key;
    const spr=new THREE.Sprite(mat); spr.scale.set(sc, sc, 1); spr.position.set(0, h*.52, 0); spr.renderOrder=-1;
    spr.userData.zkFx='aura'; spr.raycast=()=>{};
    return spr;
  };
  const core=mkHalo(.96, 2.0, h*4.4, 'A');
  const soft=mkHalo(.55, 2.6, h*5.6, 'B');
  o.add(soft); o.add(core);
  o.userData.zkAura=core; o.userData.zkAuraSoft=soft; o.userData.zkAuraH=h;

  // a few slow light shafts around the character, kept mostly behind / to the sides
  const rays=[];
  for(let i=0;i<4;i++){
    const mat=new THREE.SpriteMaterial({ map:rayTexture(), color:0xffe27a, transparent:true, opacity:0.28, depthWrite:false, depthTest:true, fog:false, toneMapped:false, blending:THREE.NormalBlending });
    const spr=new THREE.Sprite(mat); spr.userData.zkFx='auraRay'; spr.raycast=()=>{};
    const ang=i*1.7+0.4;
    spr.position.set(Math.cos(ang)*h*0.55, h*0.7, Math.sin(ang)*h*0.35-0.35);
    spr.scale.set(h*0.55, h*2.8, 1); spr.renderOrder=-2;
    o.add(spr); rays.push({ spr, ang, spin:0.18+i*0.05 });
  }
  o.userData.zkAuraRays=rays;

  // drifting gold motes around the body (pooled sprites)
  const motes=[];
  const moteMat=new THREE.SpriteMaterial({ map:starTexture(), color:new THREE.Color(GOLD_AURA.mid), transparent:true, opacity:0.9, depthWrite:false, depthTest:true, fog:false, toneMapped:false });
  for(let i=0;i<10;i++){
    const spr=new THREE.Sprite(moteMat.clone()); spr.userData.zkFx='auraMote'; spr.raycast=()=>{}; spr.visible=false; spr.scale.set(0,0,1);
    o.add(spr); motes.push({ spr, life:0, max:0, size:0, x:0,y:0,z:0, vy:0 });
  }
  o.userData.zkAuraMotes={ pool:motes, acc:0 };

  // faint body warmth only — keep this low so the tail and face stay readable
  const spec=SHINY_SPEC[charId];
  const body=new Set(spec ? spec.mats.flatMap(r=>[r.base, r.shiny]).filter(h=>h&&h[0]==='#') : []);
  const clones=new Map();
  o.traverse(mesh=>{ if(!mesh.isMesh || isAccessory(mesh,o) || !mesh.material || Array.isArray(mesh.material)) return; const m=mesh.material;
    if(!m.isMeshPhysicalMaterial || !body.has(hexOf(m))) return;
    let c=m.userData && m.userData.zkVariantOf ? m : clones.get(m); if(!c){ c=cloneMat(m); clones.set(m,c); }
    if(c.emissive.getHex()===0 || c.emissiveIntensity<.08){ c.emissive.set(GOLD_AURA.outer); c.emissiveIntensity=.08; }
    mesh.material=c; });
  o.userData.zkVariantMats=[...(o.userData.zkVariantMats||[]), ...clones.values()];
  return core;
}

/** Shiny sparkle trail (in the scene) plus short-lived star glints on the body. */
export function addSparkles(o, charId, n=34){
  const spec=SHINY_SPEC[charId]; if(!o || !spec || o.userData.zkSpark) return null;
  const geo=new THREE.BufferGeometry(); const pos=new Float32Array(n*3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const mat=new THREE.PointsMaterial({ map:starTexture(), color:new THREE.Color(spec.sparkle), size:.24, sizeAttenuation:true, transparent:true, opacity:.95, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  const pts=new THREE.Points(geo, mat); pts.frustumCulled=false; pts.userData.zkFx='sparkle'; pts.raycast=()=>{};
  const P=Array.from({length:n},()=>({ x:0,y:-99,z:0, vy:0, life:0, max:1 }));
  // body glints: pooled sprites that scale in, sit on the mesh, and pop off
  const gMat=new THREE.SpriteMaterial({ map:starTexture(), color:new THREE.Color(spec.sparkle), transparent:true, opacity:1, depthWrite:false, depthTest:false, fog:false, toneMapped:false, blending:THREE.AdditiveBlending });
  const glints=[];
  for(let i=0;i<16;i++){
    const spr=new THREE.Sprite(gMat.clone()); spr.userData.zkFx='glint'; spr.raycast=()=>{}; spr.visible=false; spr.scale.set(0,0,1); spr.renderOrder=8;
    o.add(spr); glints.push({ spr, life:0, max:0, size:0, x:0,y:0,z:0 });
  }
  o.userData.zkSpark={ pts, P, acc:0, last:null, n, glints, gAcc:0 };
  return pts;
}
const _v=new THREE.Vector3();
const _inv=new THREE.Matrix4();
/** Call every frame with the same dt / t as tickAccessories. */
export function tickVariant(o, dt){
  if(!o) return;
  o.userData.zkFxT=(o.userData.zkFxT||0)+dt;
  const t=o.userData.zkFxT;
  const slow=dt>0.04; // fewer FX when the frame is heavy
  if(o.userData.zkRootUni){ o.updateWorldMatrix(true,false); o.userData.zkRootUni.value.copy(o.matrixWorld).invert(); }

  const combo=!!(o.userData.zkAura && o.userData.zkSpark); // Shiny + Gold stacked: keep both readable
  const core=o.userData.zkAura, soft=o.userData.zkAuraSoft, h=o.userData.zkAuraH||1.4;
  if(core){
    const pulse=1+0.09*Math.sin(t*2.1), pulse2=1+0.07*Math.sin(t*1.5+1.2);
    const dim=combo?0.86:1; // slightly softer halo so body glints still pop
    core.scale.set(h*4.4*pulse, h*4.4*pulse, 1);
    core.material.opacity=(0.88+0.10*Math.sin(t*2.1))*dim;
    if(soft){ soft.scale.set(h*5.6*pulse2, h*5.6*pulse2, 1); soft.material.opacity=(0.42+0.12*Math.sin(t*1.5+1.2))*dim; }
    const rays=o.userData.zkAuraRays||[];
    for(const r of rays){
      r.ang+=r.spin*dt;
      r.spr.position.set(Math.cos(r.ang)*h*0.58, h*0.7+Math.sin(t*0.8+r.ang)*h*0.08, Math.sin(r.ang)*h*0.32-0.38);
      r.spr.material.opacity=(0.18+0.12*Math.abs(Math.sin(r.ang+t*0.6)))*dim;
    }
    const M=o.userData.zkAuraMotes;
    if(M){
      const cap=slow?5:(combo?8:10), rate=slow?2.2:(combo?3.6:4.5);
      M.acc+=dt*rate;
      const spawn=()=>{ const p=M.pool.find(q=>q.life<=0); if(!p) return;
        // when stacked, keep gold motes in a ring around the body so they don't sit on the Shiny glints
        const a=Math.random()*6.283, r=((combo?0.55:0.35)+Math.random()*0.7)*h;
        p.x=Math.cos(a)*r; p.z=Math.sin(a)*r*0.7-0.1; p.y=(0.15+Math.random()*1.15)*h; p.vy=(0.18+Math.random()*0.22)*h; p.max=p.life=1.2+Math.random()*0.9; p.size=0.18+Math.random()*0.16; p.spr.visible=true; };
      while(M.acc>=1){ M.acc-=1; const live=M.pool.filter(q=>q.life>0).length; if(live<cap) spawn(); }
      for(const p of M.pool){
        if(p.life<=0){ p.spr.visible=false; continue; }
        p.life-=dt; p.y+=p.vy*dt;
        const k=p.life/p.max, s=p.size*(k<0.2?k/0.2:k>0.65?(1-k)/0.35:1);
        p.spr.position.set(p.x, p.y, p.z); p.spr.scale.set(s,s,1); p.spr.material.opacity=Math.max(0,k)*0.9;
      }
    }
  }

  const sp=o.userData.zkSpark; if(!sp) return;
  const host=o.parent;
  if(host && sp.pts.parent!==host) host.add(sp.pts);
  if(host){
    o.getWorldPosition(_v); const sc=o.scale.x||1;
    const moved = sp.last ? Math.hypot(_v.x-sp.last.x, _v.z-sp.last.z) : 0; sp.last={ x:_v.x, z:_v.z };
    sp.acc += dt * (moved>0.002 ? (slow?12:26) : (slow?4:9));
    const pos=sp.pts.geometry.attributes.position;
    for(const p of sp.P){ if(p.life>0){ p.life-=dt; p.y+=p.vy*dt; } }
    while(sp.acc>=1){ sp.acc-=1; const p=sp.P.find(q=>q.life<=0); if(!p) break;
      const a=Math.random()*6.283, r=(.22+Math.random()*.5)*sc;
      p.x=_v.x+Math.cos(a)*r; p.z=_v.z+Math.sin(a)*r*.6; p.y=_v.y+(.15+Math.random()*1.15)*sc; p.vy=(.25+Math.random()*.4)*sc; p.max=p.life=.8+Math.random()*.7; }
    sp.P.forEach((p,i)=>{ const live=p.life>0; pos.setXYZ(i, p.x, live?p.y:-999, p.z); });
    pos.needsUpdate=true;
    sp.pts.material.size=.28*sc;
  }
  // body glints: random spots on a body-sized ellipsoid, scale-in twinkle, short life
  if(sp.glints){
    const sc=o.scale.x||1, cap=slow?6:16, rate=slow?6:16;
    if(sp.gAcc===0) sp.gAcc=5; // seed a handful as soon as shiny is on
    sp.gAcc+=dt*rate;
    const spawn=()=>{ const p=sp.glints.find(q=>q.life<=0); if(!p) return;
      const a=Math.random()*6.283, el=Math.acos(2*Math.random()-1);
      const rx=0.28+Math.random()*0.22, ry=0.35+Math.random()*0.7, rz=0.24+Math.random()*0.2;
      p.x=Math.cos(a)*Math.sin(el)*rx; p.y=0.25+Math.cos(el)*ry; p.z=Math.sin(a)*Math.sin(el)*rz;
      p.max=p.life=0.32+Math.random()*0.28; p.size=(0.11+Math.random()*0.09)*sc; p.spr.visible=true; };
    while(sp.gAcc>=1){ sp.gAcc-=1; if(sp.glints.filter(q=>q.life>0).length<cap) spawn(); }
    for(const p of sp.glints){
      if(p.life<=0){ p.spr.visible=false; continue; }
      p.life-=dt;
      const k=p.life/p.max;
      const s=p.size * (k<0.22 ? k/0.22 : k>0.55 ? (1-k)/0.45 : 1);
      p.spr.position.set(p.x, p.y, p.z); p.spr.scale.set(s,s,1); p.spr.material.opacity=Math.max(0, Math.min(1, k*1.05));
    }
  }
}
export function removeVariantFx(o){
  if(!o) return; const sp=o.userData.zkSpark;
  if(sp && sp.pts && sp.pts.parent) sp.pts.parent.remove(sp.pts);
  if(sp && sp.pts){ sp.pts.geometry.dispose(); sp.pts.material.dispose(); }
  if(sp && sp.glints){ for(const g of sp.glints){ o.remove(g.spr); g.spr.material.dispose(); } }
  const a=o.userData.zkAura; if(a){ o.remove(a); a.material.dispose(); }
  const soft=o.userData.zkAuraSoft; if(soft){ o.remove(soft); soft.material.dispose(); }
  for(const r of (o.userData.zkAuraRays||[])){ o.remove(r.spr); r.spr.material.dispose(); }
  const M=o.userData.zkAuraMotes; if(M){ for(const p of M.pool){ o.remove(p.spr); p.spr.material.dispose(); } }
  (o.userData.zkVariantMats||[]).forEach(m=>{ try{ m.dispose(); }catch(e){} });
  o.userData.zkSpark=o.userData.zkAura=o.userData.zkAuraSoft=o.userData.zkAuraRays=o.userData.zkAuraMotes=o.userData.zkRootUni=null; o.userData.zkVariantMats=[];
}
