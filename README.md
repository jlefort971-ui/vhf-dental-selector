# vhf Dental Selector — V3.0

PWA statique (HTML + CSS + JavaScript, sans dépendance) hébergée sur GitHub et publiée par Render.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page : menu latéral, barre du haut, vues, palette de recherche |
| `styles.css` | Design glassy (verre dépoli), menu « push drawer », mode sombre, impression |
| `app.js` | Toute la logique, découpée en 18 sections commentées |
| `machines.json` | Fiches des usineuses (E3, E4, E5, K5+, N4+, S5, R5) |
| `tools.json` | Fraises (références vhf et Henry Schein) |
| `parts.json` | Pièces détachées |
| `sw.js` | Mode hors ligne |
| `manifest.webmanifest`, `icon.svg`, `icons/` | Installation comme application (icônes 192, 512, maskable Android, iPhone, favicon) |

## Nouveautés V3.0

- Menu latéral qui **pousse la page** (grand écran : le contenu se réorganise ; mobile : la page glisse).
- **Tableau de bord** avec indicateurs et accès rapide à la gamme.
- **Recherche globale Ctrl + K** (ou touche `/`), tolérante aux fautes de frappe, avec navigation au clavier.
- **Sélecteur** : score de correspondance, matériaux couverts / manquants, bonus expliqués, **lien de partage**.
- **Comparateur** en tableau, différences surlignées, option « différences uniquement ».
- **Fraises** : filtres par matériau, diamètre et longueur ; bouton copier la référence.
- **Favoris** (étoile) sur machines, fraises et pièces.
- **Liste de commande** : quantités, client, notes, copie pour e-mail, export CSV (Excel), impression PDF.
- **Mode sombre** (suit le réglage du système par défaut).
- **Icône d'application** (dent sur verre dépoli) pour Android, iPhone et ordinateur.
- Machine **Z4 retirée** (données, pièces, sélecteur).

## Modifier les données

- Ajouter une machine : un objet dans `machines.json`. `"selector": false` l'exclut du sélecteur (cas de l'E3).
- Ajouter une pièce : un objet dans `parts.json > items` :
  `{"reference":"REF","name":"Nom","category":"Entretien","machines":["E4"],"compatibility_status":"…"}`
- Ajouter une fraise : même principe dans `tools.json > items` (`diameter_mm`, `length_mm`, `henry_schein_reference` facultatifs).
- Après une modification, changer `CACHE_NAME` dans `sw.js` (ex. `vhf-v31`), puis **Commit changes** : Render republie si Auto Deploy est activé.

Les données sont reprises du tableau de gamme vhf sans certification constructeur : vérifier les références et compatibilités avant commande.
