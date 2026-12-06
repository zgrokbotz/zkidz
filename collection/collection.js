/* ZKidz TCG collection (Game Edition).
   Owned ids live on the shared save as S.tcgCards (not S.cards / cardsRound).
   Earning is not wired here — Zokenomics should call grantCard(id). */
const TCG_V = '20261206-5';

/* How to add a Game Edition card:
 *  1. Put a 375×525 webp at art/cards/{id}.webp
 *  2. Add one object to TCG_CARDS below:
 *       { id, char, rarity, name, num, type }
 *     id must match the webp filename (no extension).
 *     char is the friend id (e.g. 'ollie', 'kelpie').
 *     rarity is one of common / rare / shiny / gold (or a new rarity id).
 * That's it. The count (x / N), the scrollable grid, friend chips, and rarity
 * chips all follow this list. No layout or other code changes.
 * If an id is renamed, map the old id in TCG_ID_ALIASES so existing saves keep the card.
 */
export const TCG_CARDS = [
  { id:'ollie-common',          char:'ollie', rarity:'common', name:'Ollie',        num:'001',   type:'SHORE' },
  { id:'ollie-rare',            char:'ollie', rarity:'rare',   name:'Ollie',        num:'001',   type:'SHORE' },
  { id:'ollie-shiny',           char:'ollie', rarity:'shiny',  name:'Ollie',        num:'001',   type:'SHORE' },
  { id:'ollie-iceberg-closeup', char:'ollie', rarity:'gold',   name:'Snowy Ollie',  num:'001-B', type:'SHORE' },
  { id:'hammy-common',          char:'hammy', rarity:'common', name:'Hammy',        num:'033',   type:'OCEAN' },
  { id:'hammy-rare',            char:'hammy', rarity:'rare',   name:'Hammy',        num:'033',   type:'OCEAN' },
  { id:'hammy-shiny',           char:'hammy', rarity:'shiny',  name:'Hammy',        num:'033',   type:'OCEAN' },
  { id:'hammy-beach-closeup',   char:'hammy', rarity:'gold',   name:'Beach Hammy',  num:'033-B', type:'OCEAN' },
  { id:'jelly-common',          char:'jelly', rarity:'common', name:'Jelly',        num:'010',   type:'GLOW'  },
  { id:'jelly-rare',            char:'jelly', rarity:'rare',   name:'Jelly',        num:'010',   type:'GLOW'  },
  { id:'jelly-shiny',           char:'jelly', rarity:'shiny',  name:'Jelly',        num:'010',   type:'GLOW'  },
  { id:'jelly-bubble-closeup',  char:'jelly', rarity:'gold',   name:'Bubble Jelly', num:'010-B', type:'GLOW'  }
];

/* Old Game Edition ids from the first preview → current ids. hammy-beach-closeup is unchanged. */
export const TCG_ID_ALIASES = {
  'ollie-reef-closeup': 'ollie-iceberg-closeup',
  'jelly-sunset-closeup': 'jelly-bubble-closeup'
};

export const TCG_BY_ID = Object.fromEntries(TCG_CARDS.map(c=>[c.id,c]));

export function canonicalCardId(id){
  return TCG_ID_ALIASES[id] || id;
}

export function migrateTcgCards(ids){
  const seen=new Set(); const out=[];
  for(const raw of ids||[]){
    const id=canonicalCardId(raw);
    if(!TCG_BY_ID[id] || seen.has(id)) continue;
    seen.add(id); out.push(id);
  }
  return out;
}

export function cardUrl(id){
  if(typeof window!=='undefined' && window.__CARDS && window.__CARDS[id]) return window.__CARDS[id];
  return `art/cards/${id}.webp?v=${TCG_V}`;
}

const RARITY_ORDER = ['common','rare','shiny','gold'];
const RARITY_LABEL = { common:'COMMON', rare:'RARE', shiny:'SHINY', gold:'GOLD' };
function rarityLabel(r){ return RARITY_LABEL[r] || String(r||'').toUpperCase(); }
function rarityChipLabel(r){ const s=rarityLabel(r); return s.charAt(0)+s.slice(1).toLowerCase(); }

function catalogChars(){
  const seen=new Set(); const out=[];
  for(const c of TCG_CARDS){ if(c.char && !seen.has(c.char)){ seen.add(c.char); out.push(c.char); } }
  return out;
}
function catalogRarities(){
  const present=new Set(TCG_CARDS.map(c=>c.rarity).filter(Boolean));
  const out=RARITY_ORDER.filter(r=>present.has(r));
  for(const r of present){ if(!out.includes(r)) out.push(r); }
  return out;
}

function firstName(cmap, id){
  const n=(cmap&&cmap[id]&&cmap[id].name)||'';
  if(n) return String(n).split(' the ')[0];
  return String(id||'').replace(/(^|[-_])(\w)/g,(_,p,c)=>(p?' ':'')+c.toUpperCase());
}

function bindArtFallback(img, stage){
  if(!img) return;
  img.addEventListener('error', ()=>{
    if(img.dataset.tcgMissing) return;
    img.dataset.tcgMissing='1';
    img.removeAttribute('src');
    img.classList.add('tcg-missing');
    const box=stage||img.closest('.tcg-art, .tcg-zoom-stage');
    if(box){
      box.classList.add('tcg-missing-art');
      if(!box.querySelector('.tcg-q')){
        const q=document.createElement('span');
        q.className='tcg-q'; q.textContent='?'; q.setAttribute('aria-hidden','true');
        box.appendChild(q);
      }
    }
  });
}

