# Gestion des licences par école (espace Admin) — conception et plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (exécution directe demandée par Isaac le 2026-12-07 : « dès que tu as le plan, exécute-le »).

**Goal** : l'admin suit, école par école, l'état de l'abonnement (pilote gratuit, actif, suspendu), ses dates de début et de fin et une note ; il voit d'un coup d'œil les écoles à relancer. C'est le « bloc abonnement » de l'espace Admin, à côté des statistiques.

**Pourquoi** : monétisation prévue par licence annuelle par école (`CLAUDE.md`). Sans suivi, aucune école ne peut être relancée à temps.

**Choix de Claude** (Isaac peut les corriger) :

- **Suivi seulement** : ni paiement, ni facture, ni blocage. Une école dont la licence est expirée ou suspendue **continue de fonctionner** ; l'application affiche seulement l'état à l'admin. Aucun montant en champ : la `note` libre reçoit « 120 USD, payé le… ».
- **Statuts** : `pilote` (gratuit), `actif` (payant), `suspendu`. L'état « expirant » (30 jours ou moins) et « expiré » se calculent à partir de la date de fin ; ils ne sont pas saisis.
- **Identité d'une école** : la même que dans les statistiques (nom et ville sans accents ni casse). Deux écritures proches d'une même école regroupées par les statistiques partagent donc une seule licence.
- **Visible par l'admin seul.** Les enseignants et les parents ne voient jamais les licences.
- **Une école sans fiche** est « non définie », pas « pilote » : rien n'est supposé.

## Données

`licenses/{id}` — `id` = identité de l'école (`schoolKey`) avec espaces → `-` et `|` → `--` :

| Champ | Règle |
|---|---|
| `status` | `pilote`, `actif` ou `suspendu` |
| `startDate`, `endDate` | `AAAA-MM-JJ` ou `null` ; début ≤ fin |
| `note` | texte ≤ 200 signes (peut être vide) |
| `schoolName`, `town` | texte pour l'affichage, 1 à 80 et 1 à 60 signes |
| `updatedAt` | `request.time` |

Règles Firestore : lecture et écriture réservées à l'admin (`admins/{uid}`), champs exacts, pas de suppression.

## Global Constraints

- Lecture et écriture réservées à l'admin ; aucune donnée d'élève dans les licences.
- Aucune conséquence sur les jeux, les classes ni les élèves : rien ne se bloque.
- Textes en français et en anglais ; lisible à 320 px ; fichier principal ≤ 300 Ko compressé.
- Cellules du CSV passées par `toCsv` (formules neutralisées).
- Commits en français à l'impératif, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Un enseignant, un parent, un élève (connexion anonyme) ou un compte non admin lit ou écrit une licence : refusé. → Tâche 1.
2. Dates impossibles (`2026-02-31`), fin avant début, statut inconnu, note de 201 signes : refusés avec un message clair, rien d'écrit. → Tâche 2.
3. Licence « actif » qui expire demain, aujourd'hui, hier, sans date de fin : état juste (expirant, expirant 0 jour, expiré, actif). → Tâche 2.
4. École sans licence, ou nom d'école modifié par une écriture voisine : « non définie » ou licence retrouvée, jamais d'erreur. → Tâches 2 et 3.
5. Phone 320 px : badges, formulaire et tableau lisibles. → Tâche 3.

---

### Task 1: Règles Firestore des licences

**Files:** Modify `firestore.rules`, `firestore-rules/rules.test.js`.

**Interfaces:** `match /licenses/{id}` : `allow read: if isAdmin()` ; `allow create, update: if isAdmin() && isValidLicense(request.resource.data)` ; `allow delete: if false`. `isValidLicense(d)` : exactement les 7 champs ; `status` ∈ `pilote`, `actif`, `suspendu` ; `startDate` et `endDate` `null` ou texte `AAAA-MM-JJ` (`matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$')`) ; `note` texte de 200 signes au plus ; `schoolName` 1 à 80, `town` 1 à 60 ; `updatedAt == request.time`. L'identifiant doit correspondre à `^[a-z0-9-]{1,120}$`.

