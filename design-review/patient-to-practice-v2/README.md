# Ember — prévisualisation « patient vers cabinet », itération 2

Prévisualisation statique et autonome de la direction visuelle patient → équipe. Cette itération garde la composition et l’identité de la version précédente ; seul le cadrage du tableau de bord change.

## Ouvrir

Ouvrir `index.html` dans un navigateur moderne. Aucun serveur, framework ou dépendance n’est requis.

## Contenu

- `index.html` — structure et contenu français de la maquette.
- `styles.css` — identité visuelle, mise en page et adaptations desktop/mobile.
- `preview.js` — ouverture et fermeture de la capture produit complète.
- `assets/specialty-derma-v2.webp` — photographie de spécialité utilisée dans le site patient illustratif.
- `assets/dashboard-fr-desktop-excerpt.png` — recadrage pixel à pixel de la capture française bureau (`x=302, y=117, 1084×738`) ; il montre l’accueil, les quatre indicateurs et les graphiques, avant la zone des rendez-vous contenant les données de test problématiques.
- `assets/dashboard-fr-mobile-excerpt.png` — recadrage pixel à pixel de la capture française tablette (`x=104, y=114, 764×746`), choisi pour le ratio mobile ; il montre l’accueil, les indicateurs et les graphiques avant la même zone de rendez-vous. C’est un extrait de capture tablette, pas une capture mobile.
- `assets/dashboard-fr-desktop-full.png` et `assets/dashboard-fr-tablet-full.png` — captures d’origine intactes. Le bouton d’aperçu permet d’ouvrir la capture entière et signale ses données de test.
- `preview-desktop.png` et `preview-mobile.png` — rendus de revue du concept.

Les recadrages ne retouchent pas l’interface : seuls les pixels hors cadre sont exclus. Le site patient est une direction illustrative, avec identité et textes fictifs. Le tableau de bord provient du produit Ember. Cette prévisualisation n’est pas intégrée à la landing page.
