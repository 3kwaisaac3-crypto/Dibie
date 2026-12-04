# L'école de chaque classe — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** : chaque classe porte son école (nom, ville, région, département, arrondissement, type), visible dans la vue admin et l'export CSV.

**Architecture** : l'école est un objet `school` du document de la classe. `src/data/cameroun.js` donne les subdivisions pour les listes ; `src/sync/school.js` (pur) valide et nettoie la saisie ; `teacherService` l'écrit ; un composant de formulaire sert à la création et à « Compléter l'école ».

**Tech Stack** : React 18, Firebase 13.4 (Firestore), `node --test`, `@firebase/rules-unit-testing`.

**Spec** : `docs/superpowers/specs/2026-12-04-ecole-des-classes-design.md`.

## Global Constraints

- Rien ne change pour les élèves ni pour les jeux. Firebase non configuré : aucune section en ligne, aucune requête.
- Limites : `name` 1 à 80, `town` 1 à 60, `region` 1 à 40, `department` 1 à 60, `district` ≤ 60 ou `null`, `type` ∈ `francophone` | `anglophone` | `bilingue`.
- Textes en français et en anglais ; cibles ≥ 44 px ; lisible à 320 px ; CSV : neutralisation des formules (`toCsv`) inchangée.
- Fichier JS principal ≤ 300 Ko compressé (287,1 Ko au départ) : au-delà, charger `cameroun.js` par `import()` dynamique avec la section enseignant.
- Commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Changement de région après avoir choisi un département et un arrondissement : les deux se vident, jamais de combinaison incohérente envoyée. → Tâche 2.
2. Nom d'école fait seulement d'espaces : refusé avec un message, pas d'erreur générale. → Tâche 2.
3. Ancienne classe sans école : la liste, la vue admin et le CSV s'affichent sans « undefined » ; le bouton « Compléter l'école » apparaît. → Tâches 3 et 4.
4. Un autre enseignant, un élève ou l'admin ne peuvent pas ajouter ni changer l'école ; l'enseignant ne peut pas la changer une fois mise. → Tâche 1.
5. Nom d'école commençant par `=` : neutralisé dans le CSV. → Tâche 3.

---

### Task 1: Règles Firestore

**Files:** Modify `firestore.rules`, `firestore-rules/rules.test.js` (le helper `classe` reçoit un `school` valide).

**Interfaces:** Produces `isSchoolOk(s)` : exactement les 6 champs `name, town, region, department, district, type`, aux limites des contraintes globales.

- [ ] **Step 1: Write failing tests** : `classe sans école, école incomplète, champ en plus, type inconnu, nom de 81 signes : création refusée` ; `district null accepté` ; `enseignant : ajoute l'école à une classe qui n'en a pas ; ne peut plus la changer ensuite` ; `autre enseignant, admin, anonyme : n'ajoutent pas d'école` ; `renommer une classe avec école reste permis`.
- [ ] **Step 2: Run, expect FAIL** — `npm run test:rules`
- [ ] **Step 3: Implement** : `school` dans les clés de création (obligatoire, `isSchoolOk`) ; deuxième `allow update` : enseignant de la classe, `affectedKeys().hasOnly(['school'])`, `!('school' in resource.data)`, `isSchoolOk`.
- [ ] **Step 4: Run, expect PASS** — `npm run test:rules`
- [ ] **Step 5: Commit** — `Ajoute l'école aux règles des classes`

### Task 2: Subdivisions du Cameroun et saisie de l'école

**Files:** Create `src/data/cameroun.js`, `src/data/cameroun.test.js`, `src/sync/school.js`, `src/sync/school.test.js`. Modify `src/sync/teacherService.js` et son test.

**Interfaces:**
- `REGIONS: { name: string, departments: { name: string, districts: string[] }[] }[]` ; `departmentsOf(region): string[]` ; `districtsOf(region, department): string[]` (inconnu → `[]`). Noms français accentués, casse normale, tirés de `docs/superpowers/specs/2026-12-04-cameroun-subdivisions-brut.json`.
- `SCHOOL_TYPES = ['francophone', 'anglophone', 'bilingue']` ; `cleanSchool(input): school` (espaces réduits, longueurs coupées, `district` vide ou « absent » → `null`) ; lève `{ code: 'invalid-school' }` si un champ obligatoire est vide, si la région est inconnue, si le département n'est pas de la région, si l'arrondissement n'est pas du département, ou si le type est inconnu.
- `createClass(ctx, { name, level, subsystem, className, school })` passe `school` par `cleanSchool` ; `setClassSchool(ctx, classId, school, { timeoutMs })` ; `listMyClasses` renvoie `school` ou `null` ; message `invalid-school` : « Complétez le nom, la ville, la région, le département et le type d'école. » (fr et en).

