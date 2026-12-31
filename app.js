/* =================================================================
   vhf Dental Selector — V3.1 — Logique de l'application
   -----------------------------------------------------------------
   Sommaire :
     1.  Constantes et réglages
     2.  État de l'application (données + préférences)
     3.  Petits outils (helpers)
     4.  Icônes SVG
     5.  Recherche tolérante aux fautes (fuzzy)
     6.  Navigation : vues, menu push drawer, thème
     7.  Favoris, comparateur, liste de commande
     8.  Composants de carte (machine, fraise, pièce)
     9.  Vue Tableau de bord
     10. Vue Sélecteur
     11. Vue Usineuses
     12. Vue Comparateur
     13. Vue Fraises
     14. Vue Pièces détachées
     15. Vue Favoris
     16. Vue Liste de commande
     17. Palette de recherche (Ctrl + K)
     18. Fenêtre d'installation (écran d'accueil du smartphone)
     19. Chargement des données et démarrage
   ================================================================= */

'use strict';


/* =================================================================
   1. CONSTANTES ET RÉGLAGES
   ================================================================= */

// Clés utilisées pour enregistrer les données dans le navigateur (localStorage)
const STORAGE = {
  favorites: 'vhf3-favorites',
  compare: 'vhf3-compare',
  cart: 'vhf3-cart',
  cartInfo: 'vhf3-cart-info',
  theme: 'vhf3-theme',
  drawer: 'vhf3-drawer',
  installPopup: 'vhf3-install-popup',
  serialPrefix: 'vhf-serial-'   // même clé qu'en V2 : les numéros déjà saisis sont conservés
};

// Nombre maximum de machines dans le comparateur
const MAX_COMPARE = 3;

// Largeur d'écran au-dessus de laquelle le menu reste ouvert par défaut
const DESKTOP_WIDTH = 1024;

// Titres affichés dans la barre du haut pour chaque vue
const VIEW_TITLES = {
  dashboard: 'Tableau de bord',
  selector: 'Sélecteur',
  catalogue: 'Usineuses',
  comparateur: 'Comparateur',
  fraises: 'Fraises',
  pieces: 'Pièces détachées',
  favoris: 'Favoris',
  liste: 'Liste de commande'
};

// Matériaux proposés dans le sélecteur.
// "keywords" = mots recherchés dans la liste des matériaux de chaque machine.
const MATERIALS = [
  { id: 'zircone',    label: 'Zircone',                               keywords: ['zircone'] },
  { id: 'disilicate', label: 'Disilicate de lithium (type e.max)',    keywords: ['vitroceramique', 'disilicate'] },
  { id: 'hybride',    label: 'Céramiques feldspathiques et hybrides', keywords: ['composite', 'hybride', 'feldspath'] },
  { id: 'pmma',       label: 'PMMA',                                  keywords: ['pmma'] },
  { id: 'metaux',     label: 'Métaux et alliages (usinage)',          keywords: ['cocr', 'titane'] },
  { id: 'cocr',       label: 'Chrome-Cobalt (Cr-Co)',                 keywords: ['cocr'] },
  { id: 'titane',     label: 'Titane',                                keywords: ['titane'] },
  { id: 'laser',      label: 'Frittage laser (hors usinage vhf)',     keywords: [], notMachinable: true }
];

// Caractéristiques des machines affichées sur les fiches et dans le comparateur
const MACHINE_SPECS = [
  { key: 'mode',       label: 'Usinage' },
  { key: 'axes',       label: 'Axes' },
  { key: 'formats',    label: 'Capacité / formats' },
  { key: 'tools',      label: 'Nombre d’outils' },
  { key: 'automation', label: 'Automatisation' },
  { key: 'materials',  label: 'Matériaux' },
  { key: 'power',      label: 'Puissance de broche' },
  { key: 'air',        label: 'Air comprimé' },
  { key: 'dimensions', label: 'Dimensions (L × P × H)' },
  { key: 'weight',     label: 'Poids' }
];

// Libellés des 3 types d'éléments du catalogue
const KIND_LABELS = {
  machine: 'Usineuse',
  tool: 'Fraise',
  part: 'Pièce détachée'
};


/* =================================================================
   2. ÉTAT DE L'APPLICATION
   ================================================================= */

const state = {
  // Données chargées depuis les fichiers JSON
  machines: [],
  tools: [],
  parts: [],

  // Préférences enregistrées dans le navigateur
  favorites: new Set(readStorage(STORAGE.favorites, [])),
  compare: new Set(readStorage(STORAGE.compare, [])),
  cart: readStorage(STORAGE.cart, []),           // tableau de { key, qty }

  // Réglages du sélecteur
  selector: {
    practice: 'labo',
    format: '',
    auto: false,
    materials: new Set()
  },

  // Filtres des autres vues
  catalogueFilter: 'all',
  diffOnly: false,
  toolFilters: { query: '', material: '', diameter: '', length: '' },
  partFilters: { machine: '', query: '' },
  paletteType: '',

  // Index de recherche (construit après le chargement)
  searchIndex: [],
  currentView: 'dashboard'
};


/* =================================================================
   3. PETITS OUTILS (HELPERS)
   ================================================================= */

// Raccourcis pour sélectionner des éléments
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

/**
 * Crée un élément HTML.
 * Exemple : el('p', { class: 'muted', text: 'Bonjour' })
 * Le texte est toujours inséré avec textContent (aucun risque d'injection HTML).
 */
function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);

  if (options.class) node.className = options.class;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.title) node.title = options.title;

  // Attributs HTML supplémentaires
  for (const [name, value] of Object.entries(options.attrs || {})) {
    node.setAttribute(name, value);
  }

  // Écouteurs d'événements : { click: fonction }
  for (const [event, handler] of Object.entries(options.on || {})) {
    node.addEventListener(event, handler);
  }

  // Enfants : éléments ou textes
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }

  return node;
}

// Lit une valeur JSON dans le navigateur (avec valeur par défaut si absente ou illisible)
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

// Enregistre une valeur JSON dans le navigateur
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    toast('Enregistrement local indisponible sur ce navigateur.');
  }
}

// Met un texte en minuscules sans accents ni ponctuation : "Vitrocéramique" → "vitroceramique"
function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

// Liste des matériaux d'une machine sous forme de texte (accepte tableau ou texte)
function machineMaterials(machine) {
  return Array.isArray(machine.materials) ? machine.materials.join(', ') : String(machine.materials || '');
}

// Valeur affichable d'une caractéristique de machine
function specValue(machine, key) {
  const value = key === 'materials' ? machineMaterials(machine) : machine[key];
  return value ? String(value) : 'Non renseigné';
}

// Affiche une notification en bas de l'écran pendant 2,5 secondes
let toastTimer = null;
function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('is-visible'), 2500);
}

// Copie un texte dans le presse-papiers
async function copyText(text, message = 'Copié dans le presse-papiers') {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch (error) {
    toast('Copie impossible : sélectionnez le texte manuellement.');
  }
}

// Fait télécharger un fichier généré dans le navigateur
function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = el('a', { attrs: { href: url, download: filename } });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Retrouve un élément du catalogue à partir de sa clé "type:référence"
function findItem(key) {
  const separator = key.indexOf(':');
  const kind = key.slice(0, separator);
  const id = key.slice(separator + 1);

  if (kind === 'machine') {
    const data = state.machines.find(machine => machine.id === id);
    return data ? { kind, key, data, title: 'vhf ' + data.id, reference: data.id } : null;
  }

  if (kind === 'tool') {
    const data = state.tools.find(tool => tool.reference === id);
    return data ? { kind, key, data, title: data.name || 'Fraise', reference: data.reference } : null;
  }

  if (kind === 'part') {
    const data = state.parts.find(part => part.reference === id);
    return data ? { kind, key, data, title: data.name || 'Pièce', reference: data.reference } : null;
  }

  return null;
}

// Clés uniques de chaque élément
const machineKey = machine => 'machine:' + machine.id;
const toolKey = tool => 'tool:' + tool.reference;
const partKey = part => 'part:' + part.reference;

// Message "aucun résultat"
function emptyState(message) {
  return el('div', { class: 'empty', text: message });
}


/* =================================================================
   4. ICÔNES SVG
   Chaque icône est un tracé simple (style "ligne") de 24 × 24.
   ================================================================= */

const ICON_PATHS = {
  home:     '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  sparkles: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  cpu:      '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M19 9h3M19 15h3M2 9h3M2 15h3"/>',
  columns:  '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
  drill:    '<path d="M9 3h6v5l-1 2h-4L9 8z"/><path d="M10 10l1 11h2l1-11"/><path d="M10.5 13.5l3-1M10.7 16.5l2.8-1"/>',
  wrench:   '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  star:     '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  list:     '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  search:   '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  menu:     '<path d="M4 6h16M4 12h16M4 18h16"/>',
  moon:     '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  copy:     '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  plus:     '<path d="M12 5v14M5 12h14"/>',
  check:    '<path d="m5 12 5 5L20 7"/>',
  close:    '<path d="M6 6l12 12M18 6 6 18"/>',
  trash:    '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  share:    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  printer:  '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  arrow:    '<path d="M5 12h14M13 6l6 6-6 6"/>',
  iosShare: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
  addSquare:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>'
};

