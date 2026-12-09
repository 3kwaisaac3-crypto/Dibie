# Validation de la refonte de l'identité visuelle

Date : 2026-12-07. Branche : `feature/identite-visuelle` (depuis `main` 2efe1e4), **non commitée** : rien n'est enregistré dans Git sans l'accord d'Isaac.

## 1. Ce qui a été fait

| Phase | Résultat |
|---|---|
| Audit | `docs/AUDIT_IDENTITE_VISUELLE_DIBIE.md` |
| Design system | Jetons `src/styles/tokens.css` ; polices Nunito et Inter embarquées ; base globale `src/index.css` ; `docs/DIBIE_DESIGN_SYSTEM.md` |
| Composants | 13 composants `Dibie*` et utilitaires de niveau dans `src/components/dibie/` ; `docs/DIBIE_COMPONENT_LIBRARY.md` |
| Écran de référence | `src/pages/DesignSystemShowcase.jsx`, ouvert par `/design-system` ou `/#design-system`, chargé à part, absent de la navigation des élèves |
| Logo | `public/assets/brand/` (original, principal, en-tête, petit format, favicons, icône iOS), icônes PWA remplacées, `favicon.svg`, manifeste et `index.html` (couleur de thème `#B9271B`) |
| Démarrage | Écran de démarrage (logo sur fond de marque) dans `index.html`, chargement des jeux avec `DibieLoader` |
| Interfaces | Ancien violet remplacé par les jetons dans 26 fichiers CSS existants et 3 pages ; accueil (profils) et tableau de bord élève redessinés selon l'écran de référence ; espaces adultes ramenés au fond de marque (couleur de rôle gardée en accent) ; fond de la grille de mots croisés neutre |
| Niveaux | Numéro, symbole et couleur par niveau ; en SIL-CP, cartes de jeu et boutons agrandis ; en CM1-CM2, grille de jeux plus dense |
| Accessibilité | 5 contrastes insuffisants corrigés (voir § 3) ; anneau de focus double blanc et bleu, visible sur blanc comme sur rouge ; cibles de 44 px sur les nouveaux boutons ; `prefers-reduced-motion` |
| Instructions permanentes | Section « Identité visuelle et Design System » ajoutée à `Claude.md` ; ligne ajoutée à `PROJECT_STATUS.md` |

## 2. Contrôles visuels (Edge, captures réelles)

Captures prises sur le serveur de développement, avec un profil élève CE1-CE2 ou SIL-CP.

| Écran | 1 280 px | 768 px | 375 px | 320 px | Débordement horizontal | Erreur JavaScript |
|---|---|---|---|---|---|---|
| Écran de référence `/design-system` | ✓ | ✓ | ✓ | ✓ | aucun | aucune |
| Profils (accueil) | ✓ | | ✓ | | aucun | aucune |
| Tableau de bord élève (CE1-CE2, SIL-CP) | ✓ | | ✓ | | aucun | aucune |
| Écrans de choix des 14 jeux, données personnelles | ✓ | | | | aucun | aucune |
| 13 jeux en cours de partie | ✓ | | ✓ | | aucun | aucune |
| Espace adulte : rôles, Enseignant, Parent, Admin | ✓ | | | | | aucune |

Constats corrigés pendant la vérification :

- Logo de l'accueil sorti de la carte (largeur en pourcentage de son propre conteneur) : largeur fixée sur le conteneur.
- Sélecteur de langue actif invisible sur le nouveau fond clair du tableau de bord : pastille blanche, bouton actif rouge.
- En-tête de l'écran de référence trop haut sur téléphone en position fixe : il défile avec la page sous 760 px.
- Statistiques du tableau de bord en 2 + 1 sur téléphone : trois colonnes.
- Anneau de focus bleu invisible sur le rouge (luminances presque égales) : anneau double.
- Panneau bleu-gris derrière la grille de mots croisés, reste de l'ancienne charte : fond général.

Comparaison avec l'écran de référence : mêmes couleurs, polices, rayons, boutons en pastille, cartes blanches et icônes dans un ovale. Les écrans de jeu gardent leur balisage d'origine (§ 5).

## 3. Contrastes corrigés

| Élément | Avant | Après |
|---|---|---|
| Boutons « Commencer » et « Terminer » des mots croisés | blanc sur `#4CAF50` : 2,78:1 | blanc sur `#16804D` : 4,97:1 |
| Bouton de l'espace Enseignant en ligne | blanc sur `#2196F3` : 3,12:1 | blanc sur `#2A64A8` : 6,02:1 |
| Bouton de l'espace Parent en ligne | blanc sur `#E65100` : 3,79:1 | blanc sur `#8A5A00` : 5,93:1 |
| Étiquette de carte « mot » (Mémoire FR ↔ EN) | blanc sur `#C0A000` : 2,54:1 | blanc sur `#8A5A00` : 5,93:1 |
| Case révélée (nombres croisés) | `#E65100` sur `#FFE0B2` : 2,99:1 | `#8A5A00` sur `#FFE0B2` |
| Texte accent violet sur blanc (titres, liens) | `#667eea` : 3,66:1 | `#B9271B` : 6,23:1 |

