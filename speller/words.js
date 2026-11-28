/* Ocean Speller words + kid-safe filler check.
 * Every word is shown by a real ZKIDZ 3D character (only playable models, so buildOllie has a rig to animate).
 * Words are keyed to that character's own animal (plus its name when the name is short and age-appropriate). */
export const WORDS = [
  // tier 1: short (2-4 letters) · tier 2: 5 letters · tier 3: 6+ (long animal words live here)
  { w:'OLLIE',      c:'ollie',    t:2 }, { w:'OTTER',      c:'ollie',    t:2 },
  { w:'PIP',        c:'pip',      t:1 }, { w:'PENGUIN',    c:'pip',      t:3 },
  { w:'SUNNY',      c:'sunny',    t:2 }, { w:'SEAL',       c:'sunny',    t:1 },
  { w:'SHELLY',     c:'shelly',   t:3 }, { w:'TURTLE',     c:'shelly',   t:3 }, { w:'SHELL',      c:'shelly',   t:2 },
  { w:'PINCHY',     c:'pinchy',   t:3 }, { w:'CRAB',       c:'pinchy',   t:1 },
  { w:'DASH',       c:'dash',     t:1 }, { w:'DOLPHIN',    c:'dash',     t:3 },
  { w:'ZIPPY',      c:'zippy',    t:2 }, { w:'ZEBRAFISH',  c:'zippy',    t:3 },
  { w:'BUBBLES',    c:'bubbles',  t:3 }, { w:'AXOLOTL',    c:'bubbles',  t:3 },
  { w:'COCO',       c:'coco',     t:1 }, { w:'SEAHORSE',   c:'coco',     t:3 },
  { w:'SQUIRT',     c:'squirt',   t:3 }, { w:'SQUID',      c:'squirt',   t:2 },
  { w:'LULU',       c:'lulu',     t:1 }, { w:'LOBSTER',    c:'lulu',     t:3 },
  { w:'PERCY',      c:'percy',    t:2 }, { w:'PIRANHA',    c:'percy',    t:3 },
  { w:'SHARKIE',    c:'sharkie',  t:3 }, { w:'SHARK',      c:'sharkie',  t:2 },
  { w:'NOVA',       c:'nova',     t:1 }, { w:'NARWHAL',    c:'nova',     t:3 },
  { w:'OSCAR',      c:'oscar',    t:2 }, { w:'ORCA',       c:'oscar',    t:1 },
  { w:'WADE',       c:'wade',     t:1 }, { w:'WHALESHARK', c:'wade',     t:3 },
  { w:'POLLY',      c:'polly',    t:2 }, { w:'PUFFIN',     c:'polly',    t:3 },
  { w:'HAMMY',      c:'hammy',    t:2 }, { w:'HAMMERHEAD', c:'hammy',    t:3 },
  { w:'BELLA',      c:'bella',    t:2 }, { w:'BELUGA',     c:'bella',    t:3 },
  { w:'ANGIE',      c:'angie',    t:2 }, { w:'ANGELFISH',  c:'angie',    t:3 },
  { w:'TUSK',       c:'tusk',     t:1 }, { w:'WALRUS',     c:'tusk',     t:3 },
  { w:'MO',         c:'mo',       t:1 }, { w:'MANATEE',    c:'mo',       t:3 },
  { w:'GUS',        c:'gus',      t:1 }, { w:'PELICAN',    c:'gus',      t:3 },
  { w:'NUDI',       c:'nudi',     t:1 }, { w:'SLUG',       c:'nudi',     t:1 },
  { w:'ECHO',       c:'echo',     t:1 }, { w:'EEL',        c:'echo',     t:1 },
  { w:'JELLY',      c:'jelly',    t:2 }, { w:'JELLYFISH',  c:'jelly',    t:3 },
  { w:'STELLA',     c:'stella',   t:3 }, { w:'STAR',       c:'stella',   t:1 }, { w:'STARFISH',   c:'stella',   t:3 },
  { w:'FINN',       c:'finn',     t:1 }, { w:'FISH',       c:'finn',     t:1 }, { w:'CLOWNFISH',  c:'finn',     t:3 },
  { w:'PUFF',       c:'puff',     t:1 }, { w:'PUFFER',     c:'puff',     t:3 },
  { w:'HANK',       c:'hank',     t:1 }, { w:'HERMIT',     c:'hank',     t:3 },
  { w:'INKY',       c:'inky',     t:1 }, { w:'OCTOPUS',    c:'inky',     t:3 },
  { w:'MILO',       c:'milo',     t:1 }, { w:'RAY',        c:'milo',     t:1 }, { w:'MANTA',      c:'milo',     t:2 },
  { w:'WALLY',      c:'wally',    t:2 }, { w:'WHALE',      c:'wally',    t:2 },
  { w:'KELP',       c:'kelpie',   t:1 }, { w:'KELPIE',     c:'kelpie',   t:3 }, { w:'SEAWEED',    c:'kelpie',   t:3 },
  { w:'GIGA',       c:'giga',     t:1 }, { w:'GIANT',      c:'giga',     t:2 },
  { w:'HARBOR',     c:'harbor',   t:3 }, { w:'SEALION',    c:'harbor',   t:3 },
  { w:'TANGO',      c:'tango',    t:2 }, { w:'TANG',       c:'tango',    t:1 },
  { w:'BARRIE',     c:'barrie',   t:3 }, { w:'BARRACUDA',  c:'barrie',   t:3 },
  { w:'GULL',       c:'gulliver', t:1 }, { w:'SEAGULL',    c:'gulliver', t:3 }, { w:'GULLIVER',   c:'gulliver', t:3 },
  { w:'IGGY',       c:'iggy',     t:1 }, { w:'IGUANA',     c:'iggy',     t:3 },
  { w:'FLIP',       c:'flip',     t:1 }, { w:'FLOUNDER',   c:'flip',     t:3 },
  { w:'REEF',       c:'reef',     t:1 }, { w:'PARROTFISH', c:'reef',     t:3 },
  { w:'SAL',        c:'sal',      t:1 }, { w:'SALMON',     c:'sal',      t:3 },
  { w:'CORAL',      c:'coral',    t:2 }, { w:'LIONFISH',   c:'coral',    t:3 },
  { w:'MOMO',       c:'momo',     t:1 }, { w:'SUNFISH',    c:'momo',     t:3 },
  { w:'TORO',       c:'toro',     t:1 }, { w:'TUNA',       c:'toro',     t:1 },
];
export const MAX_LEVEL = 10;
export function levelConfig(L){
  L=Math.max(1, Math.min(MAX_LEVEL, L|0));
  return {
    level:L,
    tiers: L===1 ? [1] : L===2 ? [1,1,2] : L<=4 ? [1,2,2] : L<=6 ? [2,2,3] : [2,3,3],
    fillers: Math.min(9, 2 + L),          // extra letter bubbles
    speed: 26 + L*5,                       // px/s drift (scaled by screen)
    ghost: L<=3 ? 'all' : L<=6 ? 'first' : 'none',   // faint letters in the slots
    goal: Math.min(8, 2 + Math.ceil(L/2)), // words in one round to level up
  };
}
/* Pick a word for a round. Prefer the selected character's words in the chosen tier;
 * only fall back to other characters (same tier first) when that character has none left. */
