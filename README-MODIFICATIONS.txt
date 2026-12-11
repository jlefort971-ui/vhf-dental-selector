VHF DENTAL SELECTOR V2.2 - MODIFIER L'APPLICATION

1. Sur GitHub, ouvrir le depot vhf-dental-selector.
2. Pour modifier les textes, ouvrir index.html, cliquer sur le crayon Edit, modifier, puis Commit changes.
3. Pour modifier les criteres et le moteur de recommandation, modifier app.js.
4. Pour ajouter des pieces, ouvrir parts.json et ajouter un objet dans items avec :
   {"reference":"REF-VERIFIEE","name":"Nom","category":"Entretien","machines":["E4"],"source":"https://...","note":"Compatibilite verifiee"}
   Categories : Entretien, Consommable, Accessoire, SAV technique.
5. Pour les fraises, meme structure dans tools.json, avec materials facultatif.
6. Changer la valeur version du JSON apres modification (exemple : 2026-12-12-v2).
7. Commit changes. Render republie automatiquement si Auto Deploy est active.
8. Dans l'application, cliquer sur Verifier les mises a jour.

IMPORTANT : Le bouton Importer JSON enregistre les donnees uniquement dans le navigateur utilise. Pour les partager avec les collegues, modifier les fichiers JSON du depot GitHub.
Les catalogues ne sont PAS synchronises directement avec le site vhf : la PWA controle les fichiers JSON publies toutes les 6 heures pendant qu'elle est ouverte.
Verifier les references et compatibilites dans la documentation officielle, surtout avant commande.

V2.3 : VUES ECLATEES
- Ouvrir l'onglet Vues éclatées et choisir un modèle.
- Importer une image de vue éclatée constructeur autorisée (PNG/JPG/WebP).
- Cliquer sur l'image pour placer un repère et saisir la référence et la désignation.
- Exporter les repères JSON pour sauvegarder. Les images et repères sont LOCAUX au navigateur, non partagés avec les collègues.
- Aucun éclaté constructeur n'est inclus : demander les planches officielles au SAV vhf et les droits de diffusion avant une intégration centralisée.
