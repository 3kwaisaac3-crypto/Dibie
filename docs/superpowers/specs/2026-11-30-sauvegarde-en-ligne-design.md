# Sauvegarde en ligne des scores et espace Parent : conception

**Date** : 2026-11-30.
**Statut** : à valider par Isaac.
**Branche** : `feature/sauvegarde-en-ligne`.
**Décisions d'Isaac (2026-11-30)** : Firebase ; accès des parents par un code enfant ; compte admin pour Isaac (lecture seule de toutes les classes, export CSV) ; données gardées jusqu'à la fin de l'année scolaire 2026-2027 ; Claude prépare un brouillon de la page « données personnelles » et du formulaire de consentement, à faire relire par un juriste.

## 1. Pourquoi

Le pilote avec 40 enseignants doit produire des données exploitables. Aujourd'hui, tout reste dans le téléphone (`localStorage`, via `src/db/index.js`) :

- l'enseignant ne voit que les élèves qui ont joué sur **son** appareil ;
- un parent ne voit rien : l'espace Parent n'est qu'un texte d'attente ;
- un téléphone perdu, ou Chrome vidé, efface les scores de l'élève.

Avec ce chantier :

- **l'enseignant** suit sa classe, quel que soit le téléphone utilisé par chaque élève ;
- **le parent** voit la progression de son enfant, en lecture seule ;
- **l'élève** retrouve ses scores s'il change de téléphone.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**

- Comptes enseignants ; classes avec un code de classe.
- Envoi en ligne des scores des profils rattachés à une classe, en arrière-plan.
- Tableau de bord Enseignant par classe.
- Espace Parent avec un code enfant.
- Récupération d'un profil sur un autre téléphone.

**Non-objectifs (pour plus tard)**

- Vrais noms des élèves.
- Messagerie.
- Paiements.
- Application Android (Capacitor).
- Passage à PostgreSQL / Hetzner.
- Envoi en ligne du détail réponse par réponse (`dibieProgress`).
- Envoi des parties en cours (`dibieMysteryInProgress`).

**Anti-objectifs (échec même si « ça marche »)**

- Un jeu qui attend le réseau, ou qui ne marche plus hors ligne.
- Un score perdu parce que le réseau a coupé.
- Une donnée d'enfant visible par quelqu'un qui n'est ni son enseignant ni son parent.
- Une donnée identifiante envoyée en ligne : nom réel, photo, téléphone, lieu.
- Une application nettement plus lente au démarrage sur un téléphone d'entrée de gamme.

## 3. Contraintes

- **Hors ligne d'abord** (CLAUDE.md) :
  - le score est enregistré dans le téléphone **avant** toute tentative d'envoi ;
  - le jeu n'appelle jamais le réseau pendant une partie.
- **Pas d'IndexedDB** (CLAUDE.md : abandonné, bogues sous Windows).
  - Firestore est utilisé **sans** sa mémoire hors ligne sur disque (cache en mémoire seulement).
  - La file d'envoi est la nôtre, dans `localStorage`.
- **Taille** : l'application compressée fait 274 Ko, la limite est de 500 Ko.
  - Firebase (Auth + Firestore) ajoute environ 150 Ko.
  - Il est donc **chargé à la demande** (`import()` dynamique), jamais au démarrage d'un jeu.
- **Offre gratuite de Firebase (Spark)** :
  - pas de Cloud Functions ;
  - toute la sécurité repose sur les **règles Firestore** ;
  - quotas : 20 000 écritures et 50 000 lectures par jour.
- **Données de mineurs** :
  - minimisation : seuls le pseudonyme, le niveau, la classe et les scores partent en ligne ;
  - page « données personnelles » et accord de l'école et des parents avant le pilote ;
  - la loi camerounaise de 2024 sur les données personnelles s'applique : relecture par un juriste, hors de ce chantier.
- **Service worker** :
  - aujourd'hui, il met en cache **toutes** les requêtes GET, y compris vers d'autres sites ;
  - il faut le limiter aux requêtes du site lui-même, sinon il servirait des réponses Firebase périmées.

## 4. Approches envisagées

