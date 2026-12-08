# Bibliothèque de composants Dibiè

Composants React du Dibiè Design System, dans `src/components/dibie/`. Styles : `src/styles/dibie-components.css` (chargé par l'import de la bibliothèque). Démonstration vivante : `/design-system`.

```jsx
import { DibieButton, DibieCard, DibieLogo } from '../components/dibie'
```

Importer la bibliothèque **avant** le CSS de la page, pour que la page puisse affiner un composant.

## Tons

Plusieurs composants prennent un `tone` : `brand` (défaut), `success`, `info`, `warning`, `creative`, `error`, `neutral`, `level-1`, `level-2`, `level-3`. La classe `dibie-tone-<ton>` définit trois variables locales réutilisables dans le CSS d'une page : `--tone` (surface), `--tone-text` (texte), `--tone-light` (fond doux).

## Composants

### DibieLogo

Seul point d'affichage du logo officiel.

| Prop | Défaut | Rôle |
|---|---|---|
| `size` | `'md'` | `'lg'` (120 px), `'md'` (56 px), `'sm'` (32 px) : choisit aussi le fichier le plus léger |
| `height` | selon `size` | Hauteur en px ; la largeur suit le rapport du logo |
| `alt` | `'Dibiè'` | Texte de remplacement |

Sert un WebP avec repli PNG. Exporte aussi `LOGO_RATIO`.

### DibieButton

| Prop | Défaut | Rôle |
|---|---|---|
| `variant` | `'primary'` | `primary` (rouge profond), `secondary` (contour rouge), `ghost`, `onBrand` (sur fond rouge), `success`, `danger` |
| `size` | `'md'` | `md` (44 px min.), `lg` (56 px, action principale, SIL-CP) |
| `fullWidth` | `false` | Toute la largeur |
| `icon` | | Icône décorative avant le texte (masquée aux lecteurs d'écran) |

Les autres props (`onClick`, `disabled`, `type`, `aria-*`) passent au `<button>`.

La `ref` est transmise au `<button>` (pour y placer le focus).

### DibieCard

Surface blanche arrondie. `as` (`'div'`, `'section'`, `'article'`), `padding` (`sm`, `md`, `lg`), `tone` (bord supérieur coloré).

### DibieHeader

En-tête d'écran : logo, `title` (h1), `subtitle`, `actions`. `variant` : `brand` (bandeau rouge) ou `light`. `showLogo`, `logoSize`.

### DibieNavigation

`items` (`[{ id, label, icon }]`), `active`, `onSelect(id)`, `label` (nom accessible du `<nav>`). `layout` : `tabs` (onglets en pastille, défilent sur petit écran) ou `bar` (barre du bas pour téléphone). L'élément actif porte `aria-current="page"`.

### DibieLevelCard

Carte de niveau scolaire : numéro, symbole, couleur, libellé, indication. `level` (`'SIL-CP'`, `'CE1-CE2'`, `'CM1-CM2'`), `label` (libellé affiché, par exemple `libelleNiveau(level, language)`), `language`, `selected`, `onClick` (bouton avec `aria-pressed` si fourni).

### DibieGameCard

Accès à un jeu : `icon`, `name`, `description`, `badge`, `tone`, `disabled`, `onClick`. Le tableau de bord élève utilise le même dessin avec ses classes historiques (`.game-card`), gardées pour les tests.

### DibieProgress

Barre `role="progressbar"` avec valeur écrite. `value`, `max`, `label`, `valueText` (texte lu et affiché, par exemple « Question 2 sur 5 »), `tone`.

### DibieBadge

Pastille : `tone`, `icon`, contenu.

### DibieModal

Fenêtre modale sur `<dialog>` natif : focus piégé, Échap, retour du focus. `open`, `onClose`, `title`, `actions`, `closeLabel`, `role` (`"alertdialog"` pour une confirmation qui attend une réponse, comme « Nouvelle grille ? » des mots croisés), `className`. Un clic sur le voile ferme.

### DibieFeedback

Message de retour : `tone` (`success`, `error`, `info`, `warning`, `creative`), `title`, `icon`, contenu. Toujours une icône et un texte. `role="alert"` pour une erreur, `role="status"` sinon.

### DibieLoader

Chargement : ovale qui pulse et texte. `label`, `onBrand` (texte blanc sur fond rouge). Utilisé par `src/App.jsx` pendant le chargement des jeux.

### DibieEmptyState

Rien à afficher encore : `icon`, `title`, `message`, `action`.

## Utilitaires de niveau (`levels.js`)

- `LEVEL_META` : numéro, symbole, ton, titre et indication (FR et EN) de chaque niveau.
- `levelMeta(level)` : l'entrée du niveau, ou `null`.
- `levelClass(level)` : `'dibie-level dibie-level--1'`, etc., à poser sur un écran d'élève.

## Où les composants sont utilisés

| Composant | Écrans |
|---|---|
| `DibieLogo` | Profils (accueil), connexion, tableau de bord élève, écran de référence |
| `DibieLoader` | Chargement des jeux et des espaces adultes (`App.jsx`) |
| `levelClass` | Tableau de bord élève |
| Tous | Écran de référence `/design-system` |

Les écrans de jeu existants gardent leur balisage et leurs classes (sur lesquels reposent les tests de bout en bout) ; leurs styles ont été passés aux jetons du design system. Les réécrire avec les composants est la suite logique, écran par écran, quand chacun est retouché.
