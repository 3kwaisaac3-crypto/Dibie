# Audit de l'identité visuelle de Dibiè

Date : 2026-12-07. Branche de travail : `feature/identite-visuelle`, créée depuis `main` (2efe1e4), propre au départ. Seul fichier non suivi au départ : `LOGO DIBIE.webp`.

Mission de référence : « PROJET DIBIÈ APP IDENTITÉ GRAPHIQUE » (document Word du propriétaire).

## 1. Ce qu'est le projet, techniquement

| Sujet | Constat |
|---|---|
| Framework | React 18, Vite 8, JavaScript (pas de TypeScript) |
| État global | Zustand (`src/stores/appStore.js`), session conservée dans `localStorage` (clé `dibieSession`) |
| Navigation | **Pas de routeur** : la page affichée est `currentPage` dans le store, choisie dans `src/App.jsx`. Aucune URL par écran. |
| Styles | CSS natif, un fichier par page ou composant (`src/styles/*.css`, `src/pages/RoleSelect.css`), 28 fichiers, environ 4 600 lignes. Pas de Tailwind ni de CSS-in-JS. |
| Variables CSS | Un seul bloc `:root` dans `src/App.css` (`--color-primary: #4CAF50`…), **presque jamais utilisé** par les pages |
| Polices | Aucune police embarquée. `index.css` demande Inter (absente du projet : la police système s'affiche), `App.css` une pile système |
| PWA | `public/manifest.webmanifest`, `public/service-worker.js`. Au build, `vite.config.js` réécrit le service worker avec **la liste de tous les fichiers de `dist/`** : toute nouvelle ressource (police, logo) est donc mise en cache hors ligne sans configuration de plus. |
| Stockage | `localStorage` (`src/db/index.js`) ; sauvegarde en ligne Firebase facultative (`src/sync/`), chargée à la demande |
| Jeux | 15 pages de jeu (`src/pages/*Game.jsx`), dont mots croisés (`EclipseGrid`) et mots mêlés |
| Tests | Unitaires `node --test` (`npm test`), règles Firestore (`npm run test:rules`), bout en bout Playwright avec Edge sur trois tailles d'écran (`npm run test:e2e`, 27 fichiers) |
| Démonstration de composants | Aucune (pas de Storybook) |

## 2. Ancienne identité visuelle

- **Couleur dominante** : dégradé violet-bleu `#667eea → #764ba2`, en fond de presque tous les écrans.
- **Logo** : il n'existe pas de logo en image dans l'application. Le « logo » est le mot `DIBIÈ` écrit en texte `#667eea` dans un `<h1>` (`Profiles.jsx`, `Login.jsx`). Les icônes PWA (`public/icons/*.png`) et `public/favicon.svg` montrent un « D » blanc sur carré `#667eea`.
- `index.html` et le manifeste : `theme-color` et `background_color` `#667eea`.

### Où l'ancienne couleur apparaît

`#667eea` : 84 occurrences ; `#764ba2` : 45. Réparties dans 19 fichiers CSS, plus `index.html`, le manifeste et le favicon.

| Fichier | Occurrences |
|---|---|
| CrosswordGame.css | 15 |
| AnagramGame.css | 14 |
| PyramidGame.css | 12 |
| CrossNumberGame.css | 11 |
| WordSearchGame.css | 9 |
| Login.css, Profiles.css | 8 chacun |
| MysteryGame.css, PairsGame.css | 6 chacun |
| RoleSelect.css, MemoryGame.css | 5 chacun |
| EclipseGrid.css | 4 |
| NumberPad.css | 3 |
| MentalMathGame.css, PrivacyPage.css, QuizGame.css | 2 chacun |
| App.css, MasterGridGame.css, StudentDashboard.css | 1 chacun |

## 3. Couleurs et styles dispersés

- **685 codes couleur** écrits en dur dans le CSS et le JSX, environ 90 valeurs différentes : gris (`#333`, `#555`, `#666`, `#999`, `#ddd`, `#eee`), verts Material (`#4caf50`, `#43a047`, `#1b5e20`), bleus (`#2196f3`, `#1976d2`), oranges (`#ff9800`, `#e65100`), plusieurs violets (`#7b1fa2`, `#4a3a8a`, `#5a4fcf`, `#5a6fe0`).
- Rayons d'angle variés (4, 6, 8, 12 px), ombres différentes à chaque écran, tailles de texte en `rem` et `px` mélangées.
- 29 styles en ligne (`style={{…}}`) dans le JSX, surtout dans `AdminDashboard.jsx` et `ParentDashboard.jsx`.
- `index.css` (modèle Vite d'origine) bascule en thème sombre avec `prefers-color-scheme` alors que toutes les pages fixent leurs propres couleurs claires : source d'incohérences possibles (texte des champs, liens visités).
- Le bouton principal n'a pas de composant : chaque page dessine les siens (`.profiles__create`, `.crossword-btn`, etc.).

## 4. Deux usages du fond violet, à traiter différemment

1. **Écrans « carte blanche sur fond de marque »** : profils, espace adulte, sélection de chaque jeu, fin de partie, données personnelles. Le texte est sur la carte blanche.
2. **Écrans « texte blanc directement sur le fond »** : tableau de bord élève, en-têtes de partie (mots croisés, anagrammes, pyramides…). Ici, changer le fond en clair rendrait le texte blanc illisible.

Conséquence pour le nouveau fond de marque : il doit rester assez sombre pour le texte blanc. Le blanc sur `#E73622` donne un contraste de 3,9:1 (insuffisant pour le texte courant, WCAG AA demande 4,5:1) ; sur `#B9271B`, 6,0:1. Le fond d'application devient donc un dégradé **rouge profond** (`#B9271B` vers un rouge plus sombre), qui garde tout texte blanc lisible ; le rouge vif `#E73622` est réservé au logo, aux accents et aux grandes surfaces sans texte courant.

## 5. Le nouveau logo

- Fichier fourni : `LOGO DIBIE.webp`, à la racine du projet.
- **Ce n'est pas un WebP** : le contenu est un PNG (766 × 412 px) avec une extension trompeuse. Il est copié sous son vrai format, sans retouche (`public/assets/brand/dibie-logo-original.png`).
- **Fond blanc opaque** (vérifié pixel par pixel) : posé sur le fond rouge ou sur une carte colorée, il afficherait un rectangle blanc. Une version à fond transparent est produite en retirant uniquement le blanc extérieur à l'ovale ; les lettres blanches ne sont pas touchées (détail dans `docs/DIBIE_DESIGN_SYSTEM.md`).
- Il n'existe **pas de version vectorielle** fournie. Conformément à la mission, aucune vectorisation approximative n'est faite : une vraie vectorisation demande le fichier source du graphiste (AI, SVG, PDF) ou un redessin validé par le propriétaire. Les déclinaisons sont produites par redimensionnement de l'original.
- À la plus petite taille (favicon 32 px), l'inscription n'est plus lisible : c'est une limite du logo horizontal, pas un défaut de l'intégration. Voir la question ouverte du § 9.

## 6. Risques de régression

| Risque | Mesure |
|---|---|
| Tests bout en bout qui cherchent des classes CSS (`.profiles__card`, `.student-dashboard__back`…) | Garder toutes les classes existantes ; ajouter des classes, ne pas en retirer |
| Tests de débordement horizontal (`presentation.spec.js`) | Vérifier chaque écran modifié sur 320, 375, 768 et 1280 px |
| Hors ligne : polices ou logo chargés depuis Internet | Polices et logo embarqués dans le build, donc précachés par le service worker |
| Poids du build (limite du projet : 500 Ko gzip) | Polices variables limitées aux sous-ensembles latin et latin étendu ; logo en WebP |
| Lisibilité du texte blanc sur le nouveau fond | Fond rouge profond (§ 4) |
| Grilles de jeu (mots croisés, mots mêlés) | Ne pas changer leur logique ni leurs dimensions ; changer seulement les couleurs |
| Pas de routeur : une route `/design-system` n'existe pas d'elle-même | Écran choisi d'après l'adresse au démarrage, hors navigation élève (§ 8) |

## 7. Possibilités de modernisation retenues

- Jetons de design en variables CSS dans un seul fichier, chargés avant tous les autres.
- Polices Nunito (titres) et Inter (texte) embarquées via les paquets `@fontsource-variable` : fichiers `woff2` locaux, servis hors ligne.
- Bibliothèque de composants `Dibie*` dans `src/components/dibie/`, avec un seul fichier CSS.
- Remplacement des couleurs de l'ancienne identité par les jetons, fichier par fichier.
- Base d'accessibilité commune : contour de focus visible, zones tactiles d'au moins 44 px, `prefers-reduced-motion`.

## 8. Plan d'exécution

1. **Design system** : `src/styles/tokens.css`, polices locales, composants `Dibie*`, documentation (`docs/DIBIE_DESIGN_SYSTEM.md`, `docs/DIBIE_COMPONENT_LIBRARY.md`).
2. **Écran de référence** `DesignSystemShowcase`, ouvert par `/design-system` ou `/#design-system`, jamais proposé dans la navigation des élèves ; vérification visuelle par capture avec Playwright.
3. **Logo** : `public/assets/brand/` (original, en-tête, petit format, icônes PWA, favicon), composant `DibieLogo`, remplacement du titre texte `DIBIÈ`, du favicon, des icônes et des couleurs du manifeste.
4. **Harmonisation** : fond de marque, couleurs d'accent et boutons de tous les fichiers CSS passés aux jetons.
5. **Écrans clés** refaits avec les composants : profils, tableau de bord élève.
6. **Niveaux** : couleur et repère visuel par niveau (jeton), plus grandes cibles tactiles en SIL-CP.
7. **Contrôles** : lint, tests unitaires, build, tests bout en bout sur trois tailles d'écran, hors ligne ; `docs/VALIDATION_REFONTE_DIBIE.md`.
8. **Instructions permanentes** dans `Claude.md`.

## 9. Points à faire confirmer par le propriétaire

- **Bord inférieur du logo** : l'image fournie montre un trait horizontal et un petit trait vertical en bas à droite de l'ovale, qui semblent venir de l'export (un calque mal découpé). Le logo est intégré tel quel, sans correction, conformément à la règle « ne pas modifier le logo ». Un fichier propre, et si possible vectoriel, est à demander au graphiste.
- **Petites tailles** : le favicon reprend l'ovale entier réduit. Si une version courte du logo existe (un « D » rouge, par exemple), elle serait plus lisible en 16 et 32 px.