| Approche | Avantages | Inconvénients | Choix |
|---|---|---|---|
| A. Firebase (Auth + Firestore) | Prévu dans CLAUDE.md ; connexion Google simple ; règles de sécurité côté serveur ; gratuit pour le pilote | Migration future vers PostgreSQL à prévoir | **Retenue par Isaac** |
| B. Supabase | PostgreSQL comme la cible à long terme | File hors ligne à écrire nous-mêmes ; projet gratuit mis en pause après une semaine sans activité | Écartée |
| C. Serveur maison sur Vercel | Contrôle total | Long ; sécurité à écrire nous-mêmes pour des données d'enfants | Écartée |

**Choix de Claude, à corriger si besoin** : **Firestore** plutôt que Realtime Database, citée dans CLAUDE.md.

- Ses requêtes par classe et ses règles de sécurité sont nettement plus simples à écrire et à vérifier.
- Les quotas gratuits suffisent.

## 5. Conception

### 5.1 Qui se connecte

| Qui | Comment | Ce qu'il voit ou fait |
|---|---|---|
| Enseignant | Compte Firebase : Google, ou courriel et mot de passe | Crée ses classes ; voit les élèves et les scores de ses classes |
| Appareil d'élève | Connexion **anonyme** Firebase, invisible pour l'enfant | Envoie les scores des profils rattachés sur cet appareil |
| Parent | Connexion anonyme, puis **code enfant** | Lit les scores de l'enfant ou des enfants liés |
| Admin | Inchangé (local) | — |

L'accès Enseignant et Parent actuel (choisir un rôle) reste possible **sans compte** : la vue locale est inchangée. La vue en ligne demande la connexion.

### 5.2 Codes

- **Code de classe**
  - 6 caractères, alphabet sans caractères ambigus (pas de 0/O, 1/I/L), par exemple `K7M2PX`.
  - Créé avec la classe et affiché à l'enseignant.
  - L'élève l'entre **une fois** pour rattacher son profil.
- **Code enfant**
  - 8 caractères, même alphabet, unique par élève.
  - Affiché à l'enseignant sur la fiche de l'élève, pour le donner au parent.
  - Sert aussi à **récupérer le profil** sur un autre téléphone.
  - Choix de Claude : ainsi, un camarade qui connaît seulement le code de classe ne peut pas prendre la place d'un autre élève.

### 5.3 Données dans Firestore

```
classes/{classId}
  name, level, subsystem, className?, teacherUid, code, createdAt
classes/{classId}/students/{studentId}
  pseudonym, level, class, subsystem, childCode,
  deviceUids: [uid...], parentUids: [uid...], createdAt
classes/{classId}/students/{studentId}/scores/{scoreId}
  gameType, score, niveau, date, details (sans donnée identifiante)
classCodes/{code}  -> { classId }
childCodes/{code}  -> { classId, studentId }
```

- `scoreId` est créé dans le téléphone au moment du `saveScore` local. Renvoyer deux fois le même score ne crée donc jamais de doublon (envoi idempotent).
- Le profil local garde son `id` actuel et reçoit `{ classId, studentId }` une fois rattaché.

### 5.4 Règles de sécurité (principe)

- **Enseignant** : lit et écrit ses classes (`teacherUid == auth.uid`), et lit les élèves et les scores de ces classes.
- **Appareil d'élève** :
  - crée un élève dans une classe s'il connaît le code de classe (lecture de `classCodes/{code}` ; `get` permis, `list` interdit) ;
  - écrit des scores seulement pour un élève dont `deviceUids` contient son `uid`.
- **Rattachement par code enfant** : un appareil ou un parent s'ajoute à `deviceUids` ou `parentUids`. La règle vérifie que le code fourni correspond à `childCodes/{code}`, qui pointe sur cet élève.
- **Parent** : lit l'élève et ses scores si `parentUids` contient son `uid`.
- **Admin (Isaac)** : lecture seule de toutes les classes, élèves et scores, pour analyser le pilote. Son `uid` est inscrit dans un document `admins/{uid}`, créé à la main dans la console. Il exporte un fichier CSV depuis son espace.
- **Tout le reste est refusé**, y compris lister les codes.
- Les règles sont **testées** avec l'émulateur Firebase.

### 5.5 Envoi hors ligne

1. `saveScore` est inchangé dans le jeu : enregistrement local d'abord. Il ajoute en plus le score à une file `dibieSyncQueue` (`localStorage`) si le profil est rattaché.
2. Un module de synchronisation, chargé à la demande, vide la file :
   - quand le réseau revient (`online`) ;
   - au démarrage de l'application ;
   - en revenant au premier plan ;
   - avec un intervalle de nouvel essai qui s'allonge.