- [ ] **Step 1: Write failing tests** : `cameroun : 10 régions, 58 départements, 360 arrondissements, aucun nom vide ni en double dans un même département, aucune majuscule intégrale` ; `Mfoundi a 7 arrondissements, Wouri 6` ; `cleanSchool : nettoie les espaces ; district vide → null` ; `refuse un nom fait d'espaces, une ville vide, un département d'une autre région, un arrondissement d'un autre département, un type inconnu` ; `createClass : écrit school nettoyé ; sans école → invalid-school, rien d'écrit` ; `setClassSchool : updateDoc de la classe avec le seul champ school` ; `listMyClasses : classe sans école → school null`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/data/cameroun.test.js src/sync/school.test.js src/sync/teacherService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute les subdivisions du Cameroun et la saisie de l'école`

### Task 3: Vue admin et export CSV

**Files:** Modify `src/sync/adminService.js` et son test, `src/components/AdminCloud.jsx`.

**Interfaces:** `listAllClasses` renvoie `school` ou `null` ; `scoresToCsv` ajoute en tête les colonnes `École;Ville;Région;Département;Arrondissement;Type d'école` (vides sans école). La vue admin affiche sur chaque classe `nom · ville · région · type`, ou « École non renseignée ».

- [ ] **Step 1: Write failing tests** : `scoresToCsv : colonnes de l'école ; classe sans école → colonnes vides, aucun « undefined » ; nom d'école « =x » neutralisé` ; `listAllClasses : school ou null`. Adapter le test existant de l'en-tête.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/adminService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Affiche l'école dans la vue admin et l'export CSV`

### Task 4: Formulaire enseignant et page Données personnelles

**Files:** Create `src/components/SchoolFields.jsx`. Modify `src/components/TeacherCloud.jsx`, `src/styles/TeacherCloud.css`, `src/pages/PrivacyPage.jsx`, `docs/consentement-parents.md`.

**Interfaces:** `SchoolFields({ value, onChange })` : six champs ; changer la région vide le département et l'arrondissement, changer le département vide l'arrondissement ; l'arrondissement propose « Absent de la liste ». Dans `TeacherCloud` : champs obligatoires dans « Créer une classe », préremplis avec l'école de la classe la plus récente ; sur une classe sans école, « Compléter l'école » ouvre les mêmes champs et appelle `setClassSchool`, avec la mention « Vérifiez bien : l'école ne pourra plus être modifiée ici. ». La page Données personnelles et le consentement citent l'école, la ville, la région, le département, l'arrondissement et le type.

- [ ] **Step 1** : e2e existants (`enseignant-en-ligne`, `donnees-personnelles`) comme garde-fous ; ajouter à `e2e/donnees-personnelles.spec.js` l'attente du mot « école » (échoue avant).
- [ ] **Step 2: Run, expect FAIL** — `npx playwright test e2e/donnees-personnelles.spec.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/donnees-personnelles.spec.js e2e/enseignant-en-ligne.spec.js e2e/admin-en-ligne.spec.js`
- [ ] **Step 5: Commit** — `Demande l'école à la création d'une classe`

### Task 5: Parcours, relecture, mise en ligne

- [ ] **Step 1: Parcours sur l'émulateur** (script hors dépôt) : créer une classe avec école ; changer de région vide les listes suivantes ; deuxième classe préremplie ; classe ancienne (posée sans école par le script) complétée une fois ; vue admin et CSV montrent l'école ; un élève rejoint comme avant.
- [ ] **Step 2** : `npm run build`, fichier principal ≤ 300 Ko compressé.
- [ ] **Step 3: Relecture finale** par un relecteur neuf ; corriger les points importants, test d'abord.
- [ ] **Step 4: Après accord d'Isaac** : déployer sur Vercel **puis** les règles (l'ancienne application ne sait pas envoyer l'école), pull request, essai réel, `PROJECT_STATUS.md`.
