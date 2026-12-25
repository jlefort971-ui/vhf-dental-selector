# vhf Dental Selector — V3.1

PWA statique (HTML + CSS + JavaScript, sans dépendance) hébergée sur GitHub et publiée par Render.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Structure de la page : menu latéral, barre du haut, vues, palette de recherche |
| `styles.css` | Design glassy (verre dépoli), menu « push drawer », mode sombre, impression |
| `liquid.css` | Habillage Liquid Glass façon iPhone, posé par-dessus `styles.css` |
| `photos/` | Photos détourées des usineuses (`E4.webp`, `K5-plus.webp`…) |
| `app.js` | Toute la logique, découpée en 18 sections commentées |
| `machines.json` | Fiches des usineuses (E3, E4, E5, K5+, N4+, S5, R5) |
| `tools.json` | Fraises (références vhf et Henry Schein) |
| `parts.json` | Pièces détachées |
| `sw.js` | Mode hors ligne |
| `manifest.webmanifest`, `icon.svg`, `icons/` | Installation comme application (icônes 192, 512, maskable Android, iPhone, favicon) |

## Nouveautés V3.1

- Habillage **Liquid Glass** façon iPhone, en mode clair et sombre, sans changement de disposition.
- **Photos détourées** des usineuses sur leurs fiches.
- **Schémas de fraises** à l'échelle (diamètre et longueur ; la forme est indicative).
- **Enfoncement** des boutons au toucher et **vibration** à chaque toucher, sur Android et sur iPhone (iOS 18 ou plus récent).
- Correction : la liste de commande ne déborde plus de l'écran sur téléphone.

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
- Changer une photo : remplacer le fichier dans `photos/` en gardant le même nom (`K5+` s'écrit `K5-plus.webp`). Sans fichier, la fiche s'affiche sans photo.
- Ajouter une pièce : un objet dans `parts.json > items` :
  `{"reference":"REF","name":"Nom","category":"Entretien","machines":["E4"],"compatibility_status":"…"}`
- Ajouter une fraise : même principe dans `tools.json > items` (`diameter_mm`, `length_mm`, `henry_schein_reference` facultatifs).
- Après une modification, changer `CACHE_NAME` dans `sw.js` (ex. `vhf-v35`), puis **Commit changes** : Render republie si Auto Deploy est activé.

Les données sont reprises du tableau de gamme vhf sans certification constructeur : vérifier les références et compatibilités avant commande.
