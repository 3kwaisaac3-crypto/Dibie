# L'école de chaque classe — conception (2026-12-04)

Complément de `2026-11-30-sauvegarde-en-ligne-design.md`, à réaliser avant le lot 4. Approuvé par Isaac le 2026-12-04.

## Pourquoi

Sans l'école, impossible de savoir combien d'écoles utilisent Dibiè, combien d'élèves actifs compte chacune, ni de préparer une licence annuelle par école.

## Objectifs, non-objectifs, anti-objectifs

- **Objectifs** : chaque classe porte son école et sa localisation ; elles apparaissent dans la vue admin et l'export CSV.
- **Non-objectifs** : liste officielle des écoles avec code, abonnements, tarifs (plus tard).
- **Anti-objectifs** : demander quoi que ce soit à un enfant ; un enseignant bloqué parce que son arrondissement manque dans la liste ; ralentir un jeu.

## Approches envisagées

- **École sur la classe (retenue)** : saisie une fois par l'enseignant ; les élèves en héritent par le code de classe.
- École sur l'élève : saisie par les enfants, données plus identifiantes. Écartée.
- Table d'écoles avec code : meilleure pour les abonnements, mais il faut d'abord constituer la liste. Reportée ; la saisie libre du nom suffit pour le pilote.

## Données

`classes/{classId}.school` :

| Champ | Saisie | Règle |
|---|---|---|
| `name` | texte, obligatoire | 1 à 80 signes |
| `town` | texte, obligatoire (ville ou village) | 1 à 60 signes |
| `region` | liste, obligatoire (10) | texte, 1 à 40 signes |
| `department` | liste selon la région, obligatoire (58) | texte, 1 à 60 signes |
| `district` | liste selon le département (360 arrondissements), avec « Absent de la liste » | texte de 60 signes au plus, ou `null` |
| `type` | liste, obligatoire | `francophone`, `anglophone` ou `bilingue` |

Le `subsystem` de la classe (`fr` ou `en`) ne change pas : une école bilingue a des classes des deux.

## Comportement

- **Créer une classe** : l'école est obligatoire. À partir de la deuxième classe, les champs sont préremplis avec l'école de la classe la plus récente.
- **Classes déjà créées** : bouton « Compléter l'école ». L'application permet d'ajouter l'école une fois, pas de la modifier ensuite (une correction se fait dans la console).
- **Vue admin** : nom de l'école, ville, région et type sur chaque classe.
- **Export CSV** : colonnes École, Ville, Région, Département, Arrondissement, Type d'école.
- **Élèves** : rien ne change, rien à saisir.
- **Règles Firestore** : école obligatoire et bornée à la création ; ajout autorisé à l'enseignant seulement si la classe n'en a pas. Visible par l'enseignant de la classe et l'admin seulement.
- **Page « Données personnelles » et consentement** : ajouter l'école, la ville et la localisation. À faire relire par un juriste (déjà prévu).

## Source des subdivisions

- Tableau d'osidimbea.cm (`https://www.osidimbea.cm/collectivites/liste-communes/`), extrait brut dans `2026-12-04-cameroun-subdivisions-brut.json` : 10 régions, 58 départements, 360 arrondissements.
- Ces trois totaux concordent avec Wikipédia (« Subdivision territoriale du Cameroun »).
- Noms recoupés à l'œil avec la liste des communes de la Direction des impôts (`impots.cm`, annexe V) : concordance générale, avec des variantes d'orthographe. À corriger à la mise en forme : accents, casse, coquilles évidentes (par exemple « Somalomo », « Mbonge », « Douala 6e (Manoka) »).
- Les noms n'ont donc pas tous deux sources. L'option « Absent de la liste » évite de bloquer un enseignant.

## Laissé au développeur

Présentation du formulaire, mise en forme des noms.

## Bilan (2026-12-04)

Fait, fusionné (pull request n° 48), déployé et essayé par Isaac.

**Points reportés :**

- Les règles ne vérifient que la longueur des champs de l'école ; les listes sont vérifiées par l'application.
- Ouvrir « Compléter l'école » sur une autre classe efface la saisie en cours.
- La vue admin en anglais affiche le type d'école en français.
- À voir avec le juriste : école, classe et pseudonyme réunis peuvent permettre de reconnaître un enfant dans une petite école.
- Fichier principal : 291,3 Ko compressés pour une limite de 300 Ko. Avant le lot 4, charger les espaces adultes à part.
- Plus tard, pour les abonnements : liste officielle des écoles avec un code par école.