// Retourne le code SVG d'une icône
function iconSvg(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + (ICON_PATHS[name] || '')
    + '</svg>';
}

// Crée un <span class="icon"> contenant l'icône demandée
function icon(name) {
  const span = el('span', { class: 'icon' });
  span.innerHTML = iconSvg(name);   // contenu constant, défini ci-dessus
  return span;
}

// Remplit tous les <span data-icon="..."> présents dans le HTML
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(span => {
    span.innerHTML = iconSvg(span.dataset.icon);
  });
}


/* =================================================================
   5. RECHERCHE TOLÉRANTE AUX FAUTES (FUZZY)
   Reprise et nettoyage de l'ancien search.js.
   ================================================================= */

// Distance de Levenshtein : nombre de lettres à changer pour passer de a à b
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,        // insertion
        previous[j] + 1,           // suppression
        previous[j - 1] + cost     // remplacement
      );
    }
    previous = current;
  }

  return previous[b.length];
}

// Construit l'index de recherche avec toutes les machines, fraises et pièces
function buildSearchIndex() {
  const entries = [];

  const add = (kind, key, title, reference, details) => {
    const text = normalize([title, reference, ...details].join(' '));
    entries.push({
      kind,
      key,
      title,
      reference,
      details: details.filter(Boolean).join(' · '),
      text,
      words: text.split(' ').filter(Boolean)
    });
  };

  state.machines.forEach(m => add('machine', machineKey(m), 'vhf ' + m.id, m.id,
    [m.mode, m.axes, m.formats, machineMaterials(m), m.automation, m.power].filter(Boolean)));

  state.tools.forEach(t => add('tool', toolKey(t), t.name || 'Fraise', t.reference,
    [t.henry_schein_reference, diamondLabel(t.reference) === 'Diamantée' && 'Diamantée', ...(t.materials || []), ...(t.machines || [])].filter(Boolean)));

  state.parts.forEach(p => add('part', partKey(p), p.name || 'Pièce', p.reference,
    [p.category, ...(p.machines || [])].filter(Boolean)));

  state.searchIndex = entries;
}

// Donne un score à une entrée pour une recherche (−1 = ne correspond pas)
function scoreEntry(entry, query) {
  const tokens = normalize(query).split(' ').filter(Boolean);
  if (!tokens.length) return -1;

  const reference = normalize(entry.reference);
  const title = normalize(entry.title);
  let total = 0;

  for (const token of tokens) {
    // Référence exacte : meilleur score
    if (reference === token) { total += 120; continue; }

    // Début de référence ou de nom
    if (reference.startsWith(token) || title.startsWith(token)) { total += 90; continue; }

    // Mot contenu quelque part
    if (entry.text.includes(token)) { total += 65; continue; }

    // Sinon : on tolère 0, 1 ou 2 fautes selon la longueur du mot
    const allowedErrors = token.length <= 3 ? 0 : token.length <= 6 ? 1 : 2;
    const best = Math.min(99, ...entry.words.map(word => editDistance(token, word)));
    if (best > allowedErrors) return -1;
    total += 42 - best * 8;
  }

  return total;
}

// Recherche dans tout le catalogue
function search(query, kind = '', limit = 30) {
  return state.searchIndex
    .filter(entry => !kind || entry.kind === kind)
    .map(entry => ({ ...entry, rank: scoreEntry(entry, query) }))
    .filter(entry => entry.rank >= 0)
    .sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title, 'fr'))
    .slice(0, limit);
}


/* =================================================================
   6. NAVIGATION : VUES, MENU PUSH DRAWER, THÈME
   ================================================================= */

// Affiche une vue et cache les autres
function showView(name, { updateHash = true } = {}) {
  if (!VIEW_TITLES[name]) name = 'dashboard';
  state.currentView = name;

  // Section visible
  $$('.view').forEach(section => {
    section.classList.toggle('is-active', section.id === 'view-' + name);
  });

  // Lien actif dans le menu
  $$('.nav-item').forEach(item => {
    item.classList.toggle('is-active', item.dataset.view === name);
  });

  // Titre et onglet du navigateur
  $('#viewTitle').textContent = VIEW_TITLES[name];
  document.title = VIEW_TITLES[name] + ' · vhf Dental Selector';

  // Adresse de la page (permet le bouton "retour" du navigateur)
  if (updateHash && location.hash.slice(1).split('?')[0] !== name) {
    history.pushState(null, '', '#' + name);
  }

  // Sur mobile, on referme le menu après un choix
  if (window.innerWidth < DESKTOP_WIDTH) setDrawer(false);

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Ouvre ou ferme le menu latéral (la page se pousse grâce au CSS)
function setDrawer(open, { remember = false } = {}) {
  document.body.classList.toggle('drawer-open', open);
  $('#drawerToggle').setAttribute('aria-expanded', String(open));
  $('#scrim').hidden = !open || window.innerWidth >= DESKTOP_WIDTH;

  // On ne mémorise l'état que sur grand écran, et seulement sur action de l'utilisateur
  if (remember && window.innerWidth >= DESKTOP_WIDTH) writeStorage(STORAGE.drawer, open);
}

function toggleDrawer() {
  setDrawer(!document.body.classList.contains('drawer-open'), { remember: true });
}

// Applique le thème clair ou sombre
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('#themeLabel').textContent = theme === 'dark' ? 'Mode clair' : 'Mode sombre';
  $('#themeToggle .icon').innerHTML = iconSvg(theme === 'dark' ? 'sun' : 'moon');
  $('meta[name="theme-color"]').content = theme === 'dark' ? '#090d1a' : '#c8102e';
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  writeStorage(STORAGE.theme, next);
  applyTheme(next);
}