3. Un score ne sort de la file qu'**après confirmation** du serveur.
4. **Rattachement d'un profil existant** : ses scores locaux passés partent aussi. Choix de Claude : l'historique du pilote est complet dès le départ.
5. Les envois se font **hors de toute partie** : jamais d'attente pendant un jeu.

### 5.6 Écrans

- **Profils (élève)** :
  - bouton « Rejoindre ma classe » sur un profil non rattaché, puis saisie du code de classe ;
  - petit indicateur d'envoi (« Scores envoyés » / « En attente de réseau ») ;
  - lien « J'ai déjà un profil sur un autre téléphone », puis saisie du code enfant ;
  - rappel à la création : « N'écris pas ton vrai nom ».
- **Espace Enseignant** :
  - connexion, puis liste des classes, puis création d'une classe (affiche le code de classe) ;
  - pour chaque classe : élèves avec points, parties jouées, dernier jeu, et détail par jeu ;
  - fiche élève avec son code enfant.
- **Espace Parent** :
  - « Ajouter mon enfant », puis saisie du code enfant ;
  - progression : scores par jeu, dernière activité, évolution ;
  - lecture seule.
- **Page « Données personnelles »** : ce qui est collecté, qui le voit (l'enseignant, le parent lié, et Isaac pour l'analyse du pilote), combien de temps, comment demander la suppression.
  - Durée de conservation : jusqu'à la fin de l'année scolaire 2026-2027, puis suppression, sauf accord renouvelé de l'école (décision d'Isaac).
- **Vue admin** : dans l'espace Admin, une fois connecté avec le compte d'Isaac : toutes les classes, en lecture seule, avec un export CSV des scores.

### 5.7 Configuration

- Projet Firebase créé par Isaac : console Firebase, ou outil `firebase` après une connexion validée dans le navigateur.
- Configuration publique de l'application web dans des variables `VITE_FIREBASE_*`, sur Vercel et en local (`.env.local`, non commité).
- Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore.

## 6. Découpage

| Lot | Contenu |
|---|---|
| 0 | Brouillons « données personnelles » et formulaire de consentement ; service worker limité au site ; projet Firebase et configuration |
| 1 | Module Firebase chargé à la demande ; comptes enseignants ; classes et code de classe ; règles et tests sur l'émulateur |
| 2 | Rattachement d'un profil ; file d'envoi ; envoi de l'historique ; indicateur |
| 3 | Tableau de bord Enseignant par classe ; fiche élève et code enfant ; suppression d'un élève ; vue admin et export CSV |
| 4 | Espace Parent (code enfant, progression) |
| 5 | Récupération d'un profil sur un autre téléphone |

Chaque lot a sa pull request, ses tests unitaires, ses tests de bout en bout et un essai hors ligne.

### 5.8 Précisions (choix de Claude, à corriger si besoin)

- **Création d'un élève** : en une seule écriture groupée (batch), l'appareil crée l'élève et son `childCodes/{code}`.
  - La règle refuse un code déjà pris, ou qui ne pointe pas sur l'élève créé.
  - L'appareil tire un nouveau code en cas de collision.
- **Preuve du code enfant** : l'appareil ou le parent écrit le code dans le champ `joinCode` de la mise à jour. La règle vérifie avec `get(/childCodes/joinCode)` que le code pointe sur cet élève.
- **Pseudonymes en double dans une classe** : permis. L'enseignant les distingue par le code enfant et la date de création.
- **Suppression** : l'enseignant peut supprimer un élève de sa classe, avec ses scores et son code enfant. C'est ainsi qu'on répond à une demande de suppression.
- **Connexion enseignant** : Google, par redirection (plus fiable que la fenêtre surgissante sur mobile), ou courriel et mot de passe.
- **Plusieurs profils sur un téléphone** : chacun se rattache à sa propre classe, de façon indépendante.

## 7. Laissé au développeur

- Le détail des écrans, dans le style existant (CSS natif, cibles de 44 px, 320 px de large).
- La durée entre deux essais d'envoi.
- L'organisation exacte des modules, dans `src/sync/` ou `src/utils/` (logique hors des composants, comme l'exige CLAUDE.md).
- Le format exact de la page « données personnelles », à partir du §5.6.

## 8. Risques

