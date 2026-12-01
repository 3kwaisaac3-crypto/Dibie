# Sauvegarde en ligne — Lot 2 (élèves et envoi des scores) — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** :

- un profil élève rejoint sa classe avec le code de classe ;
- ses scores, passés et futurs, partent ensuite en ligne en arrière-plan, sans jamais faire attendre un jeu.

**Architecture** :

- Les données locales restent dans `src/db/index.js` :
  - chaque score reçoit un `id` ;
  - le profil reçoit `cloud = { classId, studentId, childCode, classCode }`.
- Deux modules s'ajoutent dans `src/sync/` :
  - `studentService.js` : rejoindre une classe, et se rattacher de nouveau par le code enfant ;
  - `scoreSync.js` : la file d'envoi. Elle est déduite des scores locaux et d'une liste d'`id` déjà envoyés ; il n'y a pas de copie des scores.
- `syncScheduler.js` déclenche l'envoi :
  - au démarrage ;
  - au retour du réseau ;
  - au retour au premier plan ;
  - après une partie.
- Firebase n'est chargé que s'il y a des scores à envoyer.
- L'appareil se connecte de façon anonyme. Les règles Firestore autorisent l'élève, ses scores et le code enfant.

**Tech Stack** : React 18, Firebase 13.4 (Auth anonyme + Firestore), `node --test`, `@firebase/rules-unit-testing`, Playwright.

**Spec** : `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md` (§5.1 à §5.6, §5.8, §9). Lots 0 et 1 faits.

**Choix de Claude, par rapport à la spec** :

- **File d'envoi** : déduite des scores locaux et de la liste des `id` envoyés (`dibieSyncSent`), au lieu d'une copie dans `dibieSyncQueue` (§5.5). Aucune copie à garder cohérente, aucun doublon possible.
- **Section « Ma classe »** : placée dans le tableau de bord élève plutôt que sur l'écran des profils (§5.6). Le profil y est déjà choisi, et l'écran des profils reste court.
- **Rattachement automatique par le code enfant** dès le lot 2, et non seulement au lot 5 : un téléphone partagé dont l'enseignant se déconnecte continue d'envoyer les scores des élèves.
- **`createdAt == request.time`** exigé pour l'élève : c'est l'un des points reportés au §9.

## Global Constraints

- **Jeu jamais en attente** :
  - `saveScore` reste local et rapide ;
  - l'envoi n'est jamais attendu (`await`) par un jeu ;
  - Firebase n'est importé que par `src/sync/firebase.js`, en `import()` dynamique.
- **Pas d'IndexedDB** ; toutes les données locales restent en `localStorage`.
- **Données envoyées** :
  - élève : `pseudonym`, `level`, `class`, `subsystem` ;
  - score : `gameType`, `score`, `niveau`, `date`, `details` ;
  - `details` est filtré : au plus 20 clés, valeurs nombre, booléen ou texte de 100 caractères au plus ; le reste est retiré.
  - Jamais de nom réel ni d'autre donnée.
