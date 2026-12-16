const $ = s => document.querySelector(s);

const make = (tag, text, cls) => {
  let e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

let machines = [];
let parts = [];
let tools = [];
let compared = new Set();

const materials = [
  'Zircone',
  'Disilicate de lithium (type e.max)',
  'Céramiques feldspathiques et hybrides',
  'PMMA',
  'Métaux et alliages (usinage)',
  'Chrome-Cobalt (Cr-Co)',
  'Titane',
  'Frittage laser (hors usinage vhf)'
];

materials.forEach((m, i) => {
  let l = make('label', undefined, 'check');
  let c = make('input');

  c.type = 'checkbox';
  c.value = i;
  c.className = 'mat';
  c.addEventListener('change', render);

  l.append(c, document.createTextNode(m));
  $('#materials').append(l);
});

function description(m) {
  let c = make('article', undefined, 'card');

  c.append(
    make('h3', 'vhf ' + m.id),
    make('p', 'Usinage : ' + m.mode),
    make('p', 'Axes : ' + m.axes),
    make('p', 'Capacité / formats : ' + m.formats),
    make('p', 'Nombre d’outils : ' + m.tools),
    make('p', 'Automatisation : ' + (m.automation || 'Non renseignée')),
    make('p', 'Matériaux : ' + m.materials),
    make('p', 'Puissance de broche : ' + (m.power || 'Non renseignée')),
    make('p', 'Air comprimé : ' + m.air, 'muted')
  );

  let b = make(
    'button',
    compared.has(m.id) ? 'Retirer du comparateur' : 'Comparer'
  );

  b.addEventListener('click', () => {
    if (compared.has(m.id)) {
      compared.delete(m.id);
    } else if (compared.size < 3) {
      compared.add(m.id);
    } else {
      return alert('Maximum 3 machines');
    }

    render();
  });

  c.append(b);
  return c;
}

function matches(m, i) {
  let t = m.materials.toLower