// Thème de départ : choix enregistré, sinon réglage du système
function initialTheme() {
  const saved = readStorage(STORAGE.theme, null);
  if (saved) return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Active un bouton dans un groupe "segmented" et renvoie sa valeur
function setSegmented(groupSelector, value) {
  $$(groupSelector + ' button').forEach(button => {
    button.classList.toggle('is-active', button.dataset.value === value);
  });
}

// Branche un groupe "segmented" sur une fonction appelée au clic
function bindSegmented(groupSelector, onChange) {
  $$(groupSelector + ' button').forEach(button => {
    button.addEventListener('click', () => {
      setSegmented(groupSelector, button.dataset.value);
      onChange(button.dataset.value);
    });
  });
}


/* =================================================================
   7. FAVORIS, COMPARATEUR, LISTE DE COMMANDE
   ================================================================= */

// --- Favoris ---
function toggleFavorite(key) {
  if (state.favorites.has(key)) {
    state.favorites.delete(key);
    toast('Retiré des favoris');
  } else {
    state.favorites.add(key);
    toast('Ajouté aux favoris');
  }
  writeStorage(STORAGE.favorites, [...state.favorites]);
  renderAll();
}

// --- Comparateur ---
function toggleCompare(machineId) {
  if (state.compare.has(machineId)) {
    state.compare.delete(machineId);
  } else if (state.compare.size >= MAX_COMPARE) {
    toast('Maximum ' + MAX_COMPARE + ' machines dans le comparateur');
    return;
  } else {
    state.compare.add(machineId);
    toast('vhf ' + machineId + ' ajoutée au comparateur');
  }
  writeStorage(STORAGE.compare, [...state.compare]);
  renderAll();
}

// --- Liste de commande ---
function cartLine(key) {
  return state.cart.find(line => line.key === key);
}

function addToCart(key, qty = 1) {
  const line = cartLine(key);
  if (line) {
    line.qty += qty;
  } else {
    state.cart.push({ key, qty });
  }
  saveCart();
  toast('Ajouté à la liste de commande');
}

function setCartQty(key, qty) {
  const line = cartLine(key);
  if (!line) return;
  line.qty = Math.max(1, Math.min(999, Math.round(qty) || 1));
  saveCart();
}

function removeFromCart(key) {
  state.cart = state.cart.filter(line => line.key !== key);
  saveCart();
}

function saveCart() {
  writeStorage(STORAGE.cart, state.cart);
  renderAll();
}

// Met à jour les petits compteurs du menu
function updateBadges() {
  const counters = {
    '#badgeCompare': state.compare.size,
    '#badgeFav': state.favorites.size,
    '#badgeCart': state.cart.reduce((sum, line) => sum + line.qty, 0)
  };
  for (const [selector, count] of Object.entries(counters)) {
    const badge = $(selector);
    badge.textContent = count;
    badge.toggleAttribute('data-zero', count === 0);
  }
}


/* =================================================================
   8. COMPOSANTS DE CARTE
   ================================================================= */

// Bouton étoile (favori)
function favoriteButton(key) {
  const isOn = state.favorites.has(key);
  const button = el('button', {
    class: 'fav-btn' + (isOn ? ' is-on' : ''),
    title: isOn ? 'Retirer des favoris' : 'Ajouter aux favoris',
    attrs: { 'aria-pressed': String(isOn) },
    on: { click: () => toggleFavorite(key) }
  });
  button.innerHTML = iconSvg('star');
  return button;
}

// Référence + bouton "copier"
function referenceLine(label, value) {
  if (!value) return el('p', { class: 'muted small', text: label + ' : non renseignée' });

  const copy = el('button', {
    class: 'copy-btn',
    title: 'Copier la référence',
    on: { click: () => copyText(value, 'Référence ' + value + ' copiée') }
  });
  copy.innerHTML = iconSvg('copy');

  return el('div', { class: 'small' }, [
    el('span', { class: 'muted', text: label + ' : ' }),
    el('span', { class: 'ref' }, [value, copy])
  ]);
}

// Liste d'étiquettes
function tagList(values, neutral = false) {
  return el('div', { class: 'tag-list' },
    values.map(value => el('span', { class: 'tag' + (neutral ? ' tag--neutral' : ''), text: value })));
}

// Bouton "Ajouter à la liste"
function cartButton(key) {
  const inCart = cartLine(key);
  return el('button', {
    class: 'btn btn--sm ' + (inCart ? 'is-on' : 'btn--ghost'),
    on: { click: () => addToCart(key) }
  }, [icon(inCart ? 'check' : 'plus'), inCart ? 'Dans la liste (' + inCart.qty + ')' : 'Ajouter à la liste']);
}

// Lien vers le site du fabricant
const VHF_SITE = 'https://www.vhf.com/fr/';

function vhfLink(path, label = 'Site du fabricant') {
  return el('a', {
    class: 'btn btn--sm btn--ghost',
    attrs: { href: VHF_SITE + path, target: '_blank', rel: 'noopener noreferrer' }
  }, [icon('arrow'), label]);
}

// --- Photo d'une usineuse ---
// Fichier attendu : photos/E4.webp, photos/K5-plus.webp (le + devient -plus)
// Si la photo n'existe pas, le cadre disparaît.
function machinePhoto(machine) {
  const file = 'photos/' + machine.id.replace('+', '-plus') + '.webp';
  const box = el('button', {
    class: 'photo',
    attrs: { type: 'button', 'aria-label': 'Agrandir et voir les dimensions de la vhf ' + machine.id },
    on: { click: () => openMachineZoom(machine, file) }
  });

  box.append(el('img', {
    attrs: { src: file, alt: 'Usineuse vhf ' + machine.id },
    on: { error: () => box.remove() }
  }));

  return box;
}

// --- Schéma d'une fraise, à l'échelle (1 mm = 5 unités de dessin) ---

// Couleur de la bague selon la première lettre de la référence (catalogue vhf, « base color »)
const RING_COLORS = {
  P: '#3c9a4a',   // PMMA / cire : vert
  Z: '#45a5e0',   // zircone sans diamant : bleu clair
  C: '#ffdf43',   // composite : jaune
  M: '#d8403d',   // métal : rouge
  U: '#000000',   // universelle : noir
  G: '#ffffff'    // vitrocéramique : blanc
};

function ringColor(reference) {
  if (/^Z.*D-/.test(reference)) return '#1f57a8';      // zircone diamantée : bleu foncé
  return RING_COLORS[reference[0]] || null;
}

// Fraise zircone : diamantée ou non ? Un D dans la référence (Z100-R2D-35) = revêtement diamant.
// Rien pour les autres matériaux.
function diamondLabel(reference) {
  if (!/^Z/.test(reference)) return '';
  return /D-/.test(reference) ? 'Diamantée' : 'Non diamantée';
}

// Compteur : chaque dessin a besoin d'un identifiant unique pour son dégradé
let drawingCount = 0;

// Dessin d'une fraise. Avec les cotes : D1, D2, L1 à L4, placées comme dans le catalogue vhf.
function toolSvg(tool, withDimensions = false) {
  const diameter = Number(tool.diameter_mm);
  const length = Number(tool.length_mm);
  if (!diameter || !length) return '';

  // Positions principales du dessin
  const middle = 20;                               // axe horizontal de la fraise
  const radius = diameter * 2.5;                   // demi-diamètre de la partie coupante
  const shank = tool.shank_mm * 2.5;               // demi-diamètre de la queue
  const end = 6 + length * 5;                      // pointe
  const cutStart = end - tool.cutting_mm * 5;      // début de la partie coupante
  const neckStart = end - (tool.undercut_mm || tool.cutting_mm) * 5;   // début du dégagement
  const coneStart = neckStart - 14;                // début du cône
  const ringEnd = 6 + (tool.ring_mm || 14) * 5;    // bague (position non donnée pour l'E3 : 14 mm)
  const top = middle - radius;
  const bottom = middle + radius;

  // Forme du bout, lue dans la référence : R = rond, F = plat, T = torique
  const shape = (String(tool.reference).split('-')[1] || 'R')[0];
  const corner = Math.min({ F: 0, T: radius * .4 }[shape] ?? radius, end - cutStart);

  // Rainures de coupe
  let flutes = '';
  for (let x = cutStart + 1; x < end - radius - 2; x += Math.max(4, radius * 1.5)) {
    flutes += `M${x} ${bottom}L${x + radius * 1.1} ${top}`;
  }

  const ring = ringColor(String(tool.reference));
  const steel = 'steel-' + (++drawingCount);

  // Cotes : la taille du texte suit la largeur, pour rester lisible sur téléphone
  let dimensions = '';
  let viewBox = '0 0 316 40';
  if (withDimensions) {
    const size = (end + 60) / 26;
    const lines = [];
    const texts = [];
    const text = (x, y, label, anchor = 'middle') =>
      texts.push(`<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`);
    // Cote horizontale entre a et b, à la hauteur y
    const across = (a, b, y, label, from) => {
      lines.push(`M${a} ${from}V${y + Math.sign(y - from) * 3}M${b} ${from}V${y + Math.sign(y - from) * 3}M${a} ${y}H${b}`);
      lines.push(`M${a - 1.5} ${y + 1.5}l3-3M${b - 1.5} ${y + 1.5}l3-3`);
      if (b - a > size * 4) text((a + b) / 2, y - 4, label);
      else text(a - 3, y + size * .35, label, 'end');      // cote trop courte : texte à gauche
    };
    across(6, end, -18 - size, 'L1 ' + length, 11);
    across(cutStart, end, -8, 'L2 ' + tool.cutting_mm, top - 1);
    if (tool.undercut_mm) across(neckStart, end, 40 + size, 'L3 ' + tool.undercut_mm, bottom + 1);
    if (tool.ring_mm) across(6, ringEnd, 40 + size, 'L4 ' + tool.ring_mm, 29);
    lines.push(`M3 ${middle - shank}H-3M3 ${middle + shank}H-3M0 ${middle - shank}V${middle + shank}`);
    lines.push(`M${end + 3} ${top}h6M${end + 3} ${bottom}h6M${end + 6} ${top}V${bottom}`);
    text(-5, middle + size * .35, 'D2 ' + tool.shank_mm, 'end');
    text(end + 11, middle + size * .35, 'D1 ' + diameter, 'start');
    dimensions = `<path d="${lines.join('')}" stroke="currentColor" stroke-width=".7" fill="none"/>
      <g fill="currentColor" font-size="${size}" font-weight="600">${texts.join('')}</g>`;
    viewBox = `${-10 - size * 3} ${-24 - size * 2} ${end + 25 + size * 6.4} ${72 + size * 3}`;
  }

  // Le dessin ne contient que des nombres et des couleurs calculés ci-dessus
  return `
    <svg viewBox="${viewBox}" role="img" aria-label="Schéma à l’échelle, diamètre ${diameter} mm, longueur ${length} mm">
      <defs>
        <linearGradient id="${steel}" x2="0" y2="1">
          <stop stop-color="#8a96a5"/>
          <stop offset=".3" stop-color="#f3f6f9"/>
          <stop offset=".6" stop-color="#a5b0bd"/>
          <stop offset="1" stop-color="#5f6b79"/>
        </linearGradient>
      </defs>
      <rect x="6" y="${middle - shank}" width="${coneStart - 6}" height="${shank * 2}" rx="2" fill="url(#${steel})"/>
      <path d="M${coneStart} ${middle - shank}L${neckStart} ${top}H${cutStart}V${bottom}H${neckStart}L${coneStart} ${middle + shank}z" fill="url(#${steel})"/>
      ${ring ? `<rect x="${ringEnd - 9}" y="9" width="9" height="22" rx="3" fill="${ring}" stroke="#7d8794"/>` : ''}
      <path d="M${cutStart} ${top}H${end - corner}Q${end} ${top} ${end} ${top + corner}V${bottom - corner}Q${end} ${bottom} ${end - corner} ${bottom}H${cutStart}z" fill="#5d6b7c"/>
      <path d="${flutes}" stroke="#fff" stroke-opacity=".75" stroke-width="${Math.min(1.6, radius * .5)}" fill="none"/>
      ${dimensions}
    </svg>`;
}

// Le dessin sur la carte : on le touche pour l'agrandir
function toolDrawing(tool) {
  const svg = toolSvg(tool);
  if (!svg) return null;

  const box = el('button', {
    class: 'tool-drawing',
    attrs: { type: 'button', 'aria-label': 'Agrandir et voir les dimensions de ' + tool.reference },
    on: { click: () => openToolZoom(tool) }
  });
  box.innerHTML = svg;
  return box;
}

// Fenêtre d'une fraise ou d'une usineuse en grand, avec ses dimensions
function openZoom(title, subtitle, picture, rows) {
  $('#toolZoomTitle').textContent = title;
  $('#toolZoomContent').replaceChildren(
    el('p', { class: 'muted', text: subtitle }),
    picture,
    el('dl', { class: 'specs' }, rows.flatMap(([label, value]) =>
      [el('dt', { text: label }), el('dd', { text: value || 'Non indiqué' })]))
  );
  $('#toolZoom').showModal();
}

function openToolZoom(tool) {
  const diamond = diamondLabel(tool.reference);
  const mm = value => value && value + ' mm';
  const drawing = el('div', { class: 'tool-drawing' });
  drawing.innerHTML = toolSvg(tool, true);

  openZoom(tool.reference, tool.name, drawing, [
    ...(diamond ? [['Diamantée', diamond === 'Diamantée' ? 'Oui' : 'Non']] : []),
    ['D1 · Diamètre de coupe', mm(tool.diameter_mm)],
    ['D2 · Diamètre de la queue', mm(tool.shank_mm)],
    ['L1 · Longueur totale', mm(tool.length_mm)],
    ['L2 · Longueur de coupe', mm(tool.cutting_mm)],
    ['L3 · Dégagement', mm(tool.undercut_mm)],
    ['L4 · Bout de la queue à la bague', mm(tool.ring_mm)]
  ]);
}

function openMachineZoom(machine, file) {
  const photo = el('div', { class: 'photo photo--zoom' }, [
    el('img', { attrs: { src: file, alt: 'Usineuse vhf ' + machine.id } })
  ]);

  openZoom('vhf ' + machine.id, 'Largeur × profondeur × hauteur', photo, [
    ['Fermée', machine.dimensions],
    ['Ouverte', machine.dimensions_open],
    ['Poids', machine.weight]
  ]);
}

// Fermer la fenêtre agrandie en glissant le doigt vers le bas.
// Si la fenêtre a défilé, le doigt la fait d'abord remonter normalement.
function bindToolZoomSwipe() {
  const dialog = $('#toolZoom');
  let startY = null;
  let offset = 0;

  dialog.addEventListener('touchstart', event => {
    startY = event.touches.length === 1 && dialog.scrollTop <= 0 ? event.touches[0].clientY : null;
    offset = 0;
  }, { passive: true });

  dialog.addEventListener('touchmove', event => {
    if (startY === null) return;
    const move = event.touches[0].clientY - startY;
    if (!offset && move < -6) startY = null;               // vers le haut : défilement normal
    if (startY === null) return;
    if (move > 0 && event.cancelable) event.preventDefault();   // dès le début, sinon l'iPhone fait défiler la page
    if (!offset && move < 8) return;
    offset = Math.max(1, move - 8);
    dialog.style.transform = `translateY(${offset}px)`;
  }, { passive: false });

  const finish = closing => {
    if (!offset) return;
    const target = closing ? 'translateY(100vh)' : 'none';
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240;
    dialog.animate([{ transform: `translateY(${offset}px)` }, { transform: target }], { duration, easing: 'ease-out' })
      .finished.then(() => { if (closing) dialog.close(); });
    if (closing) dialog.style.transform = target;
    else dialog.style.transform = '';
    offset = 0;
  };
  dialog.addEventListener('touchend', () => finish(offset > 100));
  dialog.addEventListener('touchcancel', () => finish(false));
  dialog.addEventListener('close', () => { dialog.style.transform = ''; });
}

// --- Carte d'une usineuse ---
function machineCard(machine, extra = null) {
  const key = machineKey(machine);
  const inCompare = state.compare.has(machine.id);

  // Caractéristiques sous forme de liste clé / valeur
  const specs = el('dl', { class: 'specs' });
  MACHINE_SPECS.forEach(spec => {
    specs.append(el('dt', { text: spec.label }), el('dd', { text: specValue(machine, spec.key) }));
  });

  return el('article', { class: 'card', attrs: { 'data-key': key } }, [
    el('div', { class: 'card__head' }, [
      el('div', { class: 'machine-avatar', text: machine.id }),
      el('div', {}, [
        el('h3', { text: 'vhf ' + machine.id }),
        el('p', { class: 'muted small', text: [machine.axes, machine.mode].filter(Boolean).join(' · ') })
      ]),
      favoriteButton(key)
    ]),
    machinePhoto(machine),
    extra,
    machine.note ? el('p', { class: 'notice', text: machine.note }) : null,
    specs,
    el('div', { class: 'card__foot' }, [
      el('button', {
        class: 'btn btn--sm ' + (inCompare ? 'is-on' : 'btn--ghost'),
        on: { click: () => toggleCompare(machine.id) }
      }, [icon('columns'), inCompare ? 'Dans le comparateur' : 'Comparer']),
      el('button', {
        class: 'btn btn--sm btn--ghost',
        on: { click: () => showPartsFor(machine.id) }
      }, [icon('wrench'), 'Pièces']),
      vhfLink('domaine-dentaire/usineuses-dentaires/' + machine.id.toLowerCase().replace('+', 'plus') + '/')
    ])
  ]);
}

// --- Carte d'une fraise ---
function toolCard(tool) {
  const key = toolKey(tool);
  const diamond = diamondLabel(tool.reference);
  const dimensions = [
    tool.diameter_mm ? 'Ø ' + tool.diameter_mm + ' mm' : null,
    tool.length_mm ? 'L ' + tool.length_mm + ' mm' : null
  ].filter(Boolean);

  return el('article', { class: 'card', attrs: { 'data-key': key } }, [
    el('div', { class: 'card__head' }, [
      el('div', {}, [
        el('h3', { text: tool.name || 'Fraise' }),
        dimensions.length ? el('p', { class: 'muted small', text: dimensions.join(' · ') }) : null
      ]),
      favoriteButton(key)
    ]),
    toolDrawing(tool),
    referenceLine('Réf. vhf', tool.reference),
    referenceLine('Réf. Henry Schein', tool.henry_schein_reference),
    el('div', { class: 'tag-list' }, [
      ...(tool.materials || []).map(material => el('span', { class: 'tag', text: material })),
      diamond ? el('span', { class: 'tag ' + (diamond === 'Diamantée' ? 'tag--diamond' : 'tag--neutral'), text: diamond }) : null
    ]),
    el('p', {
      class: 'muted small',
      text: 'Machines : ' + ((tool.machines || []).join(', ') || tool.compatibility_status || 'compatibilité à confirmer')
    }),
    el('div', { class: 'card__foot' }, [cartButton(key), vhfLink('domaine-dentaire/fraises-dentaires/')])
  ]);
}

// --- Carte d'une pièce détachée ---
function partCard(part) {
  const key = partKey(part);

  return el('article', { class: 'card', attrs: { 'data-key': key } }, [
    el('div', { class: 'card__head' }, [
      el('div', {}, [
        el('h3', { text: part.name || 'Pièce' }),
        el('p', { class: 'muted small', text: part.category || 'Pièce détachée' })
      ]),
      favoriteButton(key)
    ]),
    referenceLine('Référence', part.reference),
    (part.machines || []).length
      ? tagList(part.machines, true)
      : el('p', { class: 'muted small', text: 'Machines : à confirmer' }),
    part.compatibility_status ? el('p', { class: 'muted small', text: part.compatibility_status }) : null,
    el('div', { class: 'card__foot' }, [cartButton(key), vhfLink('entreprise/telechargement/', 'Documents vhf')])
  ]);
}

// Carte selon le type d'élément
function cardFor(item) {
  if (item.kind === 'machine') return machineCard(item.data);
  if (item.kind === 'tool') return toolCard(item.data);
  return partCard(item.data);
}


/* =================================================================
   9. VUE TABLEAU DE BORD
   ================================================================= */

function renderDashboard() {
  const cartCount = state.cart.reduce((sum, line) => sum + line.qty, 0);

  // Indicateurs cliquables
  const kpis = [
    { value: state.machines.length, label: 'Usineuses dans la gamme', view: 'catalogue' },
    { value: state.tools.length, label: 'Fraises référencées', view: 'fraises' },
    { value: state.parts.length, label: 'Pièces détachées', view: 'pieces' },
    { value: cartCount, label: 'Articles dans ma liste', view: 'liste' }
  ];

  $('#kpis').replaceChildren(...kpis.map(kpi =>
    el('button', { class: 'card kpi', on: { click: () => showView(kpi.view) } }, [
      el('span', { class: 'kpi__value', text: kpi.value }),
      el('span', { class: 'kpi__label', text: kpi.label })
    ])
  ));

  // Bandeau de la gamme
  $('#rangeStrip').replaceChildren(...state.machines.map(machine =>
    el('button', {
      class: 'card range-item',
      on: { click: () => focusItem(machineKey(machine)) }
    }, [
      el('strong', { text: machine.id }),
      el('span', { class: 'muted small', text: [machine.axes, machine.mode].filter(Boolean).join(' · ') })
    ])
  ));

  // Les 3 derniers favoris
  const recent = [...state.favorites].reverse().map(findItem).filter(Boolean).slice(0, 3);
  $('#dashFavorites').replaceChildren(...(recent.length
    ? recent.map(cardFor)
    : [emptyState('Ajoutez des favoris avec l’étoile ☆ pour les retrouver ici.')]));
}


/* =================================================================
   10. VUE SÉLECTEUR
   ================================================================= */

// Crée les puces de matériaux (une seule fois)
function buildMaterialChips() {
  $('#materials').replaceChildren(...MATERIALS.map(material =>
    el('button', {
      class: 'chip',
      text: material.label,
      attrs: { 'data-id': material.id },
      on: {
        click: () => {
          const selected = state.selector.materials;
          selected.has(material.id) ? selected.delete(material.id) : selected.add(material.id);
          renderSelector();
        }
      }
    })
  ));
}

// La machine peut-elle usiner ce matériau ?
function machineHandles(machine, material) {
  const text = normalize(machineMaterials(machine)).replace(/\s+/g, '');
  return material.keywords.some(word => text.includes(word));
}

// Calcule le classement des machines selon les critères
function rankMachines() {
  const wanted = MATERIALS.filter(m => state.selector.materials.has(m.id) && !m.notMachinable);
  const { practice, format, auto } = state.selector;

  return state.machines
    .filter(machine => machine.selector !== false)        // ex. E3 (gouttières) exclue
    .map(machine => {
      const covered = wanted.filter(material => machineHandles(machine, material));
      const missing = wanted.filter(material => !machineHandles(machine, material));
      const bonuses = [];
      let score = covered.length * 100;

      // Bonus : format bloc / disque
      if (format && normalize(machine.formats).includes(format)) {
        score += 10;
        bonuses.push('Format ' + format);
      }

      // Bonus : chargeur automatique de blocs / disques
      if (auto && normalize(machine.automation).includes('blocs')) {
        score += 15;
        bonuses.push('Chargeur automatique');
      }

      // Bonus : machine compacte adaptée au cabinet
      if (practice === 'cabinet' && machine.id === 'E4') {
        score += 15;
        bonuses.push('Adaptée au cabinet');
      }

      // Bonus : grande capacité pour un centre de production
      if (practice === 'centre' && normalize(machine.automation).includes('disques')) {
        score += 15;
        bonuses.push('Grande capacité');
      }

      return {
        machine,
        covered,
        missing,
        bonuses,
        score,
        complete: missing.length === 0,
        percent: wanted.length ? Math.round(covered.length / wanted.length * 100) : 0
      };
    })
    .sort((a, b) => Number(b.complete) - Number(a.complete) || b.score - a.score);
}

function renderSelector() {
  const { practice, format, auto, materials } = state.selector;

  // Synchronise les contrôles avec l'état
  setSegmented('#practice', practice);
  setSegmented('#format', format);
  $('#auto').checked = auto;
  $$('#materials .chip').forEach(chip => chip.classList.toggle('is-active', materials.has(chip.dataset.id)));

  const results = $('#results');
  results.replaceChildren();

  // Cas particulier : frittage laser
  if (materials.has('laser')) {
    results.append(el('p', { class: 'notice', text: 'Le frittage laser n’est pas une fonction de ces usineuses.' }));
  }

  const wantedCount = MATERIALS.filter(m => materials.has(m.id) && !m.notMachinable).length;
  if (!wantedCount) {
    results.append(emptyState('Sélectionnez au moins un matériau usinable pour obtenir une recommandation.'));
    return;
  }

  const ranked = rankMachines();
  if (!ranked.length || !ranked[0].complete) {
    results.append(el('p', { class: 'notice', text: 'Aucune machine ne couvre avec certitude tous les matériaux sélectionnés.' }));
  }

  // Les 4 meilleures machines, avec leur score et les raisons
  const grid = el('div', { class: 'grid' });
  ranked.slice(0, 4).forEach((result, index) => {
    const scoreBlock = el('div', {}, [
      el('div', { class: 'score' }, [
        el('span', { text: 'Matériaux ' + result.covered.length + '/' + wantedCount }),
        el('div', { class: 'score__bar' }, [
          el('div', { class: 'score__fill', attrs: { style: 'width:' + result.percent + '%' } })
        ]),
        el('strong', { text: result.percent + ' %' })
      ]),
      el('ul', { class: 'reasons' }, [
        ...result.covered.map(m => el('li', { class: 'yes', text: '✓ ' + m.label })),
        ...result.missing.map(m => el('li', { class: 'no', text: m.label })),
        ...result.bonuses.map(b => el('li', { class: 'bonus', text: '+ ' + b }))
      ])
    ]);

    const card = machineCard(result.machine, scoreBlock);
    if (index === 0 && result.complete) card.prepend(el('span', { class: 'result-rank', text: 'Première orientation' }));
    grid.append(card);
  });
  results.append(grid);
}

// Lien de partage : les réglages sont écrits dans l'adresse de la page
function selectorShareUrl() {
  const params = new URLSearchParams();
  params.set('p', state.selector.practice);
  if (state.selector.format) params.set('f', state.selector.format);
  if (state.selector.auto) params.set('a', '1');
  if (state.selector.materials.size) params.set('m', [...state.selector.materials].join(','));
  return location.origin + location.pathname + '#selector?' + params.toString();
}

// Relit les réglages depuis l'adresse (#selector?p=labo&m=zircone,pmma)
function readSelectorFromHash() {
  const [view, query] = location.hash.slice(1).split('?');
  if (view !== 'selector' || !query) return;

  const params = new URLSearchParams(query);
  if (['cabinet', 'labo', 'centre'].includes(params.get('p'))) state.selector.practice = params.get('p');
  if (['bloc', 'disque'].includes(params.get('f'))) state.selector.format = params.get('f');
  state.selector.auto = params.get('a') === '1';

  const validIds = MATERIALS.map(m => m.id);
  const ids = (params.get('m') || '').split(',').filter(id => validIds.includes(id));
  state.selector.materials = new Set(ids);
}


/* =================================================================
   11. VUE USINEUSES (CATALOGUE)
   ================================================================= */

// Filtres rapides du catalogue
const CATALOGUE_FILTERS = {
  all: () => true,
  sec: m => normalize(m.mode).includes('sec'),
  humide: m => normalize(m.mode).includes('humide'),
  5: m => normalize(m.axes).startsWith('5'),
  auto: m => normalize(m.automation).includes('blocs')
};

function renderCatalogue() {
  setSegmented('#catalogueFilter', state.catalogueFilter);
  const filter = CATALOGUE_FILTERS[state.catalogueFilter] || CATALOGUE_FILTERS.all;
  const list = state.machines.filter(filter);

  $('#catalogCards').replaceChildren(...(list.length
    ? list.map(machine => machineCard(machine))
    : [emptyState('Aucune usineuse ne correspond à ce filtre.')]));
}


/* =================================================================
   12. VUE COMPARATEUR
   ================================================================= */

function renderComparator() {
  // Liste déroulante "Ajouter une machine"
  const add = $('#compareAdd');
  add.replaceChildren(
    el('option', { text: '+ Ajouter une machine', attrs: { value: '' } }),
    ...state.machines
      .filter(machine => !state.compare.has(machine.id))
      .map(machine => el('option', { text: 'vhf ' + machine.id, attrs: { value: machine.id } }))
  );
  add.disabled = state.compare.size >= MAX_COMPARE;
  $('#diffOnly').checked = state.diffOnly;

  const selected = state.machines.filter(machine => state.compare.has(machine.id));
  const wrap = $('#compareTable');

  if (!selected.length) {
    wrap.replaceChildren(emptyState('Ajoutez des machines avec le bouton « Comparer » ou la liste ci-dessus.'));
    return;
  }

  // En-tête : une colonne par machine
  const headRow = el('tr', {}, [el('th', { text: 'Caractéristique' })]);
  selected.forEach(machine => {
    const remove = el('button', {
      class: 'copy-btn',
      title: 'Retirer',
      on: { click: () => toggleCompare(machine.id) }
    });
    remove.innerHTML = iconSvg('close');
    headRow.append(el('th', {}, [el('span', { class: 'compare-head' }, ['vhf ' + machine.id, remove])]));
  });

  // Une ligne par caractéristique ; les valeurs différentes sont surlignées
  const body = el('tbody');
  MACHINE_SPECS.forEach(spec => {
    const values = selected.map(machine => specValue(machine, spec.key));
    const different = new Set(values.map(normalize)).size > 1;
    if (state.diffOnly && !different) return;

    const row = el('tr', {}, [el('th', { text: spec.label })]);
    values.forEach(value => row.append(el('td', { class: different ? 'is-diff' : '', text: value })));
    body.append(row);
  });

  if (!body.children.length) {
    wrap.replaceChildren(emptyState('Aucune différence entre ces machines.'));
    return;
  }

  wrap.replaceChildren(el('table', { class: 'compare-table' }, [el('thead', {}, [headRow]), body]));
}


/* =================================================================
   13. VUE FRAISES
   ================================================================= */

// Crée les filtres (matériaux, diamètres, longueurs) à partir des données
function buildToolFilters() {
  const unique = values => [...new Set(values.filter(v => v !== undefined && v !== null && v !== ''))];

  const materials = unique(state.tools.flatMap(tool => tool.materials || [])).sort((a, b) => a.localeCompare(b, 'fr'));
  const diameters = unique(state.tools.map(tool => tool.diameter_mm)).sort((a, b) => a - b);
  const lengths = unique(state.tools.map(tool => tool.length_mm)).sort((a, b) => a - b);

  // Puces de matériaux
  $('#toolMaterials').replaceChildren(
    ...['', ...materials].map(material => el('button', {
      class: 'chip',
      text: material || 'Tous les matériaux',
      attrs: { 'data-value': material },
      on: { click: () => { state.toolFilters.material = material; renderTools(); } }
    }))
  );

  // Listes déroulantes
  $('#toolDiameter').replaceChildren(
    el('option', { text: 'Tous les Ø', attrs: { value: '' } }),
    ...diameters.map(d => el('option', { text: 'Ø ' + d + ' mm', attrs: { value: String(d) } }))
  );
  $('#toolLength').replaceChildren(
    el('option', { text: 'Toutes longueurs', attrs: { value: '' } }),
    ...lengths.map(l => el('option', { text: l + ' mm', attrs: { value: String(l) } }))
  );
}

function renderTools() {
  const { query, material, diameter, length } = state.toolFilters;
  const q = normalize(query);

  // Synchronise les contrôles
  $('#toolSearch').value = query;
  $('#toolDiameter').value = diameter;
  $('#toolLength').value = length;
  $$('#toolMaterials .chip').forEach(chip => chip.classList.toggle('is-active', chip.dataset.value === material));

  // Filtrage
  const list = state.tools.filter(tool => {
    if (material && !(tool.materials || []).includes(material)) return false;
    if (diameter && String(tool.diameter_mm) !== diameter) return false;
    if (length && String(tool.length_mm) !== length) return false;
    if (!q) return true;
    const haystack = normalize([tool.name, tool.reference, tool.henry_schein_reference, diamondLabel(tool.reference) === 'Diamantée' ? 'Diamantée' : '', ...(tool.materials || [])].join(' '));
    return q.split(' ').every(word => haystack.includes(word));
  });

  $('#toolCount').textContent = list.length + ' fraise(s) affichée(s) sur ' + state.tools.length;
  $('#toolCards').replaceChildren(...(list.length
    ? list.map(toolCard)
    : [emptyState('Aucune fraise ne correspond. Essayez la recherche globale (Ctrl + K), elle tolère les fautes.')]));
}


/* =================================================================
   14. VUE PIÈCES DÉTACHÉES
   ================================================================= */

function buildPartMachineSelect() {
  $('#partMachine').replaceChildren(
    el('option', { text: 'Toutes les machines', attrs: { value: '' } }),
    ...state.machines.map(machine => el('option', { text: 'vhf ' + machine.id, attrs: { value: machine.id } }))
  );
}

// Ouvre les pièces filtrées sur une machine
function showPartsFor(machineId) {
  state.partFilters = { machine: machineId, query: '' };
  renderParts();
  showView('pieces');
}

// Numéro de série enregistré localement pour la machine choisie
function renderSerial() {
  const machine = state.partFilters.machine;
  const input = $('#serial');
  input.disabled = !machine;

  try {
    input.value = machine ? (localStorage.getItem(STORAGE.serialPrefix + machine) || '') : '';
  } catch (error) {
    input.value = '';
  }

  $('#serialStatus').textContent = machine
    ? 'Enregistrement local uniquement ; compatibilité non garantie.'
    : 'Sélectionnez un modèle pour associer un numéro de série.';
}

function saveSerial() {
  const machine = state.partFilters.machine;
  if (!machine) return;

  const value = $('#serial').value.trim();
  try {
    if (value) localStorage.setItem(STORAGE.serialPrefix + machine, value);
    else localStorage.removeItem(STORAGE.serialPrefix + machine);
    $('#serialStatus').textContent = 'Enregistré sur cet appareil.';
    toast('Numéro de série enregistré');
  } catch (error) {
    $('#serialStatus').textContent = 'Enregistrement local indisponible.';
  }
}

function clearSerial() {
  const machine = state.partFilters.machine;
  try {
    if (machine) localStorage.removeItem(STORAGE.serialPrefix + machine);
  } catch (error) {
    /* rien à faire */
  }
  renderSerial();
}

function renderParts() {
  const { machine, query } = state.partFilters;
  const q = normalize(query);

  $('#partMachine').value = machine;
  $('#partSearch').value = query;
  renderSerial();

  const list = state.parts.filter(part => {
    if (machine && !(part.machines || []).includes(machine)) return false;
    const haystack = normalize([part.name, part.reference, part.category].join(' '));
    return q.split(' ').every(word => haystack.includes(word));
  });

  $('#partCards').replaceChildren(...(list.length
    ? list.map(partCard)
    : [emptyState('Aucune pièce référencée pour ces critères. Contactez le SAV vhf.')]));
}


/* =================================================================
   15. VUE FAVORIS
   ================================================================= */

function renderFavorites() {
  const items = [...state.favorites].map(findItem).filter(Boolean);

  // Regroupe : usineuses, puis fraises, puis pièces
  const order = { machine: 0, tool: 1, part: 2 };
  items.sort((a, b) => order[a.kind] - order[b.kind]);

  $('#favCards').replaceChildren(...(items.length
    ? items.map(cardFor)
    : [emptyState('Aucun favori pour le moment. Cliquez sur l’étoile ☆ d’une fiche.')]));
}


/* =================================================================
   16. VUE LISTE DE COMMANDE
   ================================================================= */

// Lignes de la liste avec les informations du catalogue
function cartRows() {
  return state.cart
    .map(line => ({ ...line, item: findItem(line.key) }))
    .filter(line => line.item);
}

function renderCart() {
  const rows = cartRows();
  const wrap = $('#cartTable');

  if (!rows.length) {
    wrap.replaceChildren(emptyState('Votre liste est vide. Ajoutez des fraises ou des pièces avec « Ajouter à la liste ».'));
    return;
  }

  const body = el('tbody');
  rows.forEach(({ key, qty, item }) => {
    // Sélecteur de quantité − / +
    const input = el('input', {
      attrs: { type: 'number', min: '1', max: '999', value: String(qty), 'aria-label': 'Quantité' },
      on: { change: event => setCartQty(key, Number(event.target.value)) }
    });
    const qtyBox = el('div', { class: 'qty' }, [
      el('button', { text: '−', title: 'Diminuer', on: { click: () => setCartQty(key, qty - 1) } }),
      input,
      el('button', { text: '+', title: 'Augmenter', on: { click: () => setCartQty(key, qty + 1) } })
    ]);

    const remove = el('button', { class: 'copy-btn', title: 'Supprimer', on: { click: () => removeFromCart(key) } });
    remove.innerHTML = iconSvg('trash');

    body.append(el('tr', {}, [
      el('td', {}, [el('span', { class: 'tag tag--neutral', text: KIND_LABELS[item.kind] })]),
      el('td', {}, [el('span', { class: 'ref', text: item.reference })]),
      el('td', { text: item.title }),
      el('td', {}, [el('span', { class: 'ref', text: item.data.henry_schein_reference || '—' })]),
      el('td', {}, [qtyBox]),
      el('td', {}, [remove])
    ]));
  });

  const head = el('tr', {}, ['Type', 'Réf. vhf', 'Désignation', 'Réf. HSF', 'Qté', ''].map(text => el('th', { text })));
  const total = rows.reduce((sum, row) => sum + row.qty, 0);

  wrap.replaceChildren(
    el('table', {}, [el('thead', {}, [head]), body]),
    el('p', { class: 'muted small', text: rows.length + ' référence(s) · ' + total + ' article(s)' })
  );
}

// Informations libres (client, notes)
function cartInfo() {
  return { client: $('#cartClient').value.trim(), notes: $('#cartNotes').value.trim() };
}

// Texte brut de la liste (pour copier dans un mail)
function cartAsText() {
  const { client, notes } = cartInfo();
  const lines = ['Liste de commande vhf — ' + new Date().toLocaleDateString('fr-FR')];
  if (client) lines.push('Client : ' + client);
  lines.push('');
  cartRows().forEach(({ qty, item }) => {
    const hsf = item.data.henry_schein_reference ? ' (HSF ' + item.data.henry_schein_reference + ')' : '';
    lines.push('• ' + qty + ' × ' + item.reference + hsf + ' — ' + item.title);
  });
  if (notes) lines.push('', 'Notes : ' + notes);
  return lines.join('\n');
}

// Export CSV lisible par Excel (séparateur ; et encodage UTF-8 avec BOM)
function cartAsCsv() {
  const cell = value => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const header = ['Type', 'Référence vhf', 'Désignation', 'Référence Henry Schein', 'Quantité'];
  const lines = [header.map(cell).join(';')];
  cartRows().forEach(({ qty, item }) => {
    lines.push([KIND_LABELS[item.kind], item.reference, item.title, item.data.henry_schein_reference || '', qty].map(cell).join(';'));
  });
  return '\uFEFF' + lines.join('\r\n');
}

function bindCartActions() {
  // Restaure et enregistre les champs client / notes
  const saved = readStorage(STORAGE.cartInfo, { client: '', notes: '' });
  $('#cartClient').value = saved.client || '';
  $('#cartNotes').value = saved.notes || '';
  ['#cartClient', '#cartNotes'].forEach(selector => {
    $(selector).addEventListener('input', () => writeStorage(STORAGE.cartInfo, cartInfo()));
  });

  $('#cartCopy').addEventListener('click', () => {
    if (!state.cart.length) return toast('La liste est vide');
    copyText(cartAsText(), 'Liste copiée : collez-la dans un e-mail');
  });

  $('#cartCsv').addEventListener('click', () => {
    if (!state.cart.length) return toast('La liste est vide');
    const date = new Date().toISOString().slice(0, 10);
    downloadFile('liste-vhf-' + date + '.csv', cartAsCsv(), 'text/csv;charset=utf-8');
  });

  $('#cartPrint').addEventListener('click', () => window.print());

  $('#cartClear').addEventListener('click', () => {
    if (!state.cart.length) return;
    if (!confirm('Vider toute la liste de commande ?')) return;
    state.cart = [];
    saveCart();
  });
}


/* =================================================================
   17. PALETTE DE RECHERCHE (Ctrl + K)
   ================================================================= */

let paletteResults = [];
let paletteIndex = 0;

function openPalette() {
  const dialog = $('#palette');
  if (!dialog.open) dialog.showModal();
  $('#paletteInput').select();
  renderPalette();
}

function closePalette() {
  $('#palette').close();
}

function renderPalette() {
  const query = $('#paletteInput').value.trim();
  const list = $('#paletteResults');
  const status = $('#paletteStatus');
  setSegmented('#paletteType', state.paletteType);

  // Sans recherche : raccourcis vers les vues
  if (!query) {
    paletteResults = Object.entries(VIEW_TITLES).map(([view, title]) => ({ view, title, details: 'Aller à la vue' }));
    status.textContent = state.searchIndex.length + ' éléments disponibles · ↑ ↓ pour naviguer · Entrée pour ouvrir';
  } else {
    paletteResults = search(query, state.paletteType);
    status.textContent = paletteResults.length
      ? paletteResults.length + ' résultat(s)' + (paletteResults.length === 30 ? ' (maximum 30)' : '') + ' · fautes de frappe tolérées'
      : 'Aucun résultat proche. Essayez une autre référence ou un terme plus court.';
  }

  paletteIndex = Math.min(paletteIndex, Math.max(0, paletteResults.length - 1));

  const kindIcon = { machine: 'cpu', tool: 'drill', part: 'wrench' };
  list.replaceChildren(...paletteResults.map((result, index) => {
    const kind = el('span', { class: 'kind' });
    kind.innerHTML = iconSvg(result.view ? 'arrow' : kindIcon[result.kind]);

    const label = result.view
      ? result.title
      : result.title + (result.reference && result.reference !== result.title ? ' · ' + result.reference : '');

    return el('li', {
      class: index === paletteIndex ? 'is-selected' : '',
      attrs: { role: 'option', 'aria-selected': String(index === paletteIndex) }
    }, [
      el('button', { on: { click: () => choosePaletteResult(index) } }, [
        kind,
        el('span', { class: 'palette__text' }, [
          el('span', { class: 'title', text: label }),
          el('span', { class: 'sub', text: (result.kind ? KIND_LABELS[result.kind] + ' · ' : '') + (result.details || '') })
        ])
      ])
    ]);
  }));
}

function movePaletteSelection(step) {
  if (!paletteResults.length) return;
  paletteIndex = (paletteIndex + step + paletteResults.length) % paletteResults.length;
  renderPalette();
  $('#paletteResults li.is-selected')?.scrollIntoView({ block: 'nearest' });
}

function choosePaletteResult(index) {
  const result = paletteResults[index];
  if (!result) return;
  closePalette();
  if (result.view) showView(result.view);
  else focusItem(result.key);
}

// Ouvre la bonne vue et met en évidence l'élément recherché
function focusItem(key) {
  const item = findItem(key);
  if (!item) return;

  if (item.kind === 'machine') {
    state.catalogueFilter = 'all';
    renderCatalogue();
    showView('catalogue');
  } else if (item.kind === 'tool') {
    state.toolFilters = { query: item.reference, material: '', diameter: '', length: '' };
    renderTools();
    showView('fraises');
  } else {
    state.partFilters = { machine: '', query: item.reference };
    renderParts();
    showView('pieces');
  }

  // Attend l'affichage puis fait défiler jusqu'à la carte
  requestAnimationFrame(() => {
    const card = document.querySelector('[data-key="' + CSS.escape(key) + '"]');
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('is-flash');
    void card.offsetWidth;            // relance l'animation
    card.classList.add('is-flash');
  });
}

function bindPalette() {
  $('#openPalette').addEventListener('click', openPalette);
  $('#paletteInput').addEventListener('input', () => { paletteIndex = 0; renderPalette(); });
  bindSegmented('#paletteType', value => { state.paletteType = value; paletteIndex = 0; renderPalette(); $('#paletteInput').focus(); });

  // Clavier dans la palette
  $('#palette').addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); movePaletteSelection(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); movePaletteSelection(-1); }
    if (event.key === 'Enter') { event.preventDefault(); choosePaletteResult(paletteIndex); }
  });

  // Clic en dehors de la boîte = fermeture
  $('#palette').addEventListener('click', event => {
    if (event.target === event.currentTarget) closePalette();
  });

  // Raccourcis globaux : Ctrl/Cmd + K, ou "/" hors d'un champ
  document.addEventListener('keydown', event => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openPalette();
    } else if (event.key === '/' && !typing) {
      event.preventDefault();
      openPalette();
    } else if (event.key === 'Escape' && document.body.classList.contains('drawer-open') && window.innerWidth < DESKTOP_WIDTH) {
      setDrawer(false);
    }
  });
}