export function chooseWord(words, { tiers, selChar, lastWords=[], rnd=Math.random } = {}){
  const unused=w=>!lastWords.includes(w.w);
  const take=arr=>arr[Math.floor(rnd()*arr.length)];
  const t=(tiers&&tiers.length)? tiers[Math.floor(rnd()*tiers.length)] : null;
  const sel=selChar||'';
  let pool=t!=null ? words.filter(w=>w.t===t && w.c===sel && unused(w)) : [];
  if(!pool.length && t!=null) pool=words.filter(w=>w.t===t && unused(w));
  if(!pool.length && sel) pool=words.filter(w=>w.c===sel && unused(w));
  if(!pool.length) pool=words.filter(unused);
  if(!pool.length) pool=words.slice();
  return take(pool);
}
/* ---- kid-safe blocklist (ROT13 so the list itself is not readable in the source) ---- */
const R13 = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97));
const BLOCK = ['nff','nefr','ohgg','cbb','cbbc','crr','sneg','pens','cvff','fuvg','fug','shpx','shx','spx','qvpx','pbpx','phz','gvg','obbo','frk','fyhg','jubef','ubr','ovgpu','onfgneq','avt','snt','phag','gjng','jnax','wvmm','chff','encr','cbea','ahqr','anmv','jgs','gheq','fpebg','xvyy']
  .map(R13);
export function blockedIn(seq){
  const s=String(seq||'').toLowerCase().replace(/[^a-z]/g,''); const r=[...s].reverse().join('');
  for(const b of BLOCK){ if(s.includes(b) || r.includes(b)) return b; }
  return null;
}
/* all the orders a child could "read" the visible bubbles in */
export function sequencesOf(bubbles){
  const L=b=>b.ch;
  const spawn=bubbles.map(L).join('');
  const byX=[...bubbles].sort((a,b)=>a.x-b.x || a.y-b.y).map(L).join('');
  const byY=[...bubbles].sort((a,b)=>a.y-b.y || a.x-b.x).map(L).join('');
  return [spawn, byX, byY];
}
export function poolIsSafe(bubbles){ return sequencesOf(bubbles).every(s=>!blockedIn(s)); }
const FILL = 'ABCDEFGHIJKLMNOPRSTUVWY';   // no Q/X/Z fillers (hard to read for little kids)
export function fillerLetters(n, rnd=Math.random){ let o=''; for(let i=0;i<n;i++) o+=FILL[Math.floor(rnd()*FILL.length)]; return o; }