- **Quotas gratuits** : environ 40 classes × 30 élèves × 10 parties par jour, soit environ 12 000 écritures par jour : sous la limite de 20 000. Au-delà, il faut passer à l'offre payante (Blaze).
- **Codes devinés** : 31⁸ codes enfant possibles (environ 850 milliards), et `list` est interdit. Le risque est faible, mais pas nul : on ne peut pas limiter le nombre d'essais sans Cloud Functions.
- **Connexion anonyme** : si Chrome est vidé, l'appareil perd son `uid`. Le profil se récupère avec le code enfant (lot 5).
- **Juridique** : les brouillons ne remplacent pas l'avis d'un juriste.

## 9. Bilan des lots 0 et 1 (2026-12-01)

Faits, fusionnés (pull request n° 42) et essayés sur un vrai téléphone. Écarts à cette conception, décidés pendant la réalisation :

- **Connexion Google** : par fenêtre surgissante (`signInWithPopup`), pas par redirection (§5.8). La redirection casse quand le site n'est pas sur le domaine Firebase.
- **Connexion enseignant** : gardée dans `localStorage` (`initializeAuth` avec `browserLocalPersistence`), pas dans IndexedDB. Firebase crée tout de même une petite base IndexedDB `firebase-heartbeat-database` : c'est un compteur technique, accepté.
- **Règles** :
  - seuls de vrais comptes (Google ou courriel, pas les connexions anonymes) créent des classes ;
  - le code de classe doit suivre le format exact ;
  - `className` doit faire partie des 12 classes connues.
- **Réseau muet** (Wi-Fi sans Internet) : lectures et écritures limitées à 15 s (`NETWORK_TIMEOUT_MS`), puis « Connexion Internet nécessaire ». La liste des classes est lue depuis le serveur.
- **Courriel vérifié** : non exigé pour créer une classe, faute d'écran de vérification.

**Points reportés, à traiter dans les lots suivants :**

- Les règles ne fixent ni ne vérifient `createdAt` (`request.time`) : un enseignant peut fausser le tri et l'analyse du pilote.
- Les règles acceptent un nom de classe fait seulement d'espaces (l'application nettoie la saisie).
- Lot 3, export CSV : neutraliser les champs qui commencent par `=`, `+` ou `@` (injection de formule dans les tableurs).
- `createClass` réessaie après tout refus `permission-denied`, pas seulement un code déjà pris.
- Taille : 484 Ko sur 500 Ko compressés ; surveiller à chaque lot (Firebase est chargé à part).
- La page « Données personnelles » annonce la suppression des scores en ligne, qui n'existera qu'au lot 3 : ne pas la montrer aux familles du pilote avant.
- Le parcours en ligne a été vérifié sur l'émulateur par un script hors du dépôt : à intégrer aux tests automatiques quand un environnement d'émulateur sera prévu pour les tests e2e.

## 10. Bilan du lot 2 (2026-12-03)

Fait, fusionné (pull request n° 44), déployé et essayé sur un téléphone et un ordinateur. Écarts à cette conception, décidés pendant la réalisation :

- **File d'envoi** : déduite des scores locaux et de la liste `dibieSyncSent` des identifiants déjà confirmés, au lieu d'une copie `dibieSyncQueue` (§5.5). Chaque score reçoit un `id`, y compris les anciens.
- **Section « Ma classe »** : dans le tableau de bord élève, pas sur l'écran des profils (§5.6).
- **Rattachement par code enfant** : dès le lot 2 (un téléphone partagé continue d'envoyer les scores quand l'enseignant se déconnecte). La règle exige le code enfant dans la requête, et un appareil n'ajoute que son propre identifiant.
- **Appareil** : l'utilisateur déjà connecté est gardé (`ensureDeviceUser`), sinon connexion anonyme, après attente de la lecture de la connexion gardée (`authStateReady`).
- **Scores inenvoyables** (valeur absente ou illisible) : écartés, ils ne bloquent pas la file. Un refus `invalid-argument` écarte ce seul score.
- **Rattachement interrompu** : l'élève de l'essai précédent est repris (`dibieJoinPending`), sans doublon.
- **`createdAt`** de l'élève : exigé égal à `request.time`.

**Points reportés, à traiter dans les lots suivants :**

