# 📊 DIBIÈ - Statut du Projet

**Date** : 2026-12-07
**Version** : Pilote enseignants en préparation
**Status** : application en ligne (https://dibie.vercel.app), jeux hors ligne, sauvegarde en ligne des scores (Firebase) avec comptes enseignants, classes, parents et vue admin

> Les jeux marchent sans réseau et les profils d'élèves restent à pseudonyme. En ligne, seuls partent le pseudonyme, le niveau, la classe et les scores (jamais de vrai nom). Avant d'ouvrir le pilote aux familles : relecture par un juriste de la page « Données personnelles » et du consentement des parents (`docs/consentement-parents.md`), qui sont encore des brouillons. Guides et message du pilote : `docs/pilote/`.

---

## ✅ LIVRABLE FOURNI

### Fonctionnalités du prototype
- [x] Profils locaux à pseudonyme (sans courriel ni mot de passe), session conservée
- [x] Élève direct ; espace adulte (Prof, Parent, Admin) derrière une question, sans sécurité réelle
- [x] Jeu Mots Croisés Bilingues, avec accès par matière (classement validé par Isaac le 2026-11-02, à valider par un enseignant ; traductions des sujets à valider)
- [x] Jeu Mots Mêlés (français ou anglais, selon la langue de l'interface ; liste de mots interdits encore vide, démonstration seulement)
- [x] Jeu Anagrammes (phase 2, 2026-11-02 ; français ou anglais selon la langue de l'interface ; réglages par niveau provisoires, à valider par un enseignant ; liste de mots interdits encore vide, démonstration seulement)
- [x] Anagrammes mystères, lot 1 (2026-11-03, fusionné) : accueil des deux familles, jeu 1 « Mot mystère » et jeu 4 « Mystère des thèmes », moteur, règles de validation, reprise, étoiles ; liste des thèmes validée par Isaac, à valider par un enseignant
- [x] Anagrammes mystères, lot 2 (2026-11-04, fusionné, pull request n° 18) : jeu 5 « Message codé » (décisions C1 à C5 d'Isaac)
- [x] Anagrammes mystères, lot 3 partie 1 (2026-11-05, branche `feature/anagrammes-mysteres-lot3`, non commitée) : jeu 2 « Casse-tête des syllabes » et jeu 3 « Phrase secrète » en 44 parcours préconçus (validés par Isaac le 2026-11-05, décisions I1 à I14 ; à valider par un enseignant)
- [x] Anagrammes mystères, lot 3 partie 2 (2026-11-06, branche `feature/anagrammes-mysteres-lot3-jeu6`, non commitée) : jeu 6 « Grande énigme » en 18 parcours préconçus (validés par Isaac le 2026-11-05, décisions E1 à E10 ; à valider par un enseignant)
- [x] Jeu Pyramides additives et multiplicatives et pavé numérique réutilisable (phase 3, 2026-11-03 ; réglés par classe et sous-système du profil ; bornes reprises des programmes, provisoires, à valider par un enseignant de chaque sous-système)
- [x] Jeux de paires, lot A (2026-11-06, fusionné, pull request n° 21) : moteur C « Paires » et jeu L3 « Associations FR ↔ EN » (décisions P1 à P12 d'Isaac ; 3 / 5 / 6 paires ; à valider par un enseignant ; vrai téléphone non essayé ; voir `docs/paires.md`)
- [x] Jeux de paires, lot B (2026-11-06, branche `feature/paires-lot-b`, non commitée) : L6 « Mémoire FR ↔ EN » et M7 « Mémoire des tables » (opération ↔ résultat, réglée par la classe du profil ; Class 1-2 : pas encore de table), cartes face cachée, 4 / 6 / 6 paires, `gameType` `pairsMemory` et `pairsMultiplication` ; choix provisoires à valider par Isaac ; à valider par un enseignant ; vrai téléphone non essayé ; voir `docs/paires.md`
- [x] Jeux de paires, lot C (2026-11-06, branche `feature/paires-lot-c`, non commitée) : 14 définitions du lot 0 appliquées à `vocabulaire.json` (validées par Isaac le 2026-11-06 ; à valider par un enseignant) et jeu L4 « Mot ↔ définition » (pas de SIL-CP, 4 / 5 paires, mots et définitions dans la langue de l'interface, indice = traduction du mot, `gameType` `pairsDefinition`, règles L0-T et §6.2 automatiques) ; sujets jouables : CE1-CE2 31/33, CM1-CM2 32/51 (en français comme en anglais) ; choix provisoires à valider par Isaac ; vrai téléphone non essayé ; parties de référence des anagrammes (CM1-CM2 en anglais) et des anagrammes mystères recalculées après le changement de définitions ; voir `docs/paires.md` §13 à §18
- [x] Quiz « définition → mot » (phase 7, lot A, 2026-11-17, branche `feature/quiz-moteur-d`) : moteur D « Choix » (`src/utils/choiceGames.js`, générique, réutilisable par l'intrus) et jeu L8 alimenté par le vocabulaire ; pas de SIL-CP ; 6 questions / 3 propositions en CE1-CE2, 8 / 4 en CM1-CM2 ; deux essais (10 puis 5 points), questions ratées reproposées une fois sans points ; jamais deux fois le même mot réponse dans une série ; mauvaises réponses du même sujet et du même niveau, règles de L4 contre une deuxième bonne réponse ; `gameType` `quizDefinition` ; sujets jouables : CE1-CE2 31/33 (FR et EN), CM1-CM2 29/51 (FR) et 28/51 (EN) ; choix C1 à C8 validés par Isaac le 2026-11-17 ; à valider par un enseignant ; essai sur un vrai téléphone concluant (Isaac, 2026-11-17, Wi-Fi local, hors ligne non essayé) ; voir `docs/quiz.md`
- [x] L'intrus (phase 7, lot C, 2026-11-17, fusionné le 2026-11-28, pull request n° 35) : jeu L9 sur le moteur D (`src/utils/intrusGame.js`, moteur inchangé) ; 60 items rédigés (30 CE1-CE2, 30 CM1-CM2, FR et EN) dans `src/data/intrus.json`, avec un premier jet des raisons fausses du CM ; seuls les items « VALIDÉE PAR ISAAC » ou plus sont montrés (P6) ; les 60 items gardés par une enseignante (20/11/2026) et validés par Isaac le 2026-11-28 : statut VALIDÉ ; CE1-CE2 : consigne et raison affichée ; CM1-CM2 : intrus puis « pourquoi ? » parmi 3 raisons ; règles d'essais et de points du quiz ; `gameType` `intrus` ; choix I1 à I10 à valider par Isaac puis par un enseignant ; voir `docs/intrus.md`
- [x] Retours des enseignants (2026-11-27, branche `feature/retours-enseignants`) : fiche de relecture, livrets FR et anglais des anagrammes mystères, quiz et intrus dépouillés ; parcours des jeux 2, 3 et 6 et thèmes du jeu 4 passés à `validated` ; A14 retiré, Maman / Papa / Mum donnés d'office, variantes anglaises à virgules retirées, « treated mosquito net », verbe des indices entre guillemets, TRICOT redéfini, NDOLÉ inactif (doublon de NDOLÈ), « 4,500 » en anglais au calcul mental, quiz ouvert en SIL-CP (3 questions, avec un parent) ; numéros de partie en CE1-CE2 changés ; voir `docs/retours-enseignants-2026-11.md`
- [x] Sauvegarde en ligne, lots 0 et 1 (2026-12-01, fusionné, pull request n° 42) : page « Données personnelles » et brouillon de consentement (`docs/consentement-parents.md`, à relire par un juriste) ; service worker limité au site ; Firebase (projet `dibie-a9d14`, Firestore europe-west1) chargé à la demande, cache en mémoire, connexion en localStorage ; règles Firestore déployées et testées (16 tests sur l'émulateur) ; espace Enseignant « Ma classe en ligne » (Google ou courriel, classes, code de classe à 6 signes) ; essai réel sur téléphone concluant (Isaac, 2026-12-01 : connexion Google, création d'une classe, mode avion) ; lots 2 à 5 à faire (élèves, envoi des scores, tableau de bord, Parent, changement de téléphone) ; voir `docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md`
- [x] Sauvegarde en ligne, lot 2 (2026-12-03, fusionné, pull request n° 44) : un profil élève rejoint sa classe avec le code de classe (section « Ma classe » du tableau de bord) ; connexion anonyme invisible pour l'enfant ; scores anciens et nouveaux envoyés en arrière-plan, une fois chacun (démarrage, retour du réseau, retour au premier plan, après une partie ; nouvel essai de 30 s à 10 min) ; seuls pseudonyme, niveau, classe, sous-système et scores partent ; règles Firestore des élèves et des scores déployées (29 tests) ; relecture indépendante, 3 points importants corrigés ; essai réel concluant sur téléphone et ordinateur (Isaac, 2026-12-03) ; mineurs reportés dans la spec §10 ; lots 3 à 5 à faire
- [x] Sauvegarde en ligne, lot 3 (2026-12-04, fusionné, pull request n° 46) : tableau de bord de la classe dans l'espace Enseignant (élèves, points, parties, dernier jeu, fiche avec code enfant et détail par jeu) ; suppression d'un élève avec ses scores et son code enfant (le téléphone de l'élève s'en aperçoit, garde ses scores et revient à « Rejoindre ma classe ») ; résumé `stats` envoyé par le téléphone (une lecture par élève) ; vue admin en lecture seule avec export CSV des scores d'une classe (formules neutralisées, aucun code enfant) ; règles Firestore déployées (33 tests) ; compte admin d'Isaac créé dans la console ; essai réel concluant (Isaac, 2026-12-04) ; mineurs reportés dans la spec §11 ; lots 4 et 5 à faire
- [x] L'école de chaque classe (2026-12-04, fusionné, pull request n° 48) : nom, ville, région, département, arrondissement (ou « Absent de la liste ») et type (francophone, anglophone, bilingue) demandés à la création d'une classe, préremplis pour la suivante ; « Compléter l'école » une seule fois pour les classes anciennes ; école dans la vue admin et l'export CSV ; les élèves ne saisissent rien ; 10 régions, 58 départements, 360 arrondissements (`src/data/cameroun.js`) ; page « Données personnelles » et consentement mis à jour ; règles déployées (38 tests) ; essai réel concluant (Isaac, 2026-12-04) ; voir `docs/superpowers/specs/2026-12-04-ecole-des-classes-design.md`
- [x] Sauvegarde en ligne, lot 4 (2026-12-05 et 06, fusionné, pull requests n° 50 à 52) : espace Parent « Mes enfants » (code enfant, sans compte ; points, parties, dernière activité, détail par jeu, 4 semaines, 10 dernières parties ; actualiser, retirer), avec sa propre session Firebase ; règles Firestore du parent déployées (44 tests, 10 parents au plus) ; espaces adultes chargés à part ; affichage sur téléphone corrigé (liste des élèves, boutons touchés) et règles CSS gardées pour les anciens navigateurs ; essai réel du lot 4 concluant sur ordinateur et téléphone (Isaac, 2026-12-05) ; mineurs reportés dans la spec §12 ; lot 5 à faire (changement de téléphone)
- [x] Calcul mental M6 (phase 7, lot B, 2026-11-18, fusionné, pull request n° 36) : réglé sur la classe du profil (SIL à CM2, Class 1 à Class 6) ; familles et bornes du lot 0 recopiées dans `src/data/calcul-mental.js` (PROVISOIRES, sans source, jeu marqué « démonstration ») ; `src/utils/mentalMath.js` énumère les calculs et tire des séries de 10 (par famille ou mélange de la classe) ; saisie au pavé ; 10 points par calcul trouvé même après des erreurs, indice après 2 erreurs, « Voir la réponse » après 3 (0 point), réponses vues reprises une fois sans points ; pas de chronomètre ; `gameType` `mentalMath` ; choix M1 à M10 validés par Isaac le 2026-11-30 ; relu par un enseignant francophone (25/11/2026, « 4,500 » en anglais) ; reste un enseignant anglophone ; voir `docs/calcul-mental.md`
- [x] Dashboard Élève (scores, badges, streaks)
- [x] Dashboard Enseignant (score total et nombre de parties par profil sur l'appareil ; en ligne : classes, élèves, fiche, suppression, lot 3)
- [x] Dashboard Parent (espace « Mes enfants » par code enfant, lecture seule, lot 4)
- [x] Dashboard Admin (gestion vocab ; en ligne : toutes les classes avec leur école, export CSV, lot 3 ; statistiques par région, type et école avec élèves actifs sur 7 jours ; abonnements par école en suivi seulement, mis en ligne le 2026-12-07)
- [x] Hors ligne après une visite en ligne (localStorage + Service Worker) ; essai sur un vrai téléphone concluant (Isaac, 2026-11-27 : version de production servie depuis le PC sur le Wi-Fi local, Chrome Android avec le réglage « Insecure origins treated as secure », puis mode avion) ; refait en HTTPS réel le 2026-11-30 sur https://dibie.vercel.app, sans réglage Chrome : concluant
- [x] Bilingue Français/Anglais
- [x] Responsive (mobile/tablette/desktop)
- [x] Nouvelle identité visuelle (2026-12-07, PR #60 fusionnée, en ligne depuis le 2026-12-08) : logo officiel en ovale rouge (déclinaisons, icônes PWA, favicon), Dibiè Design System (jetons `src/styles/tokens.css`, polices Nunito et Inter embarquées, 13 composants `Dibie*`), écran de référence `/design-system`, tous les écrans passés du violet au rouge de marque, repères des trois niveaux, contrastes AA corrigés ; essai réel concluant sur téléphone, PWA installée puis mode avion (Isaac, 2026-12-08) ; logo vectoriel à demander au graphiste ; voir `docs/DIBIE_DESIGN_SYSTEM.md` et `docs/VALIDATION_REFONTE_DIBIE.md`

### Données
- [x] 1 533 entrées structurées
- [x] Niveaux : SIL-CP, CE1-CE2, CM1-CM2 (mappés Class 1-6)
- [x] Sujets : 94 (Maison, Transport, Alimentation, etc.)
- [x] Doublons : NDOLÉ désactivé, NDOLÈ gardé (relecture enseignant, 2026-11-27) ; les deux SOL de CE1-CE2 sont gardés, ce sont deux sens dans deux sujets (sol / Soil en Environnement, note sol / G en Musique ; décision d'Isaac du 2026-11-30)
- [x] Définitions bilingues

### Infrastructure
- [x] Project structure React complète
- [x] Vite build tool configuré
- [x] Zustand pour state management
- [x] localStorage pour les données (Dexie et IndexedDB non utilisés)
- [x] Service Worker PWA
- [x] CSS responsive par page
- [x] Environment config

### Documentation
- [x] README.md (complet)
- [x] QUICKSTART.md (5 min setup)
- [x] .gitignore & config files
- [x] Code comments

---

## 📦 FICHIERS CRÉÉS

### Structure Répertoires
```
dibie-app/
├── src/
│   ├── components/           [Composants réutilisables]
│   │   ├── EclipseGrid.jsx   [Grille mots croisés]
│   │   ├── NumberPad.jsx     [Pavé numérique des jeux de calcul]
│   │   └── AnagramBoard.jsx  [Plateau d'une anagramme, partagé par les deux familles]
│   ├── pages/                [Pages principales]
│   │   ├── Profiles.jsx
│   │   ├── Login.jsx         [conservé, n'est plus affiché]
│   │   ├── RoleSelect.jsx
│   │   ├── StudentDashboard.jsx
│   │   ├── TeacherDashboard.jsx
│   │   ├── ParentDashboard.jsx
│   │   ├── AdminDashboard.jsx
│   │   ├── CrosswordGame.jsx
│   │   ├── WordSearchGame.jsx
│   │   ├── AnagramGame.jsx   [Accueil du module et anagrammes classiques]
│   │   ├── MysteryGame.jsx   [Anagrammes mystères]
│   │   └── PyramidGame.jsx
│   ├── stores/               [Zustand state]
│   │   └── appStore.js
│   ├── db/                   [localStorage]
│   │   └── index.js
│   ├── data/                 [Vocabulaire JSON, table sujet → matière, réglages de calcul]
│   │   ├── vocabulaire.json
│   │   ├── sujets-matieres.js
│   │   ├── themes-mysteres.js [liste fixe des thèmes du jeu 4]
│   │   ├── parcours-mysteres.js [parcours préconçus des jeux 2 et 3]
│   │   └── reglages-maths.js [bornes et tables par classe et sous-système]
│   ├── styles/               [CSS pages]
│   │   ├── Login.css
│   │   ├── StudentDashboard.css
│   │   ├── CrosswordGame.css
│   │   ├── EclipseGrid.css
│   │   ├── Profiles.css
│   │   ├── WordSearchGame.css
│   │   ├── AnagramGame.css
│   │   ├── MysteryGame.css
│   │   ├── PyramidGame.css
│   │   ├── NumberPad.css
│   │   └── TeacherDashboard.css
│   ├── App.jsx
│   ├── App.css
│   ├── main.jsx
│   └── index.css
├── public/
│   ├── service-worker.js     [réécrit au build]
│   ├── manifest.webmanifest
│   ├── favicon.svg
│   └── icons/
├── e2e/                      [tests Playwright]
├── index.html
├── vite.config.js
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── QUICKSTART.md
└── PROJECT_STATUS.md
```

---

## 🎮 COMMENT UTILISER LE PROTOTYPE

### 1. Télécharger & Setup (5 min)
```bash
npm install
npm run dev
# → http://localhost:3000
```

### 2. Tester localement
- Créer un profil à pseudonyme (pas de vrai nom)
- Jouer Mots Croisés
- Vérifier offline (F12 → Application → Offline)

Utilisez uniquement des données fictives : les profils et les rôles ne sont pas sécurisés.

### 3. Tests Enseignants (Fin Septembre)
- [x] Déployer sur Vercel (gratuit) : fait le 2026-11-30, https://dibie.vercel.app (projet « dibie », équipe Vercel DIBIE) ; redéployé le 2026-12-06 avec `main` au commit 3a6e1bb (sauvegarde en ligne, lots 0 à 4, et école des classes) ; redéployé le 2026-12-08 avec `main` au commit a4d2f9f (nouvelle identité visuelle, `/design-system` servi par `vercel.json`) (à la main, `vercel deploy --prod`) ; dépôt GitHub relié au projet Vercel le 2026-12-08 : chaque fusion dans `main` déploie la production, chaque branche poussée a son aperçu
- Partager lien avec 40 enseignants
- Recueillir feedback Google Form

---

## 🔜 À FAIRE APRÈS MVP

### Phase 2 (Septembre)
- [ ] Intégrer Anthropic API pour indices IA
- [x] Ajouter jeu Anagrammes (2026-11-02)
- [x] Anagrammes mystères, lot 1 (2026-11-03), lot 2, jeu 5 (2026-11-04), lot 3 partie 1, jeux 2 et 3 (2026-11-05) ; lot 3 partie 2, jeu 6 (2026-11-06) ; lot 4 : validation enseignant faite (novembre 2026, `docs/retours-enseignants-2026-11.md`), trophées encore à faire
- [x] Ajouter jeu Pyramides et pavé numérique (2026-11-03)
- [ ] Ajouter jeu Dominos
- [ ] Améliorer UI animations

### Phase 3 (Octobre)
- [ ] Backend Node.js + PostgreSQL (pour le pilote, remplacé par Firebase ; PostgreSQL et Hetzner restent la cible à long terme)
- [x] Sync données online/offline (file d'envoi des scores en arrière-plan, lots 2 et 5)
- [ ] Analytics dashboard (vue admin des classes, export CSV, statistiques par région, école et élèves actifs, abonnements des écoles : faits ; paiement en ligne et blocage des écoles expirées : non prévus)
- [x] Import CSV vocabulaire UI (ajouts locaux à l'appareil, déjà présent)

### Phase 4 (Novembre)
- [ ] App packaging Capacitor (APK/IPA)
- [ ] Déploiement production Hetzner
- [ ] Onboarding écoles (guides enseignant et parent en français et en anglais prêts dans `docs/pilote/`)
- [ ] Support multi-langues (FR/EN/Pidgin?)

---

## 🎯 OBJECTIFS TESTS (FIN SEPTEMBRE)

**Participants** : 40 enseignants, 400 élèves
**Niveaux** : SIL-CP, CE1-CE2, CM1-CM2 (groupes séparés)
**Sujets** : Maison + Transport (adapté par niveau)
**Feedback** : Google Form (hebdo)
**Durée** : 2-4 semaines de tests

**Critères Succès**
- [ ] 90%+ connexion successful
- [ ] 80%+ trouvent comment jouer
- [ ] 70%+ aiment expérience
- [ ] 0 bugs critiques
- [ ] Offline-first 100% fonctionnel

---

## 💰 BUDGET POST-LANCEMENT

### Année 1
| Item | Coût |
|------|------|
| Infrastructure (Hetzner) | $100/mois = $1,200 |
| Anthropic API | ~$150/an |
| Support Cameroun (1 personne) | $200/mois × 3 = $600 |
| **Total** | **~$2,000** |

### Revenue (Potentiel)
- Hypothèse de revenu brut, non vérifiée : 300 écoles × $300/licence = $90,000, sans déduction des coûts

---

## 📞 SUPPORT

Aucun canal de support (courriel, téléphone, adresse GitHub publique) n'est vérifié à ce jour.

---

## 🙏 Notes

Ce projet est un **prototype de démonstration uniquement**, non prêt pour la production.
Les profils et les rôles sont simulés localement. N’utilisez aucune donnée sensible ou réelle.
Le code est modulaire, facile à étendre et maintenir.
Vocabulaire peut être mis à jour facilement via admin panel.

**Bon courage pour les tests!** 🚀