- **Codes** : code de classe à 6 signes, code enfant à 8 signes (`src/sync/codes.js`) ; un code enfant est unique.
- **Délais** : toute action en ligne est limitée à `NETWORK_TIMEOUT_MS` (15 000 ms, `teacherService.js`) ; au-delà, l'erreur est `unavailable`.
- **Quotas gratuits** : une écriture par score, sans le détail réponse par réponse (`dibieProgress` n'est pas envoyé).
- **Taille** : fichier JS principal ≤ 300 Ko compressé ; total < 500 Ko (484 Ko au départ).
- **Écriture** : textes de l'interface en français et en anglais (`t(fr, en)`) ; cibles d'au moins 44 px ; lisible à 320 px de large ; commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Parties jouées hors ligne, puis réseau revenu** : chaque score part une seule fois, jamais en double, même si l'envoi est relancé ou interrompu. → Tâche 4 (tests « envoi idempotent » et « coupure au milieu »).
2. **Téléphone partagé : l'enseignant se déconnecte**, ce qui change l'identifiant de l'appareil. Les scores des élèves continuent de partir, grâce au rattachement automatique par le code enfant. → Tâche 4 (test « permission refusée → rattachement puis envoi »), et règles en tâche 2.
3. **Code de classe mal tapé** : minuscules, espaces, `O` pour `0`, code inconnu. Le message doit être clair, sans plantage ni classe rejointe par erreur. → Tâche 3 (tests `invalid-code`, `class-not-found`).
4. **Jeu jamais ralenti** : terminer une partie hors ligne ne déclenche aucune attente ni erreur. → Tâche 5 (e2e hors ligne de mots mêlés inchangé, plus un e2e « sans configuration »).
5. **Ancien profil avec des scores d'avant le lot 2** (sans `id`) : au rattachement, tout son historique part une fois. → Tâche 1 (`ensureScoreIds`) et tâche 4.

---

### Task 1: Identifiants de score et rattachement local du profil

**Files:**
- Modify: `src/db/index.js` (`saveScore`, profils)
- Test: `src/db/index.test.js`

**Interfaces:**
- Produces (`src/db/index.js`) :
  - `saveScore(...)` : inchangé, mais chaque score enregistré a désormais `id: string` (`sc_` + base 36 de la date + 6 signes au hasard).
  - `ensureScoreIds(): number` : donne un `id` aux anciens scores qui n'en ont pas, l'enregistre, et renvoie le nombre de scores complétés.
  - `getScores(): Array<score>` : tous les scores locaux, en lecture seule.
  - `setProfileCloud(profileId: string, cloud: { classId, studentId, childCode, classCode }): boolean`.
  - `getProfile(id)` renvoie aussi `cloud` (ou `null`).

- [ ] **Step 1: Write failing tests** (`src/db/index.test.js`)
  - `saveScore donne un id unique à chaque score` : 2 appels donnent 2 `id` distincts, de la forme `/^sc_[0-9a-z]+_[0-9a-z]{6}$/`.
  - `ensureScoreIds complète les anciens scores, une seule fois` : 2 scores sans `id` et 1 avec. Le premier appel renvoie 2, le second renvoie 0, et les `id` complétés sont gardés.
  - `setProfileCloud rattache un profil existant ; profil inconnu → false` : `getProfile(id).cloud` vaut l'objet passé.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/db/index.test.js`
- [ ] **Step 3: Implement** in `src/db/index.js` (même style que `createProfile` : lecture brute, puis `try`/`catch` en écriture).
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute un identifiant à chaque score et le rattachement local du profil`

### Task 2: Règles Firestore des élèves, des codes enfant et des scores

**Files:**
- Modify: `firestore.rules`, `firestore-rules/rules.test.js`

**Interfaces:**
- Consumes : règles des lots 0 et 1 (`isAdmin`, `isRealAccount`, `isClassCode`).
- Produces : les chemins et les champs utilisés par les tâches 3 et 4.
  - `classes/{classId}/students/{studentId}` : `{ pseudonym, level, class, subsystem, classCode, childCode, deviceUids, parentUids, createdAt, joinCode? }`.
  - `childCodes/{code}` : `{ classId, studentId }`.
  - `classes/{classId}/students/{studentId}/scores/{scoreId}` : `{ gameType, score, niveau, date, details }`.

- [ ] **Step 1: Write failing rules tests**

Ajouter `creerEleve(db, uid, overrides)`, qui crée en une écriture groupée l'élève et son `childCodes/{code}`. Tests :

**Création d'un élève**

- `appareil (anonyme) : crée un élève avec le bon code de classe` → succès.
- Création refusée si :
  - le code de classe est faux ;
  - `deviceUids` ≠ `[auth.uid]` ;
  - `parentUids` n'est pas vide ;
  - le pseudonyme est vide ou fait plus de 20 caractères ;
  - le code enfant est hors format ou déjà pris.
- `élève sans son code enfant dans la même écriture` → refusé.

**Scores**

- `appareil de l'élève : écrit un score valide` → succès.
- `autre appareil : n'écrit pas de score pour cet élève` → refusé.
- Score invalide → refusé :
  - `score` négatif ou supérieur à 100000 ;
  - `gameType` absent ;
  - champ inconnu ;
  - `details` qui n'est pas un objet.
- `renvoi du même score identique` (update sans changement) → succès ; `score modifié` → refusé ; `delete` → refusé.

**Rattachement par code enfant**

- `nouvel appareil : se rattache avec le bon code enfant` (update qui ajoute son `uid` à `deviceUids`, avec `joinCode`) → succès.
- Refusé si :
  - le code enfant est faux ;
  - l'appareil retire un autre `uid` ;
  - l'appareil modifie un autre champ.

**Lectures**

- `enseignant de la classe : lit élèves et scores` → succès ; `autre enseignant` → refusé ; `admin` → succès en lecture ; `appareil de l'élève : lit sa fiche` → succès.
- `childCodes : get si connecté, jamais list`.

- [ ] **Step 2: Run, expect FAIL** — `npm run test:rules`
- [ ] **Step 3: Write the rules**

L'élève (`create`) doit respecter les points suivants :

- `classCode == get(/classes/$(classId)).data.code` ;
- `deviceUids == [request.auth.uid]` et `parentUids == []` ;
- `createdAt == request.time` ;
- `getAfter(/childCodes/$(childCode))` pointe sur `{ classId, studentId }`.

Le code enfant (`create`) :

- `getAfter` de l'élève a `childCode == code` ;
- format : 8 signes.

Le score :

- `create` : `request.auth.uid in get(student).data.deviceUids`, avec les champs validés ;
- `update` : seulement si `request.resource.data == resource.data` ;
- aucun `delete`.

Le rattachement (`update` de l'élève) :

- `affectedKeys().hasOnly(['deviceUids', 'joinCode'])` ;
- la nouvelle liste contient l'ancienne plus `request.auth.uid` ;
- `get(/childCodes/$(joinCode))` pointe sur cet élève.

Lectures :

- élève : `isClassTeacher(get(classe))`, `isAdmin()`, ou `uid` présent dans `deviceUids` / `parentUids` ;
- scores : mêmes lecteurs, en lisant l'élève parent.

- [ ] **Step 4: Run, expect PASS** — `npm run test:rules` (les 16 tests existants et les nouveaux)
- [ ] **Step 5: Commit** — `Ajoute les règles Firestore des élèves et des scores`

### Task 3: Rejoindre une classe (service élève)

**Files:**
- Create: `src/sync/studentService.js`, `src/sync/studentService.test.js`
- Modify: `src/sync/firebase.js` (ajouter à `fb` : `signInAnonymously`, `getDoc`, `setDoc`, `updateDoc`, `arrayUnion`) ; `src/sync/teacherService.js` (exporter `withTimeout` ; ajouter les messages `invalid-code`, `class-not-found`)

**Interfaces:**
- Consumes :
  - `loadFirebase()` ;
  - `generateCode`, `normalizeCode`, `isValidCode`, `CLASS_CODE_LENGTH`, `CHILD_CODE_LENGTH` ;
  - `withTimeout(promise, ms)`, `NETWORK_TIMEOUT_MS`, `describeCloudError`.
- Produces (`src/sync/studentService.js`) :
  - `ensureDeviceUser(ctx): Promise<string>` : `uid` courant, ou connexion anonyme s'il n'y en a pas.
  - `joinClass(ctx, profile, rawCode, { random, maxTries = 5, timeoutMs }): Promise<{ classId, studentId, childCode, classCode }>`.
    - Erreurs : `{ code: 'invalid-code' }` (après `normalizeCode`), `{ code: 'class-not-found' }`, `unavailable`.
  - `rejoinWithChildCode(ctx, cloud): Promise<void>` : ajoute l'`uid` courant à `deviceUids` (avec `joinCode` = `cloud.childCode`).

- [ ] **Step 1: Write failing tests** (faux `ctx` comme dans `teacherService.test.js`)
  - `joinClass : code mal formé → invalid-code, aucune lecture` : saisies `'k7m 2po'` (O interdit) et `'K7M2P'`.
  - `joinClass : code inconnu → class-not-found`.
  - `joinClass : ' k7m-2px ' rejoint la classe de K7M2PX`. En une écriture groupée : l'élève (`pseudonym`, `level`, `class`, `subsystem` tirés du profil ; `classCode: 'K7M2PX'` ; `deviceUids: [uid]` ; `parentUids: []`) et `childCodes/{code}` → `{ classId, studentId }`. Le résultat contient `childCode` (8 signes).
  - `joinClass : sans utilisateur, connexion anonyme d'abord`.
  - `joinClass : code enfant déjà pris (permission-denied) → autre code, puis succès`.
  - `joinClass : réseau muet → unavailable après le délai` (`timeoutMs: 20`).
  - `rejoinWithChildCode : met à jour deviceUids (arrayUnion uid) et joinCode`.
  - Messages : `describeCloudError({ code: 'invalid-code' }).fr` contient `code de classe`, et `class-not-found` contient `Aucune classe`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/studentService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute le rattachement d'un profil élève à sa classe`

### Task 4: File d'envoi des scores

**Files:**
- Create: `src/sync/scoreSync.js`, `src/sync/scoreSync.test.js`

**Interfaces:**
- Consumes :
  - `getScores()`, `getProfiles()`, `ensureScoreIds()` (tâche 1) ;
  - `rejoinWithChildCode`, `ensureDeviceUser` (tâche 3) ;
  - `withTimeout`, `NETWORK_TIMEOUT_MS`.
- Produces (`src/sync/scoreSync.js`) :
  - `SENT_KEY = 'dibieSyncSent'` : tableau JSON des `id` déjà confirmés par le serveur.
  - `sanitizeScore(score): { gameType, score, niveau, date, details }` (pur ; filtre `details` comme dans les contraintes globales).
  - `pendingScores(profile, scores, sentIds): score[]` (pur) : scores du profil rattaché, avec un `id`, pas encore envoyés, dans l'ordre de date.
  - `pendingCount(profile): number` : lecture du `localStorage`, sans Firebase.
  - `syncProfile(ctx, profile, { timeoutMs }): Promise<{ sent: number, pending: number, error?: string }>` :
    - un `setDoc` par score, dans l'ordre ;
    - chaque `id` confirmé est ajouté à `SENT_KEY` aussitôt ;
    - un premier `permission-denied` → `rejoinWithChildCode` une fois, puis nouvel essai ;
    - `unavailable` → arrêt, avec le reste toujours en attente.

- [ ] **Step 1: Write failing tests**
  - `sanitizeScore` :
    - garde les 4 champs et des `details` simples ;
    - retire les objets, les tableaux, les textes de plus de 100 caractères, et les clés au-delà de 20.
  - `pendingScores` :
    - profil non rattaché → `[]` ;
    - exclut les scores déjà envoyés, ceux d'un autre profil, et ceux sans `id` ;
    - trie par date.
  - `syncProfile : envoie les 3 scores en attente, chacun une fois, au bon chemin`, `classes/{classId}/students/{studentId}/scores/{id}` ; `SENT_KEY` contient les 3 `id`.
  - `syncProfile : envoi idempotent`. Un second appel n'écrit rien. Un `setDoc` déjà arrivé au serveur mais dont la réponse a été perdue, puis renvoyé, est accepté par les règles et ne fait pas de doublon : même chemin, même `id`.
  - `syncProfile : coupure au milieu`. Le 2e `setDoc` rejette `unavailable` → résultat `{ sent: 1, pending: 2, error: 'unavailable' }` ; un nouvel appel envoie les 2 restants.
  - `syncProfile : permission refusée → rattachement par code enfant, puis envoi`. Le 1er `setDoc` rejette `permission-denied` → `updateDoc` du rattachement → les scores partent.
  - `syncProfile : permission toujours refusée après rattachement → error 'permission-denied', rien de marqué envoyé`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/scoreSync.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute la file d'envoi des scores`

### Task 5: Déclenchement de l'envoi et section « Ma classe » de l'élève

**Files:**
- Create: `src/sync/syncScheduler.js`, `src/sync/syncScheduler.test.js`, `src/components/StudentClass.jsx`, `src/styles/StudentClass.css`, `e2e/eleve-classe.spec.js`
- Modify: `src/main.jsx` (`startSyncScheduler()` si `isCloudConfigured()`), `src/db/index.js` (`saveScore` signale une fin de partie avec `window.dispatchEvent(new Event('dibie:score-saved'))`), `src/pages/StudentDashboard.jsx` (`<StudentClass />` si `isCloudConfigured()`)

**Interfaces:**
- Consumes : `pendingCount`, `syncProfile` (tâche 4) ; `joinClass` (tâche 3) ; `setProfileCloud`, `getProfiles`, `ensureScoreIds` (tâche 1) ; `loadFirebase`.
- Produces :
  - `src/sync/syncScheduler.js` :
    - `startSyncScheduler({ now, setTimer, online }): stop` ;
    - `runSyncOnce(): Promise<{ sent, pending }>` ;
    - `nextDelay(failures: number): number` (pur) : 30 s, 60 s, 120 s…, plafonné à 600 s.
  - Déclencheurs :
    - au démarrage ;
    - à l'événement `online` ;
    - `visibilitychange` vers visible ;
    - `dibie:score-saved` (avec 3 s de délai) ;
    - nouvel essai après échec, selon `nextDelay`.
  - Firebase n'est chargé que si le total de `pendingCount` est > 0 et que `navigator.onLine` est vrai.
  - `StudentClass` (sans props, profil de `useAppStore().user`) :
    - non rattaché : champ « Code de classe », bouton « Rejoindre ma classe », messages d'erreur via `describeCloudError` ;
    - rattaché : `Classe K7M2PX`, puis « Tous tes scores sont envoyés » ou « N score(s) en attente de réseau », et un bouton « Envoyer maintenant » s'il reste des scores en attente.

- [ ] **Step 1: Write failing tests**
  - `nextDelay(0..6)` → `[30000, 60000, 120000, 240000, 480000, 600000, 600000]`.
  - `runSyncOnce : aucun score en attente → Firebase jamais chargé` (`loadFirebase` injecté et espionné).
  - `runSyncOnce : hors ligne (navigator.onLine faux) → Firebase jamais chargé`.
  - e2e `sans configuration Firebase : tableau de bord élève inchangé, pas de section « Ma classe », aucune requête Firebase, aucune erreur` (même méthode que `e2e/enseignant-en-ligne.spec.js`).
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/syncScheduler.test.js`
- [ ] **Step 3: Implement the scheduler, the component, and the wiring**

Au rattachement réussi :

1. `ensureScoreIds()` ;
2. `setProfileCloud(...)` ;
3. un envoi immédiat (`runSyncOnce()`), non attendu par l'interface au-delà du message « Envoi… ».

- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/eleve-classe.spec.js e2e/enseignant-en-ligne.spec.js e2e/hors-ligne.spec.js`
- [ ] **Step 5: Parcours sur l'émulateur** (script Playwright hors dépôt, comme au lot 1, avec en plus `signInAnonymously` côté émulateur)

Déroulé :

1. Un enseignant crée une classe et note son code.
2. Un profil élève joue une partie **hors ligne**, puis rejoint la classe.
3. Il rejoue une partie.
4. On remet le réseau.
5. Lecture directe dans l'émulateur (REST, jeton `owner`) : la classe a 1 élève et 2 scores, sans doublon après un rechargement.
6. Téléphone partagé : l'enseignant se déconnecte, l'élève rejoue → le 3e score part (rattachement automatique).
7. Code mal tapé → message clair.

- [ ] **Step 6: Bundle**

Run: `npm run build`, puis la taille compressée de chaque fichier JS.
Expected :

- fichier principal ≤ 300 Ko ;
- total < 500 Ko.

- [ ] **Step 7: Commit** — `Ajoute l'envoi des scores en arrière-plan et la section Ma classe`

### Task 6: Mise en ligne

- [ ] **Step 1** : Isaac active **Anonyme** dans la console Firebase (Authentication, Mode de connexion). Sans cela, `signInAnonymously` échoue avec `auth/operation-not-allowed`.
- [ ] **Step 2** : déployer les règles (`npx firebase deploy --only firestore:rules --project dibie-a9d14`), ouvrir la pull request, puis la fusionner et redéployer `main` sur Vercel **avec l'accord d'Isaac**.
- [ ] **Step 3: Essai réel**

Sur téléphone :

1. Un profil élève rejoint la classe de test avec son code.
2. Il joue 2 parties, dont une en mode avion.
3. On remet le réseau.
4. « Tous tes scores sont envoyés ».
5. La console Firebase montre les 2 scores sous l'élève.

- [ ] **Step 4** : mettre à jour `PROJECT_STATUS.md` et le §9 de la spec.