- Les valeurs de `details` ne sont pas bornées par les règles (seulement le nombre de clés) ; le nombre de scores par élève n'est pas limité.
- Tout refus de création de l'élève compte comme une collision de code enfant, et s'affiche comme une erreur générale.
- `dibieSyncSent` n'est jamais purgée ; `deviceUids` n'a pas de limite.
- Un élève supprimé à la main dans la console bloque ses envois (rattachement `not-found`).
- Taille : fichier principal 282,8 Ko compressés (limite 300 Ko) ; total avec les morceaux Firebase, chargés à la demande, environ 515 Ko selon l'addition des fichiers (la mesure de 484 Ko du §9 n'est pas reproductible) : à clarifier.
- Reste inchangé du §9 : CSV (lot 3), page « Données personnelles » à ne pas montrer aux familles avant le lot 3.

## 11. Bilan du lot 3 (2026-12-04)

Fait, fusionné (pull request n° 46), déployé et essayé par Isaac, y compris la vue admin. Écarts à cette conception, décidés pendant la réalisation :

- **Résumé `stats`** dans le document de l'élève (`points`, `games`, `lastGame`, `lastDate`, `byGame`), écrit par son téléphone après chaque envoi (absent du §5.3). Ouvrir une classe coûte une lecture par élève.
- **Export CSV par classe**, pas global (quota gratuit). Aucun code enfant ni identifiant d'appareil.
- **Suppression** : l'enseignant de la classe seul. La suppression d'un score ne dépend que de la classe, pour pouvoir nettoyer des restes après une coupure.
- **Élève supprimé** : son téléphone se détache, garde ses scores, et tout son historique repart vers la prochaine classe rejointe.
- **Connexion anonyme** d'un téléphone d'élève : n'ouvre ni l'espace Enseignant ni l'espace Admin.
- **Compte admin** : l'application affiche l'identifiant du compte refusé ; le document `admins/{uid}` est créé à la main. Le nom de la collection doit être exactement `admins`.

**Points reportés, à traiter dans les lots suivants :**

- Un score envoyé pendant une suppression peut rester orphelin.
- Relancer une suppression déjà faite peut afficher « Une erreur est survenue ».
- Les règles ne vérifient pas le contenu de `byGame` (seulement le nombre d'entrées).
- Sur un ordinateur partagé, la connexion Google de l'admin peut s'ajouter aux appareils d'un élève rattaché.
- Chaque ouverture d'une classe relit tous ses élèves.
- Écran « Ce compte n'est pas administrateur » : pas de bouton « Réessayer » (il faut recharger la page).
- **Nom de l'école** : absent des données ; question posée par Isaac le 2026-12-04 (statistiques et abonnements), à décider avant le lot 4.

## 12. Bilan du lot 4 (2026-12-05 et 06)

Fait, fusionné (pull requests n° 50 à 52) et déployé. Essai réel du lot 4 concluant sur ordinateur et téléphone. Écarts à cette conception :

- **Session séparée pour le parent** (seconde application Firebase) : un enseignant ou un admin connecté sur le même téléphone ne le gêne pas, et leur compte ne devient jamais parent.
- **Parent** : ajoute et retire seulement son identifiant dans `parentUids`, avec le code enfant dans la requête ; 10 au plus. Il peut retirer un enfant de son téléphone.
- **Reliaison automatique** avec le code gardé quand l'identifiant du téléphone change.
- **Connexion anonyme unique** quand plusieurs chargements partent en même temps.
- **Évolution** : 4 semaines calculées sur les 50 derniers scores. Ni nom de classe ni école pour le parent.
- **Révocation** : aucune par l'enseignant (décision d'Isaac), sauf en supprimant l'élève.
- **Espaces adultes** chargés à part : fichier principal 285 Ko compressés (limite 300 Ko).

**Points à connaître et reportés :**

- Le code enfant permet aussi de rattacher un appareil qui envoie des scores (§5.4, règle du lot 2) : l'application du parent ne fait que lire, mais un détenteur du code à l'aise en informatique pourrait en écrire de faux.
- Les anciens identifiants ne libèrent pas leur place parmi les 10 parents.
- Un élève supprimé à la main dans la console donne au parent un message général.
- Chaque retour en ligne relit l'élève et ses 50 derniers scores (quota).
- Sur un appareil partagé, quiconque ouvre l'espace Parent voit les enfants ajoutés.
- Page « Données personnelles » et consentement : à faire relire par un juriste avant les familles.
- Affichage non essayé sur un ancien téléphone réel.