/* =================================================================
   18. FENÊTRE D'INSTALLATION (écran d'accueil du smartphone)
   S'affiche à chaque ouverture sur téléphone, sauf si :
     - l'application est déjà installée (ouverte depuis l'écran d'accueil) ;
     - l'utilisateur a coché « Ne plus afficher cette fenêtre ».
   ================================================================= */

// Événement fourni par Chrome (Android) pour proposer l'installation directe
let installRequest = null;

// iPhone / iPad ? (les iPad récents se présentent comme un Mac tactile)
function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// Téléphone ou tablette ?
function isMobile() {
  return isIOS() || /android|mobile/i.test(navigator.userAgent);
}

// Vrai si l'app est déjà ouverte depuis l'écran d'accueil (mode application)
function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches
    || navigator.standalone === true;
}

// Affiche la fenêtre si c'est utile
function offerInstall() {
  if (!isMobile() || isInstalled()) return;
  if (readStorage(STORAGE.installPopup, '') === 'hidden') return;

  // On montre uniquement les étapes du bon téléphone
  $('#stepsIOS').hidden = !isIOS();
  $('#stepsAndroid').hidden = isIOS();

  const dialog = $('#install');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

// Ferme la fenêtre et retient le choix de la case à cocher
function closeInstall() {
  if ($('#installNeverAgain').checked) writeStorage(STORAGE.installPopup, 'hidden');

  const dialog = $('#install');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

function bindInstall() {
  // Chrome (Android) prévient quand l'installation directe est possible
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();               // on garde la demande pour notre bouton
    installRequest = event;
    $('#installNow').hidden = false;
  });

  // Bouton « Installer maintenant » : ouvre la fenêtre d'installation de Chrome
  $('#installNow').addEventListener('click', async () => {
    if (!installRequest) return;
    installRequest.prompt();
    const choice = await installRequest.userChoice;
    installRequest = null;
    $('#installNow').hidden = true;
    if (choice.outcome === 'accepted') {
      writeStorage(STORAGE.installPopup, 'hidden');
      closeInstall();
    }
  });

  // Une fois installée, on ne propose plus la fenêtre
  window.addEventListener('appinstalled', () => writeStorage(STORAGE.installPopup, 'hidden'));

  // Bouton « J'ai compris », touche Échap, ou toucher le fond autour
  $('#installClose').addEventListener('click', closeInstall);
  bindToolZoomSwipe();
  $('#toolZoom').addEventListener('click', event => {      // même geste pour la fenêtre agrandie
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  $('#install').addEventListener('cancel', event => {
    event.preventDefault();
    closeInstall();
  });
  $('#install').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeInstall();
  });
}


