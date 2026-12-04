# Sauvegarde en ligne — Lot 4 (espace Parent) — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** : un parent saisit le code enfant et suit, en lecture seule, les progrès de son enfant.

**Architecture** : connexion anonyme (comme les appareils d'élève), puis l'appareil ajoute son identifiant à `parentUids` en prouvant le code enfant. La liste des enfants suivis est gardée dans le téléphone (`dibieChildren`). La vue lit le document de l'élève (résumé `stats`) et ses 50 derniers scores. Avant cela, les espaces adultes sont chargés à part pour alléger le fichier des élèves.

**Tech Stack** : React 18, Firebase 13.4 (Auth anonyme, Firestore), `node --test`, `@firebase/rules-unit-testing`, Playwright.

**Spec** : `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md` (§5.1, §5.4, §5.6 « Espace Parent », §10, §11).

**Choix de Claude, par rapport à la spec** :

- **Le parent peut retirer un enfant** de son téléphone : son identifiant est alors enlevé de `parentUids`.
- **« Évolution »** : parties et points des 4 dernières semaines, calculés sur les 50 derniers scores, plus la liste des 10 dernières parties.
- **Pas de nom de classe ni d'école** pour le parent : il ne peut pas lire le document de la classe.
- **10 parents au plus** par élève.

## Global Constraints

- Rien ne change pour les jeux ; aucun jeu n'attend le réseau. Firebase non configuré : espace Parent inchangé, aucune requête.
- Le parent ne lit que l'élève dont il a le code et ses scores ; il n'écrit rien d'autre que son propre identifiant dans `parentUids`.
- Pas d'IndexedDB. Délais : `NETWORK_TIMEOUT_MS` (15 000 ms).
- Textes en français et en anglais ; cibles ≥ 44 px ; lisible à 320 px.
- Fichier JS principal ≤ 300 Ko compressé (291,3 Ko au départ) ; après la tâche 1, viser sous 250 Ko.
- Commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Code enfant mal tapé (minuscules, tirets, `O`), inconnu, ou d'un élève supprimé : message clair, rien d'enregistré. → Tâche 3.
2. Même enfant ajouté deux fois, ou ajouté après réinstallation avec le même identifiant : un seul enfant affiché, pas d'erreur. → Tâche 3.
3. Élève supprimé par l'enseignant après liaison : le parent voit « n'est plus suivi » et peut le retirer de sa liste. → Tâche 3 et 4.
4. Un intrus sans code, un parent d'un autre élève, un parent qui tente d'écrire un score ou `stats` : refusés. → Tâche 2.
5. Téléphone partagé élève/parent : lier un enfant ne casse pas l'envoi des scores de l'élève. → Tâche 5.
6. Espace adulte ouvert hors ligne après une seule visite : les fichiers chargés à part sont en cache. → Tâche 1.

---

### Task 1: Charger les espaces adultes à part

**Files:** Modify `src/App.jsx`, `e2e/hors-ligne.spec.js`.

**Interfaces:** `TeacherDashboard`, `ParentDashboard`, `AdminDashboard` chargés par `React.lazy`, sous `Suspense` avec « Chargement… ». Si le chargement échoue, un message avec « Réessayer » (recharge la page), jamais un écran blanc.

- [ ] **Step 1: Write failing test** : dans `hors-ligne.spec.js` (projet build) : `après une seule visite, hors ligne : l'espace Enseignant, Parent et Admin s'ouvrent` (garde-fou) ; vérification de taille : `npm run build` puis fichier principal < 250 Ko compressé (échoue avant : 291,3 Ko).
- [ ] **Step 2: Run** `npm run build` — Expected: principal ≈ 291 Ko
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npm run build && npx playwright test e2e/hors-ligne.spec.js e2e/enseignant-en-ligne.spec.js e2e/admin-en-ligne.spec.js`
- [ ] **Step 5: Commit** — `Charge les espaces adultes à part`

### Task 2: Règles Firestore du parent

**Files:** Modify `firestore.rules`, `firestore-rules/rules.test.js`.

**Interfaces:** deux `allow update` sur l'élève : (a) ajout de son seul uid à `parentUids` avec `joinCode` dans la requête et pointant sur cet élève, `affectedKeys` ⊂ `parentUids, joinCode`, 10 parents au plus ; (b) retrait de son seul uid, `affectedKeys` = `parentUids`.

- [ ] **Step 1: Write failing tests** : `parent : se lie avec le bon code puis lit l'élève et ses scores` ; `refusé : sans code dans la requête (même si joinCode est stocké), mauvais code, ajout de l'uid d'un autre, 11e parent` ; `parent : n'écrit ni score, ni stats, ni deviceUids` ; `parent : se retire, puis ne lit plus ; ne retire pas un autre` ; `parent d'un autre élève : ne lit pas`.
- [ ] **Step 2: Run, expect FAIL** — `npm run test:rules`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS**
- [ ] **Step 5: Commit** — `Ajoute les règles du parent`

### Task 3: Service du parent et progression

**Files:** Create `src/sync/parentService.js`, `src/sync/parentService.test.js`, `src/sync/progression.js`, `src/sync/progression.test.js`. Modify `src/sync/firebase.js` (`orderBy`, `limit`, `arrayRemove`), `src/sync/teacherService.js` (messages).

**Interfaces:**
- `CHILDREN_KEY = 'dibieChildren'` ; `getChildren(): { classId, studentId, childCode, pseudonym }[]` (liste vide si illisible).
- `linkChild(ctx, rawCode, { timeoutMs }): Promise<child>` : normalise, refuse `invalid-child-code` ; `childCodes/{code}` absent → `child-not-found` ; `ensureDeviceUser` ; ajoute l'uid (`arrayUnion` + `joinCode`) ; un `permission-denied` alors que l'élève est déjà lisible compte comme réussite ; enregistre sans doublon.
- `readChild(ctx, child, { timeoutMs }): Promise<{ student, scores }>` : élève et 50 derniers scores (`orderBy('date','desc')`, `limit(50)`), lus au serveur ; élève disparu (code enfant absent) → `child-removed`.
- `unlinkChild(ctx, child, { timeoutMs })` : retire son uid puis efface de la liste ; élève disparu → efface seulement.
- `weeklyProgress(scores, now): { start: string, games: number, points: number }[]` (pur) : 4 semaines de 7 jours finissant à `now`, de la plus ancienne à la plus récente.
- Messages `badChildCode`, `noChild`, `childRemoved`, en français et en anglais.

- [ ] **Step 1: Write failing tests** pour chaque règle ci-dessus (faux `ctx` comme `studentService.test.js`), dont `réseau muet → unavailable` et `weeklyProgress([]) → 4 semaines à zéro`, dates illisibles ignorées.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/parentService.test.js src/sync/progression.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute le suivi d'un enfant par son code`

### Task 4: Écran Parent

**Files:** Create `src/components/ParentCloud.jsx`, `src/styles/ParentCloud.css`, `e2e/parent-en-ligne.spec.js`. Modify `src/pages/ParentDashboard.jsx`, `src/pages/PrivacyPage.jsx`, `e2e/donnees-personnelles.spec.js`, `docs/consentement-parents.md`.

**Interfaces:** `ParentCloud` (si `isCloudConfigured()`) : « Ajouter mon enfant » (code à 8 signes) ; une carte par enfant : pseudonyme, points, parties, dernière activité, détail par jeu (`libelleJeu`), 4 semaines, 10 dernières parties ; « Retirer » avec confirmation ; états chargement, erreur avec « Réessayer », hors ligne, élève retiré. Page Données personnelles et consentement : « Le parent peut retirer l'enfant de son téléphone. »

- [ ] **Step 1: Write failing tests** : e2e `sans configuration : espace Parent inchangé, aucune requête Firebase` (garde-fou) ; attente du nouveau texte dans `donnees-personnelles.spec.js` (échoue avant).
- [ ] **Step 2: Run, expect FAIL** — `npx playwright test e2e/donnees-personnelles.spec.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/parent-en-ligne.spec.js e2e/donnees-personnelles.spec.js`
- [ ] **Step 5: Commit** — `Ajoute l'espace Parent en ligne`

### Task 5: Parcours, relecture, mise en ligne

- [ ] **Step 1: Parcours sur l'émulateur** : un élève joue et rejoint ; l'enseignant lit le code enfant ; le parent (autre navigateur, 320 px) saisit un mauvais code puis le bon, voit les points exacts ; l'élève rejoue, le parent actualise ; liaison sur le téléphone même de l'élève sans casser l'envoi ; l'enseignant supprime l'élève, le parent le voit et le retire.
- [ ] **Step 2** : taille (`npm run build`).
- [ ] **Step 3: Relecture finale** par un relecteur neuf ; corriger les points importants, test d'abord.
- [ ] **Step 4: Après accord d'Isaac** : règles (elles ne font qu'ajouter), pull request, Vercel, essai réel, `PROJECT_STATUS.md`, spec §12.
