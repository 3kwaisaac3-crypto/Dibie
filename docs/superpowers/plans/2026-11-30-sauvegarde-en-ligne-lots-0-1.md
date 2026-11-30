# Sauvegarde en ligne — Lots 0 et 1 — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** : poser les fondations de la sauvegarde en ligne.

- Lot 0 :
  - page « Données personnelles » et brouillon du consentement ;
  - service worker limité au site ;
  - projet Firebase configuré.
- Lot 1 :
  - Firebase chargé à la demande ;
  - comptes enseignants ;
  - classes avec code de classe ;
  - règles Firestore testées.

**Architecture** :

- Un dossier `src/sync/` regroupe tout le code en ligne.
- Firebase (Auth + Firestore, cache en mémoire seulement) est chargé par `import()` dynamique : jamais au démarrage ni pendant un jeu.
- Les règles Firestore sont dans `firestore.rules`, testées sur l'émulateur avec `@firebase/rules-unit-testing`.
- L'espace Enseignant gagne une section « Ma classe en ligne », masquée si Firebase n'est pas configuré.

**Tech Stack** : React 18, Vite, Zustand, `firebase` (modulaire v11+), `firebase-tools`, `@firebase/rules-unit-testing`, `node --test`, Playwright.

**Spec** : `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md`. Les lots 2 à 5 auront leur propre plan.

## Global Constraints

- Le jeu n'appelle jamais le réseau. Firebase n'est importé que par `src/sync/firebase.js`, et seulement par `import()` dynamique.
- Pas d'IndexedDB : Firestore utilise `memoryLocalCache()`, jamais `persistentLocalCache`.
- Le fichier JS principal reste ≤ 300 Ko compressé (aujourd'hui 274 Ko) ; Firebase vit dans des fichiers séparés ; le total doit rester sous 500 Ko compressé (CLAUDE.md).
- Données en ligne au lot 1 : des classes (`name`, `level`, `subsystem`, `className`, `teacherUid`, `code`, `createdAt`) et des codes (`classCodes/{code}` → `{ classId }`). Aucune donnée d'élève.
- Codes :
  - alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 signes, sans 0, O, 1, I, L) ;
  - code de classe : 6 signes ;
  - code enfant : 8 signes.