/* =================================================================
   19. CHARGEMENT DES DONNÉES ET DÉMARRAGE
   ================================================================= */

// Redessine toutes les vues qui dépendent des favoris, du comparateur ou de la liste
function renderAll() {
  updateBadges();
  renderDashboard();
  renderSelector();
  renderCatalogue();
  renderComparator();
  renderTools();
  renderParts();
  renderFavorites();
  renderCart();
}

// Charge un fichier JSON du dépôt
async function loadJson(file) {
  const response = await fetch('./' + file, { cache: 'no-cache' });
  if (!response.ok) throw new Error(file + ' (HTTP ' + response.status + ')');
  return response.json();
}

// Accepte un tableau, ou un objet { items: [...] } / { tools: [...] }
function asList(data) {
  if (Array.isArray(data)) return data;
  return data.items || data.tools || [];
}

// --- Vibration à chaque toucher ---

// Durée sur Android, en millisecondes (en dessous de 20, beaucoup de téléphones ne la font pas sentir)
const DUREE_VIBRATION = 20;

// Vrai sur iPhone / iPad : Safari ne connaît pas navigator.vibrate,
// mais son interrupteur natif (<input type="checkbox" switch>) donne un petit retour tactile.
const vibrationIPhone = !navigator.vibrate
  && navigator.maxTouchPoints > 0
  && 'switch' in HTMLInputElement.prototype;

