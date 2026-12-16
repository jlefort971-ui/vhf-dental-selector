const $ = s => document.querySelector(s);
const make = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
let machines = [], parts = [], tools = [];
const compared = new Set();
const materials = ['Zircone','Disilicate de lithium (type e.max)','Céramiques feldspathiques et hybrides','PMMA','Métaux et alliages (usinage)','Chrome-Cobalt (Cr-Co)','Titane','Frittage laser (hors usinage vhf)'];
materials.forEach((m,i) => {
  const l=make('label',undefined,'check'), c=make('input');
  c.type='checkbox'; c.value=i; c.className='mat';
  c.addEventListener('change',render);
  l.append(c,document.createTextNode(m)); $('#materials').append(l);
});
function description(m) {
  const c=make('article',undefined,'card');
  c.append(make('h3','vhf '+m.id),make('p','Usinage : '+(m.mode||'Non renseigné')),make('p','Axes : '+(m.axes||'Non renseignés')),make('p','Capacité / formats : '+(m.formats||'Non renseignés')),make('p','Nombre d’outils : '+(m.tools||'Non renseigné')),make('p','Automatisation : '+(m.automation||'Non renseignée')),make('p','Matériaux : '+(m.materials||'Non renseignés')),make('p','Puissance de broche : '+(m.power||'Non renseignée')),make('p','Air comprimé : '+(m.air||'Non renseigné'),'muted'));
  const b=make('button',compared.has(m.id)?'Retirer du comparateur':'Comparer');
  b.addEventListener('click',()=>{
    if(compared.has(m.id)) compared.delete(m.id);
    else if(compared.size<3) compared.add(m.id);
    else return alert('Maximum 3 machines');
    render();
  }); c.append(b); return c;
}
function matches(m,i) {
  const t=String(m.materials||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const checks=[()=>t.includes('zircone'),()=>t.includes('vitroceramique')||t.includes('disilicate'),()=>t.includes('composite')||t.includes('hybride')||t.includes('feldspath'),()=>t.includes('pmma'),()=>t.includes('cocr')||t.includes('co-cr')||t.includes('titane'),()=>t.includes('cocr')||t.includes('co-cr'),()=>t.includes('titane'),()=>false];
  return checks[i] ? checks[i]() : false;
}
function render() {
  const wanted=[...document.querySelectorAll('.mat:checked')].map(x=>+x.value),r=$('#results');
  r.replaceChildren();
  if(wanted.includes(7)) r.append(make('p','Le frittage laser n’est pas une fonction de ces usineuses.','warning'));
  const relevant=wanted.filter(x=>x!==7);
  if(!relevant.length) r.append(make('p','Cochez au moins un matériau usinable.'));
  else {
    const ranked=machines.filter(m=>m.id!=='E3').map(m=>{
      const covered=relevant.filter(i=>matches(m,i)).length;
      const format=$('#format').value.toLowerCase();
      const score=covered*100+(format&&String(m.formats||'').toLowerCase().includes(format)?10:0)+($('#auto').checked&&String(m.automation||'').toLowerCase().includes('blocs')?15:0)+($('#practice').value==='cabinet'&&['E4','Z4'].includes(m.id)?15:0);
      return {m,covered,score};
    }).sort((a,b)=>Number(b.covered===relevant.length)-Number(a.covered===relevant.length)||b.score-a.score);
    if(!ranked.length||ranked[0].covered<relevant.length) r.append(make('p','Aucune machine ne couvre avec certitude tous les matériaux sélectionnés.','warning'));
    ranked.slice(0,4).forEach((x,i)=>{if(i===0)r.append(make('h3','Première orientation'));r.append(description(x.m));});
  }
  $('#catalogCards').replaceChildren(...machines.map(description));
  $('#compareCards').replaceChildren(...machines.filter(m=>compared.has(m.id)).map(description));
}
function renderParts() {
  const m=$('#partMachine').value,q=$('#partSearch').value.toLowerCase();
  const filtered=parts.filter(p=>(!m||(p.machines||[]).includes(m))&&[p.name,p.reference,p.category].filter(Boolean).join(' ').toLowerCase().includes(q));
  $('#partCards').replaceChildren(...filtered.map(p=>{
    const c=make('article',undefined,'card');
    c.append(make('h3',p.name||'Pièce'),make('p','Référence : '+(p.reference||'Non renseignée')),make('p','Machines : '+((p.machines||[]).join(', ')||'À confirmer'),'muted'));
    return c;
  }));
}
function renderTools() {
  const q=$('#toolSearch').value.toLowerCase().trim();
  const filtered=tools.filter(t=>[t.name,t.reference,t.henry_schein_reference,...(t.materials||[]),...(t.machines||[])].filter(Boolean).join(' ').toLowerCase().includes(q));
  $('#toolCards').replaceChildren(...filtered.map(t=>{
    const c=make('article',undefined,'card');
    c.append(make('h3',t.name||'Fraise'),make('p','Référence vhf : '+(t.reference||'Non renseignée')),make('p','Référence Henry Schein : '+(t.henry_schein_reference||'Non renseignée')),make('p','Matériaux : '+((t.materials||[]).join(', ')||'Non renseignés'),'muted'),make('p','Machines : '+((t.machines||[]).join(', ')||'Compatibilité à confirmer'),'muted'));
    return c;
  }));
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));
  ['selector','catalogue','comparateur','fraises','pieces'].forEach(id=>$('#'+id).classList.toggle('hidden',id!==b.dataset.tab));
}));
['practice','format','auto'].forEach(id=>$('#'+id).addEventListener('change',render));
$('#print').addEventListener('click',()=>window.print());
$('#partSearch').addEventListener('input',renderParts);
$('#toolSearch').addEventListener('input',renderTools);
function serialRefresh() {
  const m=$('#partMachine').value;
  $('#serial').disabled=!m;
  try {$('#serial').value=m?(localStorage.getItem('vhf-serial-'+m)||''):'';}catch(e){$('#serial').value='';}
  $('#serialStatus').textContent=m?'Enregistrement local uniquement ; compatibilité non garantie.':'Sélectionnez un modèle pour associer un numéro de série.';
  renderParts();
}
$('#partMachine').addEventListener('change',serialRefresh);
$('#saveSerial').addEventListener('click',()=>{
  const m=$('#partMachine').value;if(!m)return;
  try {const v=$('#serial').value.trim();if(v)localStorage.setItem('vhf-serial-'+m,v);else localStorage.removeItem('vhf-serial-'+m);$('#serialStatus').textContent='Enregistré sur cet appareil.';}
  catch(e){$('#serialStatus').textContent='Enregistrement local indisponible.';}
});
$('#clearSerial').addEventListener('click',()=>{
  const m=$('#partMachine').value;
  try {if(m)localStorage.removeItem('vhf-serial-'+m);}catch(e){}
  serialRefresh();
});
Promise.all(['machines.json','parts.json','tools.json'].map(f=>fetch('./'+f+'?v=29',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error(f);return r.json();})))
.then(([m,p,t])=>{
  machines=Array.isArray(m)?m:(m.items||[]);
  parts=Array.isArray(p)?p:(p.items||[]);
  tools=Array.isArray(t)?t:(t.items||[]);
  machines.forEach(x=>{const o=make('option',x.id);o.value=x.id;$('#partMachine').append(o);});
  render();serialRefresh();renderTools();
}).catch(err=>{
  console.error('Chargement des catalogues impossible',err);
  $('#results').textContent='Données indisponibles. Vérifiez machines.json, parts.json et tools.json.';
  $('#toolCards').textContent='Catalogue indisponible.';
  $('#partCards').textContent='Catalogue indisponible.';
});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
