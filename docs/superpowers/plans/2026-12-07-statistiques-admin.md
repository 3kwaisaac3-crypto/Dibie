# Statistiques de l'espace Admin — conception et plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (exécution directe choisie par Isaac le 2026-12-07).

**Goal** : l'admin voit, d'un bouton, le nombre d'écoles, de classes, d'élèves et d'élèves actifs, avec les parties jouées, par région, par type d'école et par école, et peut exporter le tableau par école en CSV. Cela suit le pilote et prépare les abonnements.

**Décisions d'Isaac** (2026-12-07) : exécution directe ; **actif = au moins une partie dans les 7 derniers jours**.

**Architecture** : tout est calculé dans le navigateur de l'admin, à partir de données déjà en ligne : les classes (avec leur école) et le résumé `stats` de chaque élève. Aucune règle Firestore, aucune écriture. `src/sync/adminStats.js` (pur) calcule ; `adminService.js` lit ; `AdminStats.jsx` affiche, dans `AdminCloud`.

**Tech Stack** : React 18, Firebase 13.4 (lecture), `node --test`, Playwright.

## Global Constraints

- Lecture seule. Rien ne se calcule tout seul : un bouton « Calculer » (chaque calcul relit tous les élèves, soit environ 1 lecture par élève, sur 50 000 par jour gratuits).
- Même identité d'école pour les regroupements : nom et ville, **sans accents, sans casse, espaces et ponctuation réduits**. Le tableau par école le dit à l'écran.
- Classe sans école (ancienne) : comptée dans les totaux de classes et d'élèves, sous « Non renseignée » par région et par type, jamais dans le nombre d'écoles.
- Aucun nom d'élève, aucun code enfant dans l'écran ni dans le CSV (cellules passées par `toCsv`).
- Textes en français et en anglais ; lisible à 320 px ; fichier principal ≤ 300 Ko compressé (285,9 Ko ; l'espace Admin est chargé à part).
- Commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Mêmes écoles écrites différemment (« EP Bastos » / « ep  bastos », avec ou sans accents) : une seule école. → Tâche 1.
2. Élève sans résumé, avec une date illisible, ou sans partie : jamais « NaN » ni erreur, compté inactif. → Tâche 1.
3. Aucune classe, ou classe sans élève : tableaux vides propres, totaux à zéro. → Tâches 1 et 3.
4. Un enseignant ne voit pas les statistiques ; un compte non admin non plus. → déjà garanti par les règles (lecture admin seulement) ; vérifié au parcours.
5. Écran de 320 px : tableaux lisibles sans défilement horizontal. → Tâche 3.

---

### Task 1: Calcul des statistiques

**Files:** Create `src/sync/adminStats.js`, `src/sync/adminStats.test.js`.

**Interfaces:**
- `schoolKey(school): string | null` : nom et ville normalisés (`null` si école absente).
- `computeAdminStats(classes, studentsByClass, now = new Date(), { activeDays = 7 }): { totals, byRegion, byType, bySchool }` :
  - `classes` : liste de `listAllClasses` ; `studentsByClass` : `{ [classId]: student[] }` (élèves de `listStudents`, avec `stats` ou `null`) ;
  - `totals` : `{ schools, classes, students, activeStudents, games, classesWithoutSchool }` ;
  - `byRegion`, `byType` : `{ name, schools, classes, students, activeStudents, games }[]`, triés par élèves décroissants puis nom ; région ou type inconnu : `name: null` (affiché « Non renseignée ») ;
  - `bySchool` : `{ key, name, town, region, type, classes, students, activeStudents, games }[]`, mêmes tris ; `name` et `town` sont ceux de la première classe rencontrée.
  - Élève actif : `stats.lastDate` lisible et dans les `activeDays` derniers jours avant `now` ; `games` = `stats.games` si entier ≥ 0, sinon 0.

- [ ] **Step 1: Write failing tests** : un test par ligne du Review Focus 1 à 3 ; totaux d'un petit jeu de données (2 écoles, 3 classes dont une sans école, 5 élèves) ; limite exacte des 7 jours ; tri.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/adminStats.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute le calcul des statistiques de l'espace Admin`

### Task 2: Lecture et export CSV

**Files:** Modify `src/sync/adminService.js`, `src/sync/adminService.test.js`.

**Interfaces:** `loadAdminStats(ctx, now?, { timeoutMs }): Promise<stats>` : `listAllClasses`, puis `listStudents` de chaque classe (en parallèle), puis `computeAdminStats` ; une lecture en échec fait échouer l'ensemble avec son code. `schoolsToCsv(stats): string` : colonnes `École;Ville;Région;Type d'école;Classes;Élèves;Élèves actifs (7 jours);Parties`, une ligne par école.

- [ ] **Step 1: Write failing tests** (faux `ctx` du fichier existant) : `loadAdminStats` lit les élèves de chaque classe et calcule ; `permission-denied` remonté ; `schoolsToCsv` : colonnes, école « =x » neutralisée, aucun nom d'élève.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/adminService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Lit les élèves de toutes les classes pour les statistiques`

### Task 3: Écran des statistiques

**Files:** Create `src/components/AdminStats.jsx`, `src/styles/AdminStats.css`. Modify `src/components/AdminCloud.jsx`.

**Interfaces:** `AdminStats({ ctx })` dans `AdminCloud` (quand les classes sont lues) : bouton « Calculer les statistiques » (avec la mention du coût en lectures) ; puis cartes (écoles, classes, élèves, élèves actifs, parties), tableaux par région, par type et par école, mention du regroupement des noms, « Actualiser » et « Exporter le tableau par école (CSV) » ; chargement, erreur avec « Réessayer ». Tableaux empilés sous 600 px, boutons qui gardent leur couleur au toucher.

- [ ] **Step 1: Write failing tests** : e2e `sans configuration : espace Admin inchangé` (garde-fou existant).
- [ ] **Step 2: Run** — `npx playwright test e2e/admin-en-ligne.spec.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/admin-en-ligne.spec.js`
- [ ] **Step 5: Commit** — `Ajoute les statistiques à l'espace Admin`

### Task 4: Parcours, relecture, mise en ligne

- [ ] **Step 1: Parcours sur l'émulateur** à 320 px : 2 enseignants, 3 classes (une même école écrite deux façons, une ancienne sans école), élèves actifs et inactifs (dates posées par le script), l'admin calcule : totaux exacts, regroupement, export CSV sans nom d'élève ; un compte non admin ne voit rien.
- [ ] **Step 2** : taille, syntaxe CSS du build.
- [ ] **Step 3: Relecture finale** par un relecteur neuf ; corriger l'important, test d'abord.
- [ ] **Step 4: Après accord d'Isaac** : pull request, Vercel (aucune règle à déployer), essai réel, `PROJECT_STATUS.md`.