// Un interrupteur invisible par fenêtre : une fenêtre ouverte bloque ce qui est derrière elle
const vibreurs = new Map();
function vibreurDe(element) {
  const parent = element.closest('dialog') || document.body;
  if (!vibreurs.has(parent)) {
    const vibreur = document.createElement('input');
    vibreur.type = 'checkbox';
    vibreur.setAttribute('switch', '');
    vibreur.id = 'vibreur' + vibreurs.size;
    vibreur.className = 'vibreur';
    vibreur.tabIndex = -1;
    vibreur.setAttribute('aria-hidden', 'true');
    vibreur.addEventListener('click', event => event.stopPropagation());   // l'app ne le voit pas
    vibreurs.set(parent, vibreur);
  }
  const vibreur = vibreurs.get(parent);
  if (vibreur.parentNode !== parent) parent.append(vibreur);
  return vibreur;
}

// Couvre un bouton d'une étiquette invisible. Le doigt touche l'étiquette, qui bascule
// l'interrupteur (c'est lui qui vibre), puis le vrai clic du bouton part juste après.
// (Depuis iOS 26.5, seul un vrai appui du doigt fait vibrer, pas un clic lancé par le code.)
function couvrirBouton(bouton) {
  const vibreur = vibreurDe(bouton);
  if (bouton.querySelector(':scope > .zone-vibration')) return;

  const zone = document.createElement('label');
  zone.className = 'zone-vibration';
  zone.htmlFor = vibreur.id;
  zone.setAttribute('aria-hidden', 'true');
  zone.addEventListener('click', event => {
    event.stopPropagation();
    if (bouton.disabled) event.preventDefault();
    else setTimeout(() => bouton.click(), 0);
  });

  if (getComputedStyle(bouton).position === 'static') bouton.classList.add('bouton-vibrant');
  bouton.append(zone);
}

