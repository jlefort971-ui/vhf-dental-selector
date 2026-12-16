/* vhf Dental Selector: recherche globale avec tolérance aux fautes. */
(() => {
  'use strict';
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();
  const distance = (a, b) => {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = next;
    }
    return prev[b.length];
  };
  const root = document.createElement('section');
  root.id = 'globalSearchSection';
  root.innerHTML = `<div class="panel"><h2>🔎 Recherche globale</h2><p class="muted">Recherchez une usineuse, une fraise, une pièce détachée ou une référence. Les petites fautes de frappe sont tolérées.</p><label for="globalSearch">Votre recherche</label><input type="search" id="globalSearch" autocomplete="off" placeholder="Ex. K5+, pince serage, Z100-R2-40"><label for="globalType">Catégorie</label><select id="globalType"><option value="">Tout le catalogue</option><option value="machine">Usineuses</option><option value="tool">Fraises</option><option value="part">Pièces détachées</option></select><p id="globalSearchStatus" class="muted" role="status" aria-live="polite"></p><div id="globalSearchSuggestions" class="actions"></div><div id="globalSearchResults" class="grid"></div></div>`;
  const style = document.createElement('style');
  style.textContent = '#globalSearchSection input,#globalSearchSection select{width:100%;padding:10px;border:1px solid #cbd3df;border-radius:8px}#globalSearchSection .card{margin:0}#globalSearchSuggestions button{border-color:#c8102e;color:#b10c2b}#globalSearchResults{margin-top:14px}';
  document.head.append(style);
  const main = document.querySelector('main');
  if (!main) return;
  main.insertBefore(root, main.firstElementChild?.nextSibling ?? null);
  const input = root.querySelector('#globalSearch');
  const type = root.querySelector('#globalType');
  const status = root.querySelector('#globalSearchStatus');
  const suggestions = root.querySelector('#globalSearchSuggestions');
  const results = root.querySelector('#globalSearchResults');
  let entries = [];
  const add = (kind, data) => {
    const label = kind === 'machine' ? 'Usineuse' : kind === 'tool' ? 'Fraise' : 'Pièce détachée';
    const name = kind === 'machine' ? `vhf ${data.id}` : data.name ?? '';
    const reference = kind === 'machine' ? data.id : data.reference ?? '';
    const details = kind === 'machine'
      ? [data.mode, data.axes, data.formats, data.materials, data.automation, data.power, data.air]
      : [data.category, ...(data.materials ?? []), ...(data.machines ?? []), data.compatibility_status];
    const words = [name, reference, ...details.filter(Boolean)].join(' ');
    entries.push({kind, label, name, reference, details: details.filter(Boolean).join(' · '), norm: normalize(words), terms: normalize(words).split(' ').filter(Boolean), data});
  };
  const score = (entry, query) => {
    const q = normalize(query);
    if (!q) return -1;
    const tokens = q.split(' ').filter(Boolean);
    const ref = normalize(entry.reference);
    const name = normalize(entry.name);
    let total = 0;
    for (const token of tokens) {
      if (ref === token) {total += 120; continue;}
      if (ref.startsWith(token) || name.startsWith(token)) {total += 90; continue;}
      if (entry.norm.includes(token)) {total += 65; continue;}
      const maxEdits = token.length <= 3 ? 0 : token.length <= 6 ? 1 : 2;
      const best = Math.min(...entry.terms.map(word => distance(token, word)), 99);
      if (best <= maxEdits) total += 42 - best * 8;
      else return -1;
    }
    return total;
  };
  const show = () => {
    const q = input.value.trim();
    suggestions.replaceChildren(); results.replaceChildren();
    if (!q) {status.textContent = `${entries.length} éléments disponibles. Saisissez un terme pour commencer.`;return;}
    const ranked = entries.filter(e => !type.value || e.kind === type.value).map(e => ({...e, rank:score(e,q)})).filter(e => e.rank >= 0).sort((a,b) => b.rank-a.rank || a.name.localeCompare(b.name,'fr')).slice(0,30);
    status.textContent = ranked.length ? `${ranked.length} résultat(s) affiché(s)${ranked.length === 30 ? ' (maximum 30)' : ''}.` : 'Aucun résultat proche. Essayez une autre référence ou un terme plus court.';
    const nq = normalize(q);
    const corrected = ranked.filter(e => !e.norm.includes(nq)).slice(0,3);
    if (corrected.length) {
      suggestions.append(document.createTextNode('Suggestions proches : '));
      corrected.forEach(e => {const b=document.createElement('button');b.type='button';b.textContent=e.reference || e.name;b.addEventListener('click',()=>{input.value=e.reference || e.name;show()});suggestions.append(b)});
    }
    ranked.forEach(e => {
      const card=document.createElement('article');card.className='card';
      const h=document.createElement('h3');h.textContent=e.name;
      const label=document.createElement('p');label.className='muted';label.textContent=e.label;
      const ref=document.createElement('p');ref.textContent='Référence : '+e.reference;
      const info=document.createElement('p');info.className='muted';info.textContent=e.details || 'Informations complémentaires non renseignées';
      card.append(h,label,ref,info);results.append(card);
    });
  };
  input.addEventListener('input',show);
  type.addEventListener('change',show);
  Promise.all(['machines.json','tools.json','parts.json'].map(file => fetch('./'+file+'?search=28',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(file);return r.json()})))
    .then(([machines,tools,parts])=>{
      machines.forEach(m=>add('machine',m));
      (tools.items ?? []).forEach(t=>add('tool',t));
      (parts.items ?? []).forEach(p=>add('part',p));
      show();
    }).catch(()=>{status.textContent='Impossible de charger le catalogue. Vérifiez machines.json, tools.json et parts.json.'});
})();
