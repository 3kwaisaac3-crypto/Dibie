# Sauvegarde en ligne — Lot 5 (profil sur un autre téléphone) — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** : avec le code enfant, un élève retrouve son profil, sa classe et ses scores sur un autre téléphone (ou après avoir vidé le navigateur).

**Architecture** : le nouveau téléphone se rattache à l'élève par le code enfant (règle existante du lot 2), recrée le profil local à partir du document de l'élève et recopie ses scores, notés comme déjà envoyés. Quand deux téléphones servent au même élève, chacun récupère les scores qui lui manquent avant d'écrire le résumé. Aucune règle Firestore ne change.

**Tech Stack** : React 18, Firebase 13.4, `node --test`, Playwright.

**Spec** : `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md` (§5.2, §5.6, §8, §10, §12).

**Choix de Claude** :

- **L'ancien téléphone continue de fonctionner.** Les deux s'échangent les scores.
- **Seuls les scores sont repris** : pas la progression détaillée ni les parties en cours (non-objectifs de la spec).
- **Pseudonyme déjà pris** sur le nouveau téléphone : suffixe « 2 », « 3 »…

## Global Constraints

- Aucun jeu n'attend le réseau ; sans configuration Firebase, écran des profils inchangé et aucune requête.
- Données locales en `localStorage` ; pas d'IndexedDB. Délai `NETWORK_TIMEOUT_MS`.
- Jamais de score en double (identifiant conservé).
- Textes en français et en anglais ; cibles ≥ 44 px ; lisible à 320 px.
- Fichier principal ≤ 300 Ko compressé (285,4 Ko au départ) : l'écran de récupération est chargé à part.
- CSS « petit écran » en `max-width` (réglage `cssTarget` de `vite.config.js`).
- Commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Récupération coupée au milieu puis relancée : un seul profil, aucun score en double. → Tâche 1.
2. Code d'un élève déjà présent sur ce téléphone : le profil existant est repris, pas de copie. → Tâche 1.
3. Code mal tapé, inconnu, élève supprimé, plus de place dans le téléphone : message clair, rien à moitié créé. → Tâche 1.
4. Deux téléphones qui jouent tous les deux : le résumé vu par l'enseignant compte toutes les parties. → Tâche 2.
5. Quota : sans second téléphone, aucune relecture des scores. → Tâche 2.
6. Enseignant connecté sur le nouveau téléphone : la récupération ne le déconnecte pas et les scores continuent de partir. → Tâche 4.

---

### Task 1: Récupérer un profil

**Files:** Create `src/sync/restoreService.js`, `src/sync/restoreService.test.js`. Modify `src/db/index.js` (+ test) , `src/sync/teacherService.js` (message).

**Interfaces:**
- `src/db/index.js` : `importScores(userId, scores: {id, gameType, score, niveau, date, details}[]): number` (ajoute les scores d'identifiant inconnu, `details` remis à plat comme à l'origine ; renvoie le nombre ajouté ; lève `{ code: 'storage-full' }` si l'écriture échoue) ; `findProfileByStudent(classId, studentId): profile | null`.
- `scoreSync.js` : exporter `markSent(ids: string[])`.
- `restoreProfile(ctx, rawCode, { timeoutMs }): Promise<{ profile, scores: number }>` : normalise ; `invalid-child-code`, `child-not-found` ; `ensureDeviceUser` ; rattachement (`rejoinWithChildCode`, un refus est accepté si l'élève reste lisible) ; lit l'élève et tous ses scores au serveur **avant** d'écrire quoi que ce soit ; profil existant (même élève) repris, sinon `createProfile` (suffixe en cas de nom pris) ; `setProfileCloud`, `importScores`, `markSent`.
- Message `storage` : « Plus de place dans ce téléphone. » (fr et en).

- [ ] **Step 1: Write failing tests** : un par règle ci-dessus et par ligne 1 à 3 du Review Focus (faux `ctx`, `localStorage` simulé) ; `importScores` : doublons ignorés, détails remis à plat ; `sanitizeScore(importé)` redonne le même contenu.
- [ ] **Step 2: Run, expect FAIL**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute la récupération d'un profil par le code enfant`

### Task 2: Deux téléphones, un seul résumé

**Files:** Modify `src/sync/scoreSync.js` (+ test), `src/sync/firebase.js` (`getCountFromServer`).

**Interfaces:** dans `syncProfile`, avant d'écrire `stats` : compter les scores de l'élève au serveur (`getCountFromServer`) ; s'il y en a plus que de scores envoyables du profil dans ce téléphone, les lire, `importScores`, `markSent`, puis calculer le résumé. Échec du comptage ou de la lecture : `error`, résumé non écrit, nouvel essai plus tard.

- [ ] **Step 1: Write failing tests** : `autre téléphone : les scores manquants sont repris et comptés dans le résumé` ; `comptage égal → aucune lecture des scores` ; `comptage impossible → résumé non écrit, error` ; `aucun doublon au passage suivant`.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/scoreSync.test.js`
- [ ] **Step 3: Implement** (adapter le faux `ctx` des tests existants)
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Reprend les scores d'un autre téléphone avant le résumé`

### Task 3: Écran « J'ai déjà un profil »

**Files:** Create `src/components/RestoreProfile.jsx`, `src/styles/RestoreProfile.css`, `e2e/recuperer-profil.spec.js`. Modify `src/pages/Profiles.jsx`.

**Interfaces:** sur l'écran des profils (si `isCloudConfigured()`), un bouton « J'ai déjà un profil sur un autre téléphone » ouvre le champ « Code enfant » (composant chargé par `React.lazy`) ; indication « Demande-le à ton enseignant ou à tes parents » ; réussite : le profil est choisi et son tableau de bord s'ouvre ; erreurs par `describeCloudError` ; hors ligne : message tout de suite.

- [ ] **Step 1: Write failing test** : e2e `sans configuration : écran des profils inchangé, aucune requête Firebase` (garde-fou).
- [ ] **Step 2: Run**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npm run build && npx playwright test e2e/recuperer-profil.spec.js e2e/eleve-classe.spec.js e2e/hors-ligne.spec.js`
- [ ] **Step 5: Commit** — `Ajoute l'écran de récupération d'un profil`

### Task 4: Parcours, relecture, mise en ligne

- [ ] **Step 1: Parcours sur l'émulateur** à 320 px : téléphone A joue et rejoint ; B récupère avec le code (mauvais code d'abord) : mêmes points ; B joue, A joue ; après envoi des deux, l'enseignant voit le total exact et le nombre exact de scores en ligne ; récupération relancée sur B : pas de second profil ; B avec un enseignant connecté.
- [ ] **Step 2** : taille et syntaxe CSS du build.
- [ ] **Step 3: Relecture finale** par un relecteur neuf ; corriger l'important, test d'abord.
- [ ] **Step 4: Après accord d'Isaac** : pull request, Vercel (aucune règle à déployer), essai réel, `PROJECT_STATUS.md`, spec §13.