function brancherVibration() {
  // Android : une vibration à chaque clic sur un élément actif
  if (navigator.vibrate) {
    document.addEventListener('click', event => {
      if (event.target.closest('button, a, select, .switch, .install__check')) navigator.vibrate(DUREE_VIBRATION);
    }, true);
    return;
  }
  if (!vibrationIPhone) return;

  // iPhone : tous les boutons, y compris ceux que l'app crée ou modifie ensuite
  const couvrirTout = () => $$('button').forEach(couvrirBouton);
  $$('.switch input').forEach(champ => champ.setAttribute('switch', ''));
  couvrirTout();
  new MutationObserver(couvrirTout).observe(document.body, { childList: true, subtree: true });
}

// Branche tous les boutons et champs de la page
function bindEvents() {
  // Menu
  $('#drawerToggle').addEventListener('click', toggleDrawer);
  $('#scrim').addEventListener('click', () => setDrawer(false));
  $$('.nav-item').forEach(item => item.addEventListener('click', () => showView(item.dataset.view)));
  $$('[data-goto]').forEach(button => button.addEventListener('click', () => showView(button.dataset.goto)));
  $$('[data-action="palette"]').forEach(button => button.addEventListener('click', openPalette));
  $('#themeToggle').addEventListener('click', toggleTheme);

  // Bouton "retour" du navigateur
  window.addEventListener('popstate', () => showView(location.hash.slice(1).split('?')[0], { updateHash: false }));

  // Le voile n'existe que sur mobile : on le met à jour si la fenêtre change de taille
  window.addEventListener('resize', () => setDrawer(document.body.classList.contains('drawer-open')));

  // Sélecteur
  bindSegmented('#practice', value => { state.selector.practice = value; renderSelector(); });
  bindSegmented('#format', value => { state.selector.format = value; renderSelector(); });
  $('#auto').addEventListener('change', event => { state.selector.auto = event.target.checked; renderSelector(); });
  $('#printSelector').addEventListener('click', () => window.print());
  $('#shareSelector').addEventListener('click', () => {
    const url = selectorShareUrl();
    history.replaceState(null, '', url);
    copyText(url, 'Lien de la sélection copié');
  });

  // Catalogue
  bindSegmented('#catalogueFilter', value => { state.catalogueFilter = value; renderCatalogue(); });

  // Comparateur
  $('#compareAdd').addEventListener('change', event => {
    if (event.target.value) toggleCompare(event.target.value);
  });
  $('#diffOnly').addEventListener('change', event => { state.diffOnly = event.target.checked; renderComparator(); });

  // Fraises
  $('#toolSearch').addEventListener('input', event => { state.toolFilters.query = event.target.value; renderTools(); });
  $('#toolDiameter').addEventListener('change', event => { state.toolFilters.diameter = event.target.value; renderTools(); });
  $('#toolLength').addEventListener('change', event => { state.toolFilters.length = event.target.value; renderTools(); });

  // Pièces
  $('#partMachine').addEventListener('change', event => { state.partFilters.machine = event.target.value; renderParts(); });
  $('#partSearch').addEventListener('input', event => { state.partFilters.query = event.target.value; renderParts(); });
  $('#saveSerial').addEventListener('click', saveSerial);
  $('#clearSerial').addEventListener('click', clearSerial);

  // Liste de commande + palette
  bindCartActions();
  bindPalette();
}