- Configuration publique dans `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (`.env.local`, non commité, et variables Vercel).
- Textes de l'interface en français et en anglais, via `t(fr, en)` comme les pages existantes ; CSS natif ; cibles d'au moins 44 px ; lisible à 320 px.
- Commits en français, à l'impératif court, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Logique hors des composants (CLAUDE.md) : les composants appellent `src/sync/*`.

## Review Focus

1. **Application sans configuration Firebase** (`.env.local` absent, tests e2e actuels) : tout marche comme avant, la section en ligne est absente, aucune erreur en console. → Tâche 5, test e2e.
2. **Enseignant hors ligne** qui ouvre « Ma classe en ligne » : un message clair (« Connexion Internet nécessaire »), pas de chargement infini. → Tâche 5, test unitaire de `describeCloudError`.
3. **Code de classe déjà pris** à la création : l'application tire un autre code, sans erreur visible. → Tâche 4, test des règles et test de `createClass` avec un tirage forcé.
4. **Un autre enseignant connecté** tente de lire ou modifier une classe qui n'est pas la sienne : refusé. → Tâche 3, tests des règles.
5. **Service worker** : une réponse venant d'un autre site (Firebase, Google) n'est jamais mise en cache. → Tâche 1, test e2e.

---

### Task 1: Service worker limité au site

**Files:**
- Modify: `public/service-worker.js` (gestionnaire `fetch`, l. 38-75)
- Test: `e2e/hors-ligne.spec.js` (projet Playwright « build »)

**Interfaces:**
- Consumes: —
- Produces: le service worker ignore toute requête dont l'origine n'est pas celle du site.

- [ ] **Step 1: Write the failing test**

Dans `e2e/hors-ligne.spec.js`, ajouter le test `requête vers un autre site : jamais mise en cache`.

- La page de build (port `BUILD_PORT`) fait un `fetch` vers `http://localhost:${PORT}/favicon.svg`, c'est-à-dire le serveur de développement : une autre origine, que Vite sert avec CORS.
- Ensuite :

```js
const urls = await page.evaluate(async () => {
  const keys = await Promise.all((await caches.keys()).map(async n => (await (await caches.open(n)).keys()).map(r => r.url)))
  return keys.flat()
})
expect(urls.some(u => u.startsWith(`http://localhost:${PORT}/`))).toBe(false)
```

- [ ] **Step 2: Run it, expect FAIL**

Run: `npx playwright test e2e/hors-ligne.spec.js -g "autre site"`
Expected : FAIL. L'URL du serveur de développement est dans le cache.

- [ ] **Step 3: Implement**

Au début du gestionnaire `fetch` : `if (new URL(request.url).origin !== self.location.origin) return`, avec un commentaire (« réponses Firebase / Google : jamais en cache »).

- [ ] **Step 4: Run the test and the whole offline spec, expect PASS**

Run: `npx playwright test e2e/hors-ligne.spec.js`
Expected : tous les tests passent.

- [ ] **Step 5: Commit**

```bash
git add public/service-worker.js e2e/hors-ligne.spec.js
git commit -m "Limite le service worker aux requêtes du site"
```

### Task 2: Page « Données personnelles » et brouillon du consentement

**Files:**
- Create: `src/pages/PrivacyPage.jsx`, `src/styles/PrivacyPage.css`, `docs/consentement-parents.md`
- Modify: `src/App.jsx` (page `privacy`), `src/pages/Profiles.jsx` et `src/pages/RoleSelect.jsx` (lien en bas de page)
- Test: `e2e/donnees-personnelles.spec.js`

**Interfaces:**
- Consumes: `useAppStore().setCurrentPage`.
- Produces: page `'privacy'`, atteinte par `setCurrentPage('privacy')` ; bouton « Retour » vers la page précédente (`previousPage` gardé dans le composant ; sinon `'profiles'`).

- [ ] **Step 1: Write the failing e2e test**

Test `lien « Données personnelles » depuis les profils, en français et en anglais`.

- Depuis l'écran des profils, cliquer sur le lien `Données personnelles` : le titre `h1` vaut `Données personnelles`.
- La page contient :
  - `pseudonyme, niveau, classe et scores` ;
  - `jusqu'à la fin de l'année scolaire 2026-2027` ;
  - `Isaac`.
- « Retour » ramène aux profils.
- Même parcours en anglais : titre `Personal data`.

- [ ] **Step 2: Run, expect FAIL** (lien absent)

- [ ] **Step 3: Implement the page**

Le contenu suit le §5.6 de la spec, en français et en anglais, en 5 sections courtes :

1. **Ce qui est collecté** : pseudonyme, niveau, classe et scores, seulement si le profil rejoint une classe. Jamais de vrai nom, de photo ni de téléphone.
2. **Qui le voit** : l'enseignant de la classe, le parent qui a le code enfant, et Isaac (Dibiè) pour analyser le pilote.
3. **Combien de temps** : jusqu'à la fin de l'année scolaire 2026-2027, puis suppression, sauf accord renouvelé de l'école.
4. **Suppression** : la demander à l'enseignant, qui peut retirer l'élève, ou à isaac@dibie.cm.
5. **Sans classe** : tout reste sur le téléphone.

Mention en tête : « Brouillon à faire relire par un juriste ».

- [ ] **Step 4: Write `docs/consentement-parents.md`**

Le brouillon du formulaire papier contient :

- l'école ;
- la classe ;
- le pseudonyme de l'enfant ;
- les cases « J'accepte que les scores de mon enfant soient envoyés en ligne » et « J'ai reçu le code enfant » ;
- la date et la signature ;
- le rappel des 5 points de la page.

En tête : « BROUILLON — à relire par un juriste avant usage ».

- [ ] **Step 5: Run e2e + lint, expect PASS**

Run: `npx playwright test e2e/donnees-personnelles.spec.js && npm run lint`

- [ ] **Step 6: Commit**

```bash
git add src/pages/PrivacyPage.jsx src/styles/PrivacyPage.css src/App.jsx src/pages/Profiles.jsx src/pages/RoleSelect.jsx docs/consentement-parents.md e2e/donnees-personnelles.spec.js
git commit -m "Ajoute la page Données personnelles et le brouillon de consentement"
```

### Task 3: Projet Firebase, règles Firestore et leurs tests

C'est une tâche avec des **actions d'Isaac**, guidées pas à pas. Rien ne s'installe sans son accord.

**Files:**
- Create: `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `firestore-rules/rules.test.js`
- Modify: `package.json` (dépendances de développement `firebase-tools`, `@firebase/rules-unit-testing` ; script `test:rules`), `.gitignore` (`.env.local` est déjà couvert par `*.local` : à vérifier ; ajouter `firebase-debug.log`, `firestore-debug.log`)

**Interfaces:**
- Consumes: —
- Produces: règles d'accès aux collections `classes` et `classCodes`, testées. Le script `npm run test:rules` lance `firebase emulators:exec --only firestore "node --test firestore-rules/"`.

- [ ] **Step 1: Isaac crée le projet (guidé)**

Dans la console Firebase :

1. Créer le projet « dibie ».
2. Activer **Authentication**, avec les méthodes Google et Courriel / mot de passe.
3. Ajouter les domaines autorisés `dibie.vercel.app` et `localhost`.
4. Créer **Firestore** en mode production, région `europe-west1`. Choix de Claude : la latence depuis le Cameroun passe le plus souvent par l'Europe.
5. Ajouter une **application Web** et donner à Claude les 4 valeurs de configuration. Ce sont des valeurs publiques.

- [ ] **Step 2: Install Java 21 (avec accord d'Isaac)**

Run: `winget install Microsoft.OpenJDK.21`
Puis vérifier avec `java -version`.
Expected : `openjdk version "21...`.

- [ ] **Step 3: Write the failing rules tests** (`firestore-rules/rules.test.js`)

Avec `initializeTestEnvironment({ projectId: 'demo-dibie', firestore: { rules } })` :

- `enseignant : crée sa classe et son code en une écriture groupée` → `assertSucceeds`.
- `enseignant : ne peut pas créer une classe au nom d'un autre` (`teacherUid` ≠ `auth.uid`) → `assertFails`.
- `code déjà pris : création refusée` (`classCodes/K7M2PX` existe déjà) → `assertFails`.
- `code qui ne pointe pas sur la classe créée : refusé` → `assertFails`.
- `autre enseignant : ne lit ni ne modifie la classe` → `assertFails` pour `get`, puis `update`.
- `utilisateur connecté : lit un code (get), mais ne liste pas classCodes` → `get` `assertSucceeds`, `list` `assertFails`.
- `non connecté : rien` → `assertFails` sur `get` d'une classe et d'un code.
- `admin : lit toutes les classes` (`admins/{uid}` existe) → `assertSucceeds` ; `admin : n'écrit pas` → `assertFails`.

- [ ] **Step 4: Run, expect FAIL**

Run: `npm run test:rules`
Expected : FAIL, les règles sont absentes ou refusent tout.

- [ ] **Step 5: Write `firestore.rules`**

Les règles reprennent le §5.4 de la spec, restreintes aux collections du lot 1 (`classes`, `classCodes`, `admins`) ; tout le reste est refusé.

- La création d'un code exige `getAfter(/classes/$(data.classId)).data.code == codeId` et `!exists(...)` avant.
- Une classe ne se crée que si `existsAfter(/classCodes/$(code))` pointe sur elle.

- [ ] **Step 6: Run, expect PASS**

Run: `npm run test:rules`

- [ ] **Step 7: Deploy rules**

Avec l'accord d'Isaac, après `npx firebase login`, connexion validée dans le navigateur :
Run: `npx firebase deploy --only firestore:rules`

- [ ] **Step 8: Commit**

```bash
git add firebase.json .firebaserc firestore.rules firestore.indexes.json firestore-rules/ package.json package-lock.json .gitignore
git commit -m "Ajoute les règles Firestore des classes et leurs tests"
```

### Task 4: Module Firebase à la demande, codes et service des classes

**Files:**
- Create:
  - `src/sync/firebaseConfig.js`, `src/sync/firebase.js`
  - `src/sync/codes.js`, `src/sync/codes.test.js`
  - `src/sync/teacherService.js`, `src/sync/teacherService.test.js`
- Modify: `package.json` (dépendance `firebase`), `vite.config.js` si besoin d'un `manualChunks` pour isoler Firebase

**Interfaces:**
- Consumes: règles de la tâche 3.
- Produces:
  - `src/sync/firebaseConfig.js` :
    - `export const FIREBASE_CONFIG` (objet, ou `null` si une variable manque) ;
    - `export function isCloudConfigured(): boolean`.
  - `src/sync/firebase.js` : `export async function loadFirebase(): Promise<{ auth, db, fb }>`.
    - Si `import.meta.env.VITE_FIREBASE_USE_EMULATOR === '1'`, il branche `connectAuthEmulator(auth, 'http://localhost:9099')` et `connectFirestoreEmulator(db, 'localhost', 8080)`.
    - `fb` regroupe les fonctions Firebase importées dynamiquement.
    - Le chargement n'a lieu qu'une seule fois.
    - Firestore est initialisé par `initializeFirestore(app, { localCache: memoryLocalCache() })`.
  - `src/sync/codes.js` :
    - `CODE_ALPHABET`, `CLASS_CODE_LENGTH = 6`, `CHILD_CODE_LENGTH = 8` ;
    - `generateCode(length: number, random = Math.random): string` ;
    - `normalizeCode(input: string): string` (majuscules ; retire les espaces et les tirets) ;
    - `isValidCode(code: string, length: number): boolean`.
  - `src/sync/teacherService.js` (chaque fonction reçoit `{ auth, db, fb }`, injectable dans les tests) :
    - `signInWithGoogle(ctx)`, `signInWithEmail(ctx, email, password)`, `createEmailAccount(ctx, email, password)`, `signOut(ctx)` ;
    - `onTeacherChange(ctx, callback): unsubscribe` ;
    - `createClass(ctx, { name, level, subsystem, className }, { random, maxTries = 5 }) : Promise<{ classId, code }>` ;
    - `listMyClasses(ctx): Promise<Array<{ id, name, level, subsystem, className, code, createdAt }>>` ;
    - `describeCloudError(error): { fr: string, en: string }`.

- [ ] **Step 1: Write failing unit tests**

`src/sync/codes.test.js` :

- `generateCode` : longueur 6 et 8 ; seulement des signes de `CODE_ALPHABET` ; même suite pour un même `random` injecté.
- `normalizeCode(' k7m-2px ') === 'K7M2PX'`.
- `isValidCode('K7M2PX', 6) === true` ; faux pour `'K7M2P0'` (0 interdit) et pour une mauvaise longueur.
- `CODE_ALPHABET.length === 31`.

`src/sync/teacherService.test.js`, avec un faux `ctx` en mémoire (objets simulant `writeBatch`, `doc`, `getDocs` ; pas de réseau) :

- `createClass` écrit en une seule écriture groupée la classe (avec `teacherUid` = utilisateur courant) et `classCodes/{code}` → `{ classId }`.
- Code déjà pris :
  - le faux lot échoue une fois avec `permission-denied` (code pris) ;
  - `createClass` réessaie avec un autre code et réussit ;
  - au-delà de `maxTries`, il lève une erreur.
- `listMyClasses` filtre `teacherUid == uid` et trie par `createdAt` décroissant.
- `describeCloudError` :
  - `{ code: 'unavailable' }` → `fr` contient `Connexion Internet nécessaire` ;
  - `auth/wrong-password` et `auth/invalid-credential` → `Courriel ou mot de passe incorrect` ;
  - autre cas → message générique.

- [ ] **Step 2: Run, expect FAIL**

Run: `node --test src/sync/`

- [ ] **Step 3: Implement the four modules**

Les signatures sont celles ci-dessus. `firebase.js` utilise `Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])`. La connexion Google passe par `signInWithRedirect` (spec §5.8).

- [ ] **Step 4: Run, expect PASS**

Run: `npm test && npm run lint`

- [ ] **Step 5: Check bundle split**

Run: `npm run build`, puis mesurer la taille compressée de chaque fichier JS de `dist/assets`.
Expected :

- fichier principal ≤ 300 Ko compressé ;
- Firebase dans un ou plusieurs fichiers séparés ;
- total < 500 Ko.

- [ ] **Step 6: Commit**

```bash
git add src/sync/ package.json package-lock.json vite.config.js
git commit -m "Ajoute le chargement de Firebase à la demande et le service des classes"
```

### Task 5: Section « Ma classe en ligne » dans l'espace Enseignant

**Files:**
- Create: `src/components/TeacherCloud.jsx`, `src/styles/TeacherCloud.css`
- Modify: `src/pages/TeacherDashboard.jsx` (afficher `<TeacherCloud />` si `isCloudConfigured()`)
- Test: `e2e/enseignant-en-ligne.spec.js`

**Interfaces:**
- Consumes: `isCloudConfigured`, `loadFirebase`, et toutes les fonctions de `teacherService.js` (tâche 4).
- Produces: un composant sans props.
  - États : `hidden` (non configuré), `loading`, `signedOut`, `signedIn`, `error`.
  - En `signedIn` : liste des classes (nom, niveau, code en gros caractères) et formulaire « Créer une classe » (nom, niveau, sous-système, classe facultative).

- [ ] **Step 1: Write the failing e2e test (sans configuration Firebase)**

Test `sans configuration Firebase : espace Enseignant inchangé, aucune section en ligne, aucune erreur`.

- Ouvrir l'espace Enseignant.
- `.teacher-cloud` est absent.
- `suivreErreurs(page)` ne relève aucune erreur.

Le serveur e2e tourne sans `.env.local` : vérifier que `playwright.config.js` ne charge pas de variables `VITE_FIREBASE_*`.

- [ ] **Step 2: Run, expect PASS for absence, then add the component**

C'est le cas « non configuré ». Le test protège contre une régression.

- [ ] **Step 3: Implement `TeacherCloud.jsx`**

- Firebase n'est chargé qu'au clic sur « Se connecter » ou si une session existe : `onTeacherChange` après un `loadFirebase()` déclenché à l'ouverture de la section.
- Les erreurs s'affichent avec `describeCloudError` ; le message hors ligne vient de la Review Focus n° 2.
- Rappel sous le formulaire de création : « Donnez le code de classe aux élèves : ils l'entreront une seule fois. »

- [ ] **Step 4: Manual check on the emulator**

Lancer `npx firebase emulators:start --only auth,firestore`, puis `npm run dev` avec, dans `.env.local`, `VITE_FIREBASE_USE_EMULATOR=1`. `firebase.js` branche alors `connectAuthEmulator` et `connectFirestoreEmulator`.

Parcours à vérifier :

1. Créer un compte par courriel.
2. Créer 2 classes.
3. Voir les 2 codes.
4. Se déconnecter, puis se reconnecter.
5. Les classes sont toujours là.

- [ ] **Step 5: Run all checks**

Run: `npm run lint && npm test && npm run test:rules && npx playwright test e2e/enseignant-en-ligne.spec.js e2e/donnees-personnelles.spec.js e2e/hors-ligne.spec.js`
Expected : tout passe.

- [ ] **Step 6: Commit, push, open PR**

```bash
git add src/components/TeacherCloud.jsx src/styles/TeacherCloud.css src/pages/TeacherDashboard.jsx src/sync/firebase.js e2e/enseignant-en-ligne.spec.js
git commit -m "Ajoute la section Ma classe en ligne dans l'espace Enseignant"
```

### Task 6: Mise en ligne

- [ ] **Step 1** : ajouter les 4 variables `VITE_FIREBASE_*` sur Vercel (`npx vercel env add`, environnement Production), avec l'accord d'Isaac.
- [ ] **Step 2** : après la fusion de la pull request, redéployer `main` depuis une copie propre (`git worktree`), comme le 2026-11-30.
- [ ] **Step 3: Essai réel**

Sur https://dibie.vercel.app :

1. Créer un compte enseignant avec Google, sur téléphone.
2. Créer une classe.
3. Puis, en mode avion : les jeux marchent toujours, et la section en ligne affiche « Connexion Internet nécessaire ».

- [ ] **Step 4** : mettre à jour `PROJECT_STATUS.md` (lots 0 et 1 faits ; adresse du site et commit déployé) et la spec si un choix a changé.
