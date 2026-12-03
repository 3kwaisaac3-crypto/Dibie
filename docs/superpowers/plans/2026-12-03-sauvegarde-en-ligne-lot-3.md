# Sauvegarde en ligne — Lot 3 (tableau de bord Enseignant, suppression, vue admin) — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** :

- l'enseignant voit, pour chaque classe, ses élèves (points, parties jouées, dernier jeu, détail par jeu), la fiche de l'élève avec son code enfant, et peut supprimer un élève ;
- Isaac voit toutes les classes en lecture seule et exporte les scores d'une classe en CSV.

**Architecture** :

- Pour ne pas lire tous les scores à chaque ouverture (quota gratuit), l'appareil de l'élève écrit un résumé `stats` dans le document de l'élève après chaque envoi. Le tableau de bord lit **un seul** document par élève. Les scores eux-mêmes ne sont lus que pour une suppression ou un export.
- `src/sync/stats.js` (pur) calcule le résumé. `scoreSync.js` l'écrit. `classService.js` lit les élèves et supprime un élève. `adminService.js` lit toutes les classes et leurs scores. `csv.js` (pur) fabrique le CSV.
- Les règles Firestore ajoutent : l'écriture de `stats` par l'appareil, et la suppression d'un élève, de ses scores et de son code enfant par l'enseignant de la classe (jamais l'admin).
- Un élève supprimé : son téléphone le constate à l'envoi suivant, garde ses scores locaux et revient à « Rejoindre ma classe ».

**Tech Stack** : React 18, Firebase 13.4 (Firestore), `node --test`, `@firebase/rules-unit-testing`, Playwright.

**Spec** : `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md` (§5.3, §5.4, §5.6, §5.8 « Suppression », §9, §10). Lots 0 à 2 faits.

**Choix de Claude, par rapport à la spec** :

- **`stats` dans le document de l'élève** (absent de §5.3) : lecture du tableau de bord en une requête. Contrepartie : le résumé est calculé par le téléphone, comme les scores eux-mêmes. Avec deux téléphones pour un même élève (lot 5), le dernier résumé écrit l'emporte.
- **Export CSV par classe**, pas global : un export de tout le pilote (40 classes) dépasserait le quota gratuit de lectures (50 000 par jour).
- **Pas de code enfant dans le CSV** : c'est la clé d'accès des parents.
- **Compte admin** : l'application affiche l'identifiant du compte connecté quand il n'est pas administrateur. Isaac crée à la main le document `admins/{uid}` dans la console (action unique, hors code).

## Global Constraints

- **Jeu jamais en attente** : rien de ce lot ne touche `saveScore` ni un écran de jeu ; Firebase reste chargé uniquement par `src/sync/firebase.js`, en `import()` dynamique, et seulement quand l'utilisateur ouvre une section en ligne ou qu'il y a quelque chose à envoyer.
- **Pas d'IndexedDB** ; données locales en `localStorage`.
- **Données en ligne** : élève = `pseudonym`, `level`, `class`, `subsystem` (+ `stats`) ; score = `gameType`, `score`, `niveau`, `date`, `details`. Jamais de nom réel.
- **Qui voit quoi** : l'enseignant de la classe, l'appareil de l'élève, le parent lié, l'admin (lecture seule). Tout le reste est refusé.
- **Délais** : toute action en ligne est limitée à `NETWORK_TIMEOUT_MS` (15 000 ms, `teacherService.js`) ; au-delà, l'erreur est `unavailable`.
- **Quotas gratuits** : ouvrir une classe = une lecture par élève ; les scores ne sont lus que pour supprimer ou exporter.
- **CSV** : séparateur `;`, UTF-8 avec BOM, champs entre guillemets ; toute cellule commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot est précédée d'une apostrophe.
- **Taille** : fichier JS principal ≤ 300 Ko compressé (282,8 Ko au départ) ; les écrans de ce lot sont chargés avec le reste, rester sobre.
- **Écriture** : textes de l'interface en français et en anglais (`t(fr, en)`) ; cibles d'au moins 44 px ; lisible à 320 px ; commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Injection de formule dans le CSV** : un pseudonyme `=HYPERLINK("http://x","clic")`, `+1`, `-2`, `@SUM(A1)`, ou commençant par une tabulation, ne doit jamais s'exécuter dans le tableur. → Tâche 3 (tests `toCsv`).
2. **Élève supprimé alors que son téléphone garde des scores non envoyés** : le téléphone ne boucle pas sur des erreurs, garde ses scores, revient au formulaire « Rejoindre ma classe » avec un message clair. → Tâche 5.
3. **Suppression interrompue par le réseau** : relancée, elle se termine ; jamais un élève sans son code enfant ni un code enfant orphelin. → Tâche 3 (tests « coupure pendant les scores », « coupure avant la fin »).
4. **Un autre enseignant, un parent, un intrus, l'admin** : ne peuvent ni supprimer, ni écrire `stats` d'un élève qui n'est pas le leur. → Tâche 1.
5. **Classe sans élève, élève sans score, élève sans `stats` encore** : « — » et « 0 », jamais `NaN` ni `undefined` à l'écran. → Tâches 2 et 4.
6. **Compte connecté non administrateur dans l'espace Admin** : message clair, aucune donnée, identifiant affiché pour que l'admin soit créé. → Tâche 6.

---

### Task 1: Règles Firestore — `stats`, suppression par l'enseignant

**Files:**
- Modify: `firestore.rules`, `firestore-rules/rules.test.js`

**Interfaces:**
- Produces (règles) :
  - mise à jour de l'élève par un appareil de `deviceUids` qui ne change que `stats` : `{ points, games, lastGame, lastDate, byGame }`, `points` entier 0 à 10 000 000, `games` entier 0 à 100 000, `lastGame` et `lastDate` texte de 40 signes au plus ou `null`, `byGame` objet de 30 entrées au plus, aucun autre champ ;
  - `delete` d'un élève, d'un de ses scores et d'un `childCodes/{code}` réservé à l'enseignant de la classe (`classDoc(classId).teacherUid == request.auth.uid`) ; jamais l'admin, jamais l'appareil, jamais le parent.

- [ ] **Step 1: Write failing tests** (dans `rules.test.js`, helpers existants `avecEleve`, `appareil`, `refScore`, `SCORE`)
  - `stats : l'appareil de l'élève écrit un résumé valide ; refusé pour un autre appareil, un champ en plus, des points négatifs, byGame de 31 entrées, un autre champ de l'élève modifié en même temps`.
  - `suppression : l'enseignant de la classe supprime un score, le code enfant puis l'élève ; refusé pour un autre enseignant, l'admin, l'appareil de l'élève, un parent lié`.
  - `suppression : l'ordre compte — l'élève supprimé en dernier, après ses scores` (supprimer un score d'un élève déjà supprimé est refusé, c'est le comportement attendu et documenté).
- [ ] **Step 2: Run, expect FAIL** — `npm run test:rules`
- [ ] **Step 3: Implement** : deuxième `allow update` sur l'élève (`affectedKeys().hasOnly(['stats'])` + fonction `isValidStats`), `allow delete` sur l'élève, les scores et `childCodes` (le `get` de `classDoc(resource.data.classId)` pour `childCodes`).
- [ ] **Step 4: Run, expect PASS** — `npm run test:rules` (les 29 tests existants restent verts)
- [ ] **Step 5: Commit** — `Ajoute les règles du résumé de l'élève et de sa suppression`

### Task 2: Résumé de l'élève (`stats`) et son écriture

**Files:**
- Create: `src/sync/stats.js`, `src/sync/stats.test.js`
- Modify: `src/sync/scoreSync.js`, `src/sync/scoreSync.test.js`, `src/sync/syncScheduler.js`, `src/sync/syncScheduler.test.js`

**Interfaces:**
- Consumes : `pendingScores`, `estEnvoyable` (à exporter de `scoreSync.js`), `getScores()`.
- Produces :
  - `computeStats(scores: score[]): { points: number, games: number, lastGame: string|null, lastDate: string|null, byGame: { [gameType]: { games: number, points: number, best: number } } }` (pur ; ne compte que les scores envoyables, ignore les autres ; liste vide → zéros et `null`).
  - `STATS_KEY = 'dibieSyncStats'` (dans `scoreSync.js`) : objet `{ [profileId]: nombre de scores couverts par le dernier résumé confirmé }`.
  - `needsStats(profile): boolean` : profil rattaché dont le nombre de scores envoyables est différent du nombre couvert (profil jamais résumé → vrai dès qu'il est rattaché).
  - `syncProfile` écrit `stats` (un `updateDoc` du document de l'élève) après les envois, puis note le nombre couvert ; un échec de ce seul `updateDoc` renvoie `{ …, error }` sans défaire les scores envoyés ; `runSyncOnce` charge Firebase si `pendingCount > 0` **ou** `needsStats`.

- [ ] **Step 1: Write failing tests**
  - `computeStats` : 3 scores de 2 jeux → totaux, `lastGame` et `lastDate` du plus récent, `byGame` avec `games`, `points`, `best` ; liste vide → `{ points: 0, games: 0, lastGame: null, lastDate: null, byGame: {} }` ; score invalide ignoré ; plus de 30 jeux différents impossible (types connus), pas de test.
  - `needsStats` : profil non rattaché → faux ; rattaché sans entrée → vrai ; après écriture confirmée → faux ; un score de plus → vrai.
  - `syncProfile : après l'envoi de 2 scores, écrit les stats complètes, au chemin de l'élève` ; `rien à envoyer mais stats jamais écrites (élève du lot 2) → écrit les stats` ; `l'écriture des stats échoue (unavailable) → scores restent marqués envoyés, error 'unavailable', et le rappel n'envoie que les stats`.
  - `runSyncOnce : aucun score en attente et stats à jour → Firebase jamais chargé` ; `scores tous envoyés mais stats à écrire → Firebase chargé`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/stats.test.js src/sync/scoreSync.test.js src/sync/syncScheduler.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute le résumé de l'élève envoyé avec ses scores`

### Task 3: Lecture des élèves, suppression, export CSV

**Files:**
- Create: `src/sync/classService.js`, `src/sync/classService.test.js`, `src/sync/adminService.js`, `src/sync/adminService.test.js`, `src/sync/csv.js`, `src/sync/csv.test.js`
- Modify: `src/sync/firebase.js` (ajouter `deleteDoc` à `fb`), `src/sync/teacherService.js` (`describeCloudError` : messages `removed`, `notAdmin`)

**Interfaces:**
- Consumes : `withTimeout`, `NETWORK_TIMEOUT_MS`, `ctx = { auth, db, fb }`.
- Produces :
  - `listStudents(ctx, classId, { timeoutMs }): Promise<student[]>` avec `student = { id, pseudonym, level, class, subsystem, childCode, createdAt, stats: stats|null }`, lecture `getDocsFromServer`, tri par pseudonyme (sans tenir compte de la casse).
  - `deleteStudent(ctx, classId, student, { timeoutMs, batchSize = 400 }): Promise<{ deletedScores: number }>` : lit les scores (`getDocsFromServer`), les supprime par lots de `batchSize`, **puis** supprime dans un dernier lot atomique `childCodes/{childCode}` et l'élève. Relançable après une coupure.
  - `listAllClasses(ctx, { timeoutMs }): Promise<class[]>` (admin) : toutes les classes, avec `teacherUid`, `code`, `name`, `level`, `subsystem`, `className`, `createdAt`.
  - `listClassScores(ctx, classId, { timeoutMs }): Promise<{ student, scores }[]>` (admin) : élèves de la classe et leurs scores.
  - `neutralizeCell(value): string` (pur) ; `toCsv(headers: string[], rows: any[][]): string` (pur) : `;`, guillemets doublés, BOM `﻿` en tête, fins de ligne `\r\n`.
  - `scoresToCsv(classe, lignes): string` (dans `adminService.js`, pur) : colonnes `classe;code de classe;pseudonyme;niveau de l'élève;classe de l'élève;jeu;score;niveau du score;date`. **Aucun code enfant, aucun identifiant d'appareil.**
  - `describeCloudError` : `removed` → « Ton enseignant t'a retiré de la classe… », `notAdmin` → « Ce compte n'est pas administrateur. », en français et en anglais.

- [ ] **Step 1: Write failing tests** (faux `ctx` comme dans `studentService.test.js`)
  - `neutralizeCell` / `toCsv` : `=HYPERLINK("http://x","clic")`, `+1`, `-2`, `@SUM(A1)`, `\tx`, `\rx` reçoivent une apostrophe en tête ; un nombre `30` reste `30` ; un guillemet dans un texte est doublé ; un `;` et un retour à la ligne restent dans la cellule entre guillemets ; le BOM est en tête ; une cellule `null` ou `undefined` est vide.
  - `scoresToCsv` : ne contient ni `childCode` ni `deviceUids` ; un pseudonyme `=cmd` est neutralisé ; une classe sans élève donne seulement l'en-tête.
  - `listStudents` : trie « awa », « Béa », « Zoé » ; élève sans `stats` → `stats: null` ; classe vide → `[]`.
  - `deleteStudent` : supprime 3 scores puis, dans un même lot, le code enfant et l'élève, dans cet ordre ; `batchSize = 2` avec 5 scores → 3 lots de scores puis le lot final ; `coupure pendant les scores` (le 2e lot rejette `unavailable`) → l'élève et son code enfant existent encore, et un nouvel appel supprime les scores restants puis termine ; `coupure sur le lot final` → rien de supprimé du lot (atomique), nouvel appel termine.
  - `listAllClasses` : toutes les classes, tri par date décroissante ; `permission-denied` remonté tel quel.
  - `listClassScores` : une lecture de scores par élève, résultat groupé.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/csv.test.js src/sync/classService.test.js src/sync/adminService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute la lecture des élèves, leur suppression et l'export CSV`

### Task 4: Tableau de bord de la classe et fiche élève (Enseignant)

**Files:**
- Create: `src/components/ClassStudents.jsx`, `src/styles/ClassStudents.css`, `src/data/jeux.js`
- Modify: `src/components/TeacherCloud.jsx` (bouton « Voir les élèves » sur chaque classe), `src/db/index.test.js` si nécessaire pour `jeux.js`

**Interfaces:**
- Consumes : `listStudents`, `deleteStudent` (tâche 3), `describeCloudError`, `ctx` de `TeacherCloud`.
- Produces :
  - `src/data/jeux.js` : `libelleJeu(gameType, language): string` (nom du jeu comme dans le tableau de bord élève ; type inconnu → le type brut) ;
  - `ClassStudents({ ctx, classe })` : tableau Pseudonyme / Points / Parties / Dernier jeu, un bouton « Fiche » par élève (≥ 44 px) ;
  - fiche : code enfant en grand (à donner aux parents), détail par jeu (`byGame` : parties, points, meilleur score), date du dernier jeu, bouton « Supprimer cet élève » puis confirmation « Supprimer pour de bon » ; à la fin, la liste est relue.
  - États : chargement, erreur avec « Réessayer », classe vide (« Aucun élève n'a encore rejoint cette classe. Code : XXXXXX »), élève sans résumé (« — », pas de `NaN`).

- [ ] **Step 1: Write failing tests**
  - `libelleJeu` : tous les `gameType` envoyés par l'application (relever les constantes `GAME_TYPE_*` et les types `'anagram'`, `'crossword'`, `'pyramid'`, `'wordsearch'`, celui de `MysteryGame`) ont un nom, en français et en anglais ; type inconnu → renvoyé tel quel (test unitaire, `node --test`).
  - e2e `sans configuration Firebase : espace Enseignant inchangé` (existant) reste vert : aucune section en ligne, aucune requête Firebase.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/data/jeux.test.js`
- [ ] **Step 3: Implement** le composant et le style (même présentation que `TeacherCloud`) ; Firebase déjà chargé par `TeacherCloud`, rien de plus au démarrage.
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/enseignant-en-ligne.spec.js`
- [ ] **Step 5: Commit** — `Ajoute le tableau de bord de la classe et la fiche élève`

### Task 5: Élève supprimé — le téléphone s'en aperçoit sans boucler

**Files:**
- Modify: `src/sync/scoreSync.js`, `src/sync/scoreSync.test.js`, `src/sync/syncScheduler.js`, `src/components/StudentClass.jsx`

**Interfaces:**
- Consumes : `setProfileCloud(profileId, null)` (tâche 1 du lot 2), `describeCloudError`.
- Produces :
  - `syncProfile` : quand le rattachement par code enfant échoue (`permission-denied` ou `not-found`), il lit `childCodes/{childCode}` ; si ce document n'existe plus, l'élève a été supprimé : le profil local repasse à `cloud = null` (ses scores restent dans le téléphone, la liste `dibieSyncSent` n'est pas touchée), la clé `dibieRemovedNotice` reçoit l'identifiant du profil, et le résultat est `{ sent, pending: 0, error: 'student-removed' }` ;
  - `runSyncOnce` ne planifie pas de nouvel essai pour `student-removed` ;
  - `StudentClass` : à l'ouverture, si `dibieRemovedNotice` désigne ce profil, il affiche une seule fois le message `removed` et efface la clé.

- [ ] **Step 1: Write failing tests**
  - `syncProfile : élève supprimé (permission-denied, rattachement refusé, code enfant absent) → profil détaché, scores locaux intacts, error 'student-removed'`.
  - `syncProfile : permission-denied alors que le code enfant existe encore → error 'permission-denied', profil toujours rattaché` (pas de détachement à tort).
  - `après détachement, pendingCount du profil = 0 et un nouveau rattachement envoie de nouveau les scores jamais envoyés`.
  - `startSyncScheduler : error 'student-removed' → pas de nouvel essai planifié`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/scoreSync.test.js src/sync/syncScheduler.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Détache le profil d'un élève supprimé par son enseignant`

### Task 6: Vue admin en lecture seule et export CSV

**Files:**
- Create: `src/components/AdminCloud.jsx`, `src/styles/AdminCloud.css`
- Modify: `src/pages/AdminDashboard.jsx` (`{isCloudConfigured() && <AdminCloud />}`)

**Interfaces:**
- Consumes : `loadFirebase`, `signInWithGoogle`, `signInWithEmail`, `signOut`, `onTeacherChange` (lot 1), `listAllClasses`, `listStudents`, `listClassScores`, `scoresToCsv` (tâche 3), `describeCloudError`.
- Produces : `AdminCloud` (sans props) :
  - non connecté : connexion Google ou courriel (pas de création de compte) ;
  - connecté mais refusé (`permission-denied` sur la liste des classes) : message `notAdmin` et « Identifiant de ce compte : {uid} » avec un bouton « Copier » (Isaac crée `admins/{uid}` dans la console) ;
  - administrateur : liste de toutes les classes (nom, code, niveau, identifiant de l'enseignant raccourci), ouvrir une classe affiche ses élèves avec leur résumé (comme la tâche 4, sans « Supprimer ni code enfant »), et un bouton « Exporter les scores de la classe (CSV) » qui lit les scores puis télécharge `dibie-{code}-{date}.csv` ; une phrase prévient que l'export lit tous les scores de la classe.
  - lecture seule : aucun bouton d'écriture.

- [ ] **Step 1: Write failing tests**
  - e2e `sans configuration Firebase : espace Admin inchangé, pas de section en ligne, aucune requête Firebase, aucune erreur` (`e2e/admin-en-ligne.spec.js`, même méthode que `enseignant-en-ligne.spec.js`).
- [ ] **Step 2: Run, expect FAIL** — `npx playwright test e2e/admin-en-ligne.spec.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/admin-en-ligne.spec.js e2e/enseignant-en-ligne.spec.js e2e/eleve-classe.spec.js`
- [ ] **Step 5: Commit** — `Ajoute la vue admin en lecture seule et l'export CSV`

### Task 7: Vérifications de bout en bout, relecture, mise en ligne

**Files:**
- Modify: `PROJECT_STATUS.md`, spec §11 (bilan du lot 3)

- [ ] **Step 1: Parcours sur l'émulateur** (script Playwright hors dépôt, comme aux lots 1 et 2) :
  1. un enseignant crée une classe, deux élèves la rejoignent, jouent, les scores partent ;
  2. l'enseignant ouvre la classe : 2 élèves, points et parties exacts (comparés aux scores), fiche avec code enfant ;
  3. un compte admin (document `admins/{uid}` posé par le script) voit la classe et exporte un CSV : `=cmd` dans un pseudonyme ressort en `'=cmd`, aucun code enfant ;
  4. un compte non admin voit « Ce compte n'est pas administrateur » et son identifiant ;
  5. l'enseignant supprime un élève : ses scores, son code enfant et sa fiche disparaissent ; le téléphone de l'élève (avec un score non envoyé) revient à « Rejoindre ma classe » avec le message, sans boucle d'erreurs, et le score local est toujours là ;
  6. un autre enseignant ne voit pas la classe et ne peut rien supprimer.
- [ ] **Step 2: Taille** — `npm run build` : fichier principal ≤ 300 Ko compressé.
- [ ] **Step 3: Relecture finale** par un relecteur neuf (modèle le plus capable) sur `git diff main...HEAD`, avec les 6 points de Review Focus ; corriger les points importants, chacun avec un test écrit d'abord.
- [ ] **Step 4: Après accord d'Isaac** : `npx firebase deploy --only firestore:rules --project dibie-a9d14` ; ouvrir la pull request ; fusionner ; déployer sur Vercel ; Isaac crée `admins/{uid}` dans la console (identifiant affiché dans l'espace Admin) ; essai réel sur téléphone et ordinateur.
- [ ] **Step 5: Mettre à jour** `PROJECT_STATUS.md` et la spec (§11), puis ouvrir la pull request de documentation.