- [ ] **Step 1: Write failing tests** : l'admin crée, lit et modifie une licence ; refusé pour un enseignant, un appareil anonyme, un autre compte, un parent lié ; refusé : statut inconnu, champ en plus, date mal formée, note de 201 signes, `updatedAt` falsifié, identifiant à majuscules ou trop long ; suppression refusée même pour l'admin ; l'enseignant ne lit toujours pas ses propres classes d'un autre.
- [ ] **Step 2: Run, expect FAIL** — `npm run test:rules`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run test:rules`
- [ ] **Step 5: Commit** — `Ajoute les règles des licences`

### Task 2: Règles de calcul et lecture/écriture

**Files:** Create `src/sync/license.js`, `src/sync/license.test.js`. Modify `src/sync/adminService.js`, `src/sync/adminStatsService.test.js`.

**Interfaces:**
- `LICENSE_STATUSES = ['pilote', 'actif', 'suspendu']`.
- `licenseId(schoolKey): string` (espaces → `-`, `|` → `--`).
- `cleanLicense(input): { status, startDate, endDate, note }` : lève `{ code: 'invalid-license' }` pour un statut inconnu, une date qui n'existe pas dans le calendrier, une fin avant le début, une note de plus de 200 signes ; dates vides → `null` ; note rognée.
- `licenseState(license | null, today = new Date()): { state, daysLeft }` : `state` ∈ `none` (pas de fiche), `suspended`, `expired` (date de fin dépassée, sauf suspendue), `expiring` (actif ou pilote, fin dans 30 jours ou moins, `daysLeft` ≥ 0), `pilot`, `active` ; `daysLeft` = jours restants ou `null` sans date de fin.
- `adminService.js` : `listLicenses(ctx, { timeoutMs }): Promise<{ [id]: license }>` ; `saveLicense(ctx, school: { key, name, town }, input, { timeoutMs })` : `cleanLicense`, puis `setDoc` de `licenses/{licenseId(key)}` avec `updatedAt` serveur ; `schoolsToCsv(stats, licenses = {})` ajoute `Abonnement`, `Début`, `Fin`, `Note` (état calculé, dates, note ; vides sans licence).
- Messages `invalid-license` (fr et en).

- [ ] **Step 1: Write failing tests** : un par ligne du Review Focus 2 et 3 (`today` injecté, dates des deux côtés du 30e jour et du jour même) ; `saveLicense` écrit les 7 champs au bon chemin et refuse avant tout réseau ; `listLicenses` ; `schoolsToCsv` avec et sans licence, note « =x » neutralisée.
- [ ] **Step 2: Run, expect FAIL** — `node --test src/sync/license.test.js src/sync/adminStatsService.test.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm test`
- [ ] **Step 5: Commit** — `Ajoute le calcul et l'enregistrement des licences`

### Task 3: Bloc abonnement dans l'espace Admin

**Files:** Modify `src/components/AdminStats.jsx`, `src/styles/AdminStats.css`.

**Interfaces:** le calcul des statistiques lit aussi les licences. Le bloc affiche des cartes par état (pilote, actif, expirant, expiré, suspendu, non défini) ; chaque ligne du tableau par école reçoit un badge (état, date de fin, jours restants) et un bouton « Abonnement » qui ouvre un petit formulaire (statut, début, fin, note) avec « Enregistrer » ; l'export CSV inclut les nouvelles colonnes. Mentions : « Suivi seulement : une école expirée ou suspendue continue de fonctionner. » Champs de date : `type="date"`. Les boutons gardent leur couleur au toucher.

- [ ] **Step 1: Write failing tests** : garde-fous existants (`e2e/admin-en-ligne.spec.js`, `src/styles/lisibilite.test.js`).
- [ ] **Step 2: Run** — `npx playwright test e2e/admin-en-ligne.spec.js`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, expect PASS** — `npm run lint && npm test && npx playwright test e2e/admin-en-ligne.spec.js`
- [ ] **Step 5: Commit** — `Ajoute le bloc abonnement à l'espace Admin`

### Task 4: Parcours (statistiques et licences), relecture, mise en ligne

- [ ] **Step 1: Parcours sur l'émulateur** à 320 px : 2 enseignants, 3 classes (même école écrite de deux façons, une ancienne sans école), élèves actifs et inactifs ; l'admin calcule les statistiques : totaux exacts ; il saisit une licence (actif, fin dans 10 jours), puis une autre expirée, une suspendue ; états et cartes justes ; formulaire refuse les dates impossibles ; export CSV sans nom d'élève, avec l'abonnement ; un compte non admin et un enseignant ne lisent ni statistiques ni licences.
- [ ] **Step 2** : taille et syntaxe CSS du build.
- [ ] **Step 3: Relecture finale** par un relecteur neuf (statistiques et licences ensemble) ; corriger l'important, test d'abord.
- [ ] **Step 4: Après accord d'Isaac** : **règles d'abord** (elles ne font qu'ajouter), pull request, Vercel, essai réel, `PROJECT_STATUS.md`.