// Point d'entrée
async function start() {
  // 1. Interface de base (avant même d'avoir les données)
  hydrateIcons();
  applyTheme(initialTheme());
  setDrawer(readStorage(STORAGE.drawer, true) && window.innerWidth >= DESKTOP_WIDTH);
  buildMaterialChips();
  readSelectorFromHash();
  bindEvents();
  bindInstall();
  brancherVibration();
  showView(location.hash.slice(1).split('?')[0] || 'dashboard', { updateHash: false });
  offerInstall();

  // 2. Chargement des catalogues
  try {
    const [machines, parts, tools] = await Promise.all([
      loadJson('machines.json'),
      loadJson('parts.json'),
      loadJson('tools.json')
    ]);

    state.machines = asList(machines);
    state.parts = asList(parts);
    state.tools = asList(tools);

    // Retire du comparateur / des favoris les éléments qui n'existent plus (ex. ancienne Z4)
    state.compare = new Set([...state.compare].filter(id => state.machines.some(m => m.id === id)));
    state.favorites = new Set([...state.favorites].filter(key => findItem(key)));
    state.cart = state.cart.filter(line => findItem(line.key));

    buildSearchIndex();
    buildToolFilters();
    buildPartMachineSelect();
    renderAll();

    $('#dataStatus').textContent = 'Catalogues : fraises ' + (tools.version || '—') + ' · pièces ' + (parts.version || '—');
  } catch (error) {
    console.error('Chargement des catalogues impossible', error);
    $('#dataStatus').textContent = 'Données indisponibles : ' + error.message;
    $('#results').replaceChildren(emptyState('Données indisponibles. Vérifiez machines.json, parts.json et tools.json.'));
  }

  // 3. Mode hors ligne (PWA)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* hors ligne non disponible */ });
  }
}

start();

// Une app laissée ouverte se recharge quand on y revient un autre jour : elle reçoit les nouvelles références
const jourOuverture = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && new Date().toDateString() !== jourOuverture) location.reload();
});