Restent sous 4,5:1 seulement des boutons **désactivés** (`:disabled`), que WCAG ne vise pas.

## 4. Tests automatiques

| Contrôle | Avant la refonte | Après |
|---|---|---|
| `npm run lint` | propre | propre |
| `npm test` (unitaires) | 596 réussis, 3 sautés, 0 échec | voir § 4.1 |
| `npm run build` | réussi ; JS principal 286,1 Ko gzip | réussi ; JS principal 288,7 Ko gzip (+2,6 Ko) ; écran de référence dans un fichier à part (5,1 Ko gzip) |
| Service worker du build | | les 4 polices et les 10 fichiers du logo sont dans la liste mise en cache hors ligne |
| `npm run test:e2e` | | voir § 4.1 |

Nouveau fichier de tests de bout en bout : `e2e/identite-visuelle.spec.js` (titre de l'accueil = logo, proportions du logo, absence de l'ancien violet en couleur calculée, écran de référence par les deux adresses, fenêtre modale au clavier, exemple de jeu jouable, écran de référence absent de la navigation des élèves).

Test modifié : `e2e/hors-ligne.spec.js`, nom court attendu du manifeste `DIBIÈ` → `Dibiè` (inscription du nouveau logo).

### 4.1 Résultats

Exécution complète du 2026-12-07 (Edge, ordinateur 1 280, tablette 768, téléphone 375, plus le build hors ligne) :

| Suite | Réussis | Échoués | Ignorés |
|---|---|---|---|
| Unitaires (`npm test`) | 596 | 0 | 3 |
| Bout en bout (`npx playwright test`, 628 tests, 1 h 06) | 598 | 1 | 29 |

L'unique échec, « Icône du site déclarée et disponible » (`e2e/presentation.spec.js`, projet ordinateur), vient de l'ancienne version du test, chargée avant sa correction : elle attendait un seul `<link rel="icon">`, alors que la page en déclare maintenant trois (PNG 32, PNG 48, SVG). Le test réécrit (commit 0c2891c) vérifie chaque icône déclarée et passe sur les trois tailles d'écran. Aucune régression d'origine applicative. Les 29 tests ignorés le sont par leurs propres conditions `test.skip` (contrôle réservé à l'ordinateur, `DIBIE_CSV_DIR` non défini, contenu pédagogique pas encore validé), indépendantes de la refonte.

## 5. Limites restantes

- **Logo vectoriel** : aucun fichier source n'a été fourni ; les déclinaisons sont des réductions de l'image d'origine. Un SVG fidèle est à demander au graphiste.
- **Trait d'export** : l'image d'origine montre un léger trait horizontal et vertical en bas à droite de l'ovale. Laissé tel quel (le logo n'est pas retouché).
- **Favicon 16 et 32 px** : l'ovale entier réduit ; l'inscription n'y est plus lisible. Une version courte du logo serait préférable si le graphiste en a une.
- **Écrans de jeu** : couleurs passées aux jetons, mais balisage et CSS d'origine gardés (les 600 tests de bout en bout s'appuient sur leurs classes). Les réécrire avec les composants `Dibie*` se fait jeu par jeu, une pull request chacun, en gardant les classes et textes lus par les tests. Fait : Grilles du maître, Mots mêlés, Mots croisés, Pyramides, Nombres croisés, Anagrammes, Quiz, L'intrus, Calcul mental, Définitions, Paires, Mémoire, Tables-mémoire, Mystères (2026-12-08 et 09 ; Pyramides et Nombres croisés partagent les écrans `pyramid-*`, portés par la classe `py-screen`). Plus aucun jeu à refaire (Mystères aussi) : ils partagent les classes `anagram-*`, `pairs-*`, `quiz-*` et leurs feuilles : son ancien dessin y est gardé par `:where(:not(.an-screen *))` (sans poids), le nouveau (Anagrammes, Quiz) est sous `:where(.an-screen)` ; un jeu refait ajoute simplement `an-screen` à ses écrans.
- **Couleurs encore écrites en dur** dans les CSS des jeux : gris, verts, oranges, rouges d'erreur, couleurs de paires. Elles ne viennent pas de l'ancienne identité ; leur passage aux jetons peut se faire au fil des retouches.
- **Espace Admin et Parent** : styles écrits dans le JSX (`style={{…}}`) ; seul le fond a été changé.
- **Vrai téléphone** : essai concluant (Isaac, 2026-12-08, sur https://dibie.vercel.app) : PWA installée avec la nouvelle icône, puis mode avion (polices et logo hors ligne).
- **Adresse `/design-system` sur Vercel** : servie par la réécriture de `vercel.json` (vers `index.html`) ; vérifiée en ligne le 2026-12-08 ; `/#design-system` marche partout, même sans elle.