let zoomEl=null;
let lastKit=null;

export function closeTcgZoom(){
  const p=document.getElementById('panel');
  if(p) p.classList.remove('tcg-zoomed');
  if(!zoomEl) return false;
  zoomEl.remove(); zoomEl=null;
  return true;
}

function openZoom(card, owned){
  closeTcgZoom();
  if(!owned) return;
  const wrap=document.createElement('div');
  wrap.className='tcg-zoom'+((card.rarity==='shiny'||card.rarity==='gold')?' shiny':'')+(card.rarity==='gold'?' gold':'');
  wrap.setAttribute('role','dialog');
  wrap.setAttribute('aria-label', card.name+' '+rarityLabel(card.rarity));
  wrap.innerHTML=`<button class="tcg-zoom-x" type="button" aria-label="Close">✕</button>
    <div class="tcg-zoom-stage">
      <img class="tcg-zoom-img" alt="${esc(card.name)} ${rarityLabel(card.rarity)}" src="${cardUrl(card.id)}">
      ${(card.rarity==='shiny'||card.rarity==='gold')?'<i class="tcg-shine" aria-hidden="true"></i>':''}
    </div>
    <div class="tcg-zoom-cap"><span class="tcg-rar ${esc(card.rarity)}">${rarityLabel(card.rarity)}</span> ${esc(card.name)} · No. ${esc(card.num)}</div>`;
  wrap.addEventListener('click', ev=>{ if(ev.target===wrap || ev.target.closest('.tcg-zoom-x')){ closeTcgZoom(); } });
  const panel=document.getElementById('panel')||document.body;
  panel.appendChild(wrap);
  panel.classList.add('tcg-zoomed');
  zoomEl=wrap;
  bindArtFallback(wrap.querySelector('.tcg-zoom-img'), wrap.querySelector('.tcg-zoom-stage'));
}

function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

function applyFilter(filter, selChar){
  const rarities=new Set(catalogRarities());
  const chars=new Set(catalogChars());
  return TCG_CARDS.filter(c=>{
    if(!filter || filter==='all') return true;
    if(filter==='friend') return c.char===selChar;
    if(rarities.has(filter)) return c.rarity===filter;
    if(chars.has(filter)) return c.char===filter;
    return true;
  });
}

export function renderCollection(kit){
  lastKit=kit;
  const { root, S, CMAP={}, owned=[], filter='all', onFilter }=kit;
  const own=new Set(owned);
  const sel=S&&S.selChar;
  const list=applyFilter(filter, sel);
  const haveAll=TCG_CARDS.filter(c=>own.has(c.id)).length;
  const haveFilt=list.filter(c=>own.has(c.id)).length;
  const total=TCG_CARDS.length;
  const countLabel = filter==='all'
    ? `${haveAll} / ${total} collected`
    : `${haveFilt} / ${list.length} · ${haveAll} / ${total} collected`;

  const friend=firstName(CMAP, sel);
  const nameEl=document.getElementById('tcgStageName');
  if(nameEl) nameEl.innerHTML=`<b>${esc((CMAP[sel]&&CMAP[sel].name)||friend)}</b>`;

  const chips=[['all','All']];
  for(const id of catalogChars()) chips.push([id, firstName(CMAP, id)]);
  for(const r of catalogRarities()) chips.push([r, rarityChipLabel(r)]);

  root.innerHTML=`<div class="tcg-head"><div class="tcg-count" id="tcgCount">${esc(countLabel)}</div>
    <div class="chips tcg-chips" role="tablist" aria-label="Filter cards">${chips.map(([k,l])=>
      `<button type="button" class="chip${k===filter?' on':''}" data-tcg-filter="${k}" role="tab" aria-selected="${k===filter}">${esc(l)}</button>`
    ).join('')}</div></div>
    <div class="tcg-grid" id="tcgGrid">${list.map(c=>{
      const has=own.has(c.id);
      const lab=rarityLabel(c.rarity);
      return `<button type="button" class="tcg-card ${has?'':'lock'}" data-tcg-id="${c.id}" aria-label="${has?esc(c.name)+' '+lab:'Locked card'}">
        <span class="tcg-rar ${esc(c.rarity)}">${lab}</span>
        <span class="tcg-art"><img ${has?'':'data-'}src="${cardUrl(c.id)}" alt="" loading="eager" decoding="async" draggable="false">${has?'':`<span class="tcg-q">?</span>`}</span>
        <span class="tcg-nm">${has?esc(c.name):'???'}</span>
      </button>`;
    }).join('')||`<div class="tcg-empty">No cards in this filter yet — more friends coming soon!</div>`}</div>`;

  root.querySelectorAll('[data-tcg-filter]').forEach(b=>b.onclick=()=>{ onFilter&&onFilter(b.dataset.tcgFilter); });
  root.querySelectorAll('.tcg-card').forEach(b=>b.onclick=()=>{
    const card=TCG_BY_ID[b.dataset.tcgId]; if(!card) return;
    if(!own.has(card.id)){ kit.toast&&kit.toast('Find this card to unlock it!'); kit.click&&kit.click(); return; }
    kit.click&&kit.click();
    openZoom(card, true);
  });
  root.querySelectorAll('.tcg-art img[src]').forEach(img=>bindArtFallback(img));
}

export function tcgFriendName(CMAP, id){ return firstName(CMAP, id); }
