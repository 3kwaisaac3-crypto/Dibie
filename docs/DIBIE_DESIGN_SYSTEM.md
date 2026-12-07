# Dibiè Design System

La référence graphique de Dibiè. Toute interface nouvelle ou modifiée la suit.

- **Écran de référence** : `/design-system` (réécrite vers `index.html` par `vercel.json` sur Vercel), ou `/#design-system` chez n'importe quel hébergeur. Il affiche les vrais composants : c'est la norme visuelle à laquelle comparer chaque écran.
- **Jetons** : `src/styles/tokens.css` (seul endroit où une couleur est écrite en hexadécimal).
- **Composants** : `src/components/dibie/`, documentés dans `docs/DIBIE_COMPONENT_LIBRARY.md`.
- **Audit de départ** : `docs/AUDIT_IDENTITE_VISUELLE_DIBIE.md`.

## 1. Identité de marque

### Logo

Le logo officiel est l'ovale rouge portant l'inscription blanche « Dibiè ». Il remplace l'ancien « D » blanc sur carré bleu-violet et le titre texte `DIBIÈ`.

| Fichier (`public/assets/brand/`) | Usage |
|---|---|
| `dibie-logo-original.png` | Fichier fourni par le propriétaire, copié sans retouche (il était nommé `LOGO DIBIE.webp` mais c'est un PNG à fond blanc) |
| `dibie-logo.webp` / `.png` | Logo principal, fond transparent, 756 × 393 px |
| `dibie-logo-header.webp` / `.png` | En-têtes, 360 px de large |
| `dibie-logo-small.webp` / `.png` | Petits espaces, 160 px de large |
| `favicon-32.png`, `favicon-48.png`, `apple-touch-icon.png` | Favicon, icône iOS |
| `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Icônes PWA (logo centré sur fond blanc ; zone sûre respectée pour l'icône adaptative) |
| `public/favicon.svg` | Enveloppe SVG d'une image PNG du logo, gardée pour les navigateurs qui demandent `/favicon.svg`. **Ce n'est pas une vectorisation.** |

**Fond transparent** : seul le blanc *extérieur* à l'ovale a été retiré (remplissage depuis les bords de l'image), avec un lissage du bord. Les lettres blanches, enfermées dans l'ovale, sont intactes. Le dessin, les proportions et les couleurs ne sont pas modifiés.

**Règles**

- Toujours afficher le logo avec `DibieLogo` ; jamais de logo écrit en texte, jamais une autre police.
- Ne jamais étirer : `DibieLogo` fixe la hauteur, la largeur suit le rapport 756/393.
- Taille minimale : 32 px de haut (en dessous, l'inscription n'est plus lisible).
- Fonds autorisés : blanc, fond général `#F5F6F8`, fond de marque rouge profond. Éviter les photos et les fonds rouge vif, où l'ovale disparaît.
- Une seule identité : plus aucun élément de l'ancien bleu-violet `#667eea`.

**Limite connue** : aucun fichier vectoriel n'a été fourni ; l'image d'origine montre aussi un léger trait d'export en bas à droite de l'ovale, laissé tel quel. Voir le § 9 de l'audit.

## 2. Couleurs

### Couleurs institutionnelles

| Jeton | Valeur | Usage |
|---|---|---|
| `--dibie-red` | `#E73622` | Rouge Dibiè : logo, accents, icônes, grandes surfaces **sans texte courant** |
| `--dibie-red-deep` | `#B9271B` | Rouge profond : boutons à texte blanc, liens, texte rouge |
| `--dibie-red-darker` | `#8E1D14` | Survol des boutons, bas du dégradé de marque |
| `--dibie-red-light` | `#FDE8E4` | Fonds d'accent, survol, sélection |
| `--dibie-red-muted` | `#F8CFC8` | Case active, curseur (plus marqué que le rouge clair) |
| `--dibie-white` | `#FFFFFF` | Cartes, texte sur rouge |
| `--dibie-bg` | `#F5F6F8` | Fond général des écrans clairs |
| `--dibie-gray-light` | `#D9DDE3` | Bordures et séparateurs, jamais pour du texte |
| `--dibie-gray-mid` | `#5C636A` | Texte secondaire |
| `--dibie-gray-dark` | `#343A40` | Texte principal |

### Couleurs fonctionnelles

Chaque couleur a une version « surface » (aplats, icônes, barres) et une version « texte » assez sombre pour du texte normal, ou pour un fond portant du texte blanc.

| Fonction | Surface | Texte | Fond doux |
|---|---|---|---|
| Réussite | `--dibie-success` `#20A464` | `--dibie-success-text` `#16804D` | `--dibie-success-light` |
| Information | `--dibie-info` `#3478C8` | `--dibie-info-text` `#2A64A8` | `--dibie-info-light` |
| Attention | `--dibie-warning` `#F5A623` | `--dibie-warning-text` `#8A5A00` | `--dibie-warning-light` |
| Créativité | `--dibie-creative` `#8655C7` | `--dibie-creative-text` `#6B3FAA` | `--dibie-creative-light` |
| Erreur | `--dibie-error` (= rouge profond) | | `--dibie-error-light` |

Ces couleurs complètent la marque sans la remplacer : le rouge reste la couleur des actions principales.

### Rôles sémantiques (à préférer aux couleurs brutes)

`--dibie-text`, `--dibie-text-muted`, `--dibie-text-on-brand`, `--dibie-surface`, `--dibie-surface-muted`, `--dibie-border`, `--dibie-primary`, `--dibie-primary-hover`, `--dibie-primary-soft`, `--dibie-accent`, `--dibie-focus-ring`.

### Fond de marque

`--dibie-backdrop` : dégradé `#B9271B → #8E1D14`. Il remplace l'ancien dégradé violet sur tous les écrans qui en avaient un. Il est volontairement **rouge profond** et non rouge vif : de nombreux écrans de jeu écrivent en blanc directement sur ce fond, et le blanc y garde un contraste de 6,2:1 à 9,0:1.

### Contrastes mesurés (WCAG 2.2)

| Texte sur fond | Rapport | Verdict |
|---|---|---|
| Blanc sur `#E73622` | 4,24:1 | Insuffisant pour du texte normal : grands titres seulement |
| Blanc sur `#B9271B` | 6,23:1 | AA |
| `#B9271B` sur blanc | 6,23:1 | AA |
| `#343A40` sur blanc | 11,51:1 | AAA |
| `#5C636A` sur `#F5F6F8` | 5,63:1 | AA |
| Blanc sur `#20A464` | 3,20:1 | Insuffisant → `#16804D` (4,97:1) |
| Blanc sur `#3478C8` | 4,50:1 | Limite → `#2A64A8` (6,02:1) |
| `#343A40` sur `#F5A623` | 5,68:1 | AA ; **jamais de blanc sur l'orange** |
| Blanc sur `#8655C7` | 5,08:1 | AA |

## 3. Typographie

| Rôle | Police | Graisse | Jeton de taille |
|---|---|---|---|
| Titres principaux | Nunito | 800 | `--dibie-text-3xl` (30 à 40 px selon l'écran) |
| Titres secondaires | Nunito | 800 | `--dibie-text-2xl` (28 px) |
| Sous-titres | Nunito | 700 | `--dibie-text-xl` (22 px) |
| Texte de bouton, consignes | Nunito | 800 | `--dibie-text-md` à `--dibie-text-lg` (16 à 18 px) |
| Texte courant | Inter | 400 | `--dibie-text-md` (16 px) |
| Informations secondaires | Inter | 400 | `--dibie-text-sm` (15 px) |
| Mentions | Inter | 400 | `--dibie-text-xs` (13 px), jamais pour une consigne |

Les polices sont **embarquées** (`src/assets/fonts/`, licence SIL OFL jointe) : polices variables, sous-ensembles latin et latin étendu seulement (208 Ko en tout). Le service worker les met en cache : elles s'affichent hors ligne. `font-display: swap` : le texte s'affiche tout de suite avec la police système, puis bascule.

Jetons : `--dibie-font-title`, `--dibie-font-body`, `--dibie-font-mono`.

## 4. Espacements et mise en page

- Espacements en base 4 px : `--dibie-space-1` (4) à `--dibie-space-8` (64).
- Largeur de contenu : `--dibie-content-max` (1 100 px) ; carte de formulaire : `--dibie-card-max` (460 px).
- Points de rupture : téléphone < 600 px (une colonne), tablette 600 à 1 023 px, ordinateur ≥ 1 024 px. Les grilles utilisent `auto-fill` / `auto-fit` avec `minmax(min(100%, …), 1fr)` : jamais de débordement horizontal à 320 px.

## 5. Formes et ombres

- Rayons : `--dibie-radius-sm` (8), `-md` (14), `-lg` (20, cartes), `-pill` (boutons), `-oval` (50 %, pastilles d'icônes inspirées de l'ovale du logo).
- Ombres discrètes : `--dibie-shadow-sm`, `-md`, `-lg`.
- Les icônes de jeu et de niveau sont posées dans un **ovale** de couleur douce : rappel direct du logo.

## 6. Niveaux scolaires

Une seule identité ; trois repères par niveau : **un numéro, un symbole et une couleur** (jamais la couleur seule).

| Niveau | Numéro | Symbole | Couleur | Expérience |
|---|---|---|---|---|
| SIL-CP | 1 | 🌱 | Attention (orange) | Cibles de 56 px (`--dibie-touch-large`), texte de bouton agrandi, consignes courtes |
| CE1-CE2 | 2 | 🌿 | Réussite (vert) | Équilibre texte et illustration, progression visible |
| CM1-CM2 | 3 | 🌳 | Information (bleu) | Grille de jeux plus dense, résultats détaillés |

Mise en œuvre : `src/components/dibie/levels.js` (`LEVEL_META`, `levelClass`). La classe `dibie-level--1|2|3` posée sur un écran active les adaptations (voir le tableau de bord élève).

## 7. Accessibilité

- Contraste AA pour tout texte (tableau du § 2).
- Focus clavier visible partout : contour bleu `--dibie-focus-ring` de 3 px (`src/index.css`), visible sur blanc, gris et rouge.
- Cibles tactiles d'au moins 44 px (`--dibie-touch-min`).
- Aucune information par la couleur seule : icône et texte dans `DibieFeedback`, numéro et symbole dans `DibieLevelCard`, valeur écrite dans `DibieProgress`.
- `prefers-reduced-motion` : durées à zéro, animations coupées.
- Le logo porte toujours un texte de remplacement (« Dibiè ») ; dans les écrans d'accueil, il est le contenu du titre `<h1>`.

## 8. Interactions

- Durées : `--dibie-duration-fast` (120 ms, appui), `--dibie-duration` (200 ms, survol), `--dibie-duration-slow` (360 ms, apparition) ; courbe `--dibie-ease`.
- Appui : léger rétrécissement (`scale(0.97)`). Survol des cartes : élévation de 2 à 3 px et bordure de la couleur d'accent.
- Écran de démarrage : logo sur fond de marque, apparition douce, dans `index.html` (visible avant le chargement de React, remplacé au premier rendu).

## 9. Règles pour les développements futurs

1. Couleur, taille, rayon, ombre : toujours un jeton `--dibie-*`. Une nouvelle valeur entre d'abord dans `tokens.css`, puis dans ce document.
2. Réutiliser les composants `Dibie*` ; un composant nouveau va dans `src/components/dibie/` et dans l'écran de référence.
3. Vérifier l'écran nouveau à 320, 375, 768 et 1 280 px, et le comparer à `/design-system`.
4. Rien de chargé depuis Internet : polices, images et icônes sont dans le build (hors ligne).
5. Toute modification importante du système graphique est notée ici.
