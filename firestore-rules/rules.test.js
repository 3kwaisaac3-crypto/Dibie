// Règles Firestore, lot 1 de la sauvegarde en ligne (spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.4) :
// classes, codes de classe, admins. Lancer avec : npm run test:rules
// (démarre l'émulateur Firestore ; Java 21 requis).
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, arrayUnion, writeBatch, serverTimestamp } from 'firebase/firestore'

let env

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibie',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') }
  })
})

after(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const ECOLE = { name: 'EP Bastos', town: 'Yaoundé', region: 'Centre', department: 'Mfoundi', district: 'Yaoundé 1er', type: 'bilingue' }

const classe = (teacherUid, code) => ({
  name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr', className: 'CE1', school: ECOLE,
  teacherUid, code, createdAt: serverTimestamp()
})

// Crée la classe et son code en une écriture groupée, comme createClass
function creerClasse(db, { classId = 'c1', teacherUid = 'prof1', code = 'K7M2PX', pointeVers = classId } = {}) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'classes', classId), classe(teacherUid, code))
  batch.set(doc(db, 'classCodes', code), { classId: pointeVers })
  return batch.commit()
}

// Données posées sans les règles
async function avecDonnees(fn) {
  await env.withSecurityRulesDisabled(async ctx => fn(ctx.firestore()))
}

test('enseignant : crée sa classe et son code en une écriture groupée', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(creerClasse(db))
})

test('enseignant : ne peut pas créer une classe au nom d\'un autre', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  await assertFails(creerClasse(db, { teacherUid: 'prof2' }))
})

test('code déjà pris : création refusée', async () => {
  await avecDonnees(db => setDoc(doc(db, 'classCodes', 'K7M2PX'), { classId: 'autre' }))
  const db = env.authenticatedContext('prof1').firestore()
  await assertFails(creerClasse(db))
})

test('code qui ne pointe pas sur la classe créée : refusé', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  await assertFails(creerClasse(db, { pointeVers: 'autre' }))
})

test('classe sans son code dans la même écriture : refusée', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  await assertFails(setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX')))
})

test('autre enseignant : ne lit ni ne modifie la classe', async () => {
  await avecDonnees(db => setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX')))
  const db = env.authenticatedContext('prof2').firestore()
  await assertFails(getDoc(doc(db, 'classes', 'c1')))
  await assertFails(updateDoc(doc(db, 'classes', 'c1'), { name: 'piratée' }))
})

test('enseignant : lit et renomme sa classe, sans changer de propriétaire ni de code', async () => {
  await avecDonnees(db => setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX')))
  const db = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(getDoc(doc(db, 'classes', 'c1')))
  await assertSucceeds(updateDoc(doc(db, 'classes', 'c1'), { name: 'CE1 B' }))
  await assertFails(updateDoc(doc(db, 'classes', 'c1'), { teacherUid: 'prof2' }))
  await assertFails(updateDoc(doc(db, 'classes', 'c1'), { code: 'AAAAAA' }))
})

test('utilisateur connecté : lit un code (get), mais ne liste pas les codes', async () => {
  await avecDonnees(db => setDoc(doc(db, 'classCodes', 'K7M2PX'), { classId: 'c1' }))
  const db = env.authenticatedContext('eleve-anonyme').firestore()
  await assertSucceeds(getDoc(doc(db, 'classCodes', 'K7M2PX')))
  await assertFails(getDocs(collection(db, 'classCodes')))
})

test('non connecté : rien', async () => {
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX'))
    await setDoc(doc(db, 'classCodes', 'K7M2PX'), { classId: 'c1' })
  })
  const db = env.unauthenticatedContext().firestore()
  await assertFails(getDoc(doc(db, 'classes', 'c1')))
  await assertFails(getDoc(doc(db, 'classCodes', 'K7M2PX')))
})

test('admin : lit toutes les classes', async () => {
  await avecDonnees(async db => {
    await setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' })
    await setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX'))
  })
  const db = env.authenticatedContext('isaac').firestore()
  await assertSucceeds(getDoc(doc(db, 'classes', 'c1')))
  await assertSucceeds(getDocs(collection(db, 'classes')))
})

test('admin : n\'écrit pas', async () => {
  await avecDonnees(async db => {
    await setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' })
    await setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX'))
  })
  const db = env.authenticatedContext('isaac').firestore()
  await assertFails(updateDoc(doc(db, 'classes', 'c1'), { name: 'modifiée' }))
})

test('enseignant : liste ses propres classes, pas celles des autres', async () => {
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1'), classe('prof1', 'K7M2PX'))
    await setDoc(doc(db, 'classes', 'c2'), classe('prof2', 'Q3W4ER'))
  })
  const { query, where } = await import('firebase/firestore')
  const db = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(getDocs(query(collection(db, 'classes'), where('teacherUid', '==', 'prof1'))))
  await assertFails(getDocs(collection(db, 'classes')))
})

test('connexion anonyme (téléphone d\'élève) : ne crée pas de classe', async () => {
  const db = env.authenticatedContext('anonyme1', { firebase: { sign_in_provider: 'anonymous' } }).firestore()
  await assertFails(creerClasse(db, { teacherUid: 'anonyme1' }))
})

test('code hors format (minuscules, longueur, signes interdits) : refusé', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  for (const code of ['k7m2px', 'K7M2PXX', 'K7M2P0', 'MERDE']) {
    await assertFails(creerClasse(db, { classId: `c-${code}`, code }))
  }
})

test('className : seulement une classe connue ou null, à la création comme au renommage', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  const batch = writeBatch(db)
  batch.set(doc(db, 'classes', 'c9'), { ...classe('prof1', 'Q3W4ER'), className: { piege: true } })
  batch.set(doc(db, 'classCodes', 'Q3W4ER'), { classId: 'c9' })
  await assertFails(batch.commit())
  const batch2 = writeBatch(db)
  batch2.set(doc(db, 'classes', 'c8'), { ...classe('prof1', 'R5T6YU'), className: null })
  batch2.set(doc(db, 'classCodes', 'R5T6YU'), { classId: 'c8' })
  await assertSucceeds(batch2.commit())
  await assertSucceeds(updateDoc(doc(db, 'classes', 'c8'), { className: 'Class 3' }))
  await assertFails(updateDoc(doc(db, 'classes', 'c8'), { className: 'x'.repeat(500) }))
})

test('personne ne crée ni ne lit un document admins', async () => {
  const db = env.authenticatedContext('prof1').firestore()
  await assertFails(setDoc(doc(db, 'admins', 'prof1'), { role: 'admin' }))
  await assertFails(getDoc(doc(db, 'admins', 'isaac')))
})

// --- Lot 2 : élèves, codes enfant, scores ----------------------------------

const ANONYME = { firebase: { sign_in_provider: 'anonymous' } }
const appareil = (uid = 'app1') => env.authenticatedContext(uid, ANONYME).firestore()

const eleve = (uid, overrides = {}) => ({
  pseudonym: 'Awa', level: 'CE1-CE2', class: 'CE1', subsystem: 'fr',
  classCode: 'K7M2PX', childCode: 'ABCD2345',
  deviceUids: [uid], parentUids: [], createdAt: serverTimestamp(),
  ...overrides
})

// Classe c1 (code K7M2PX) de prof1, posée sans les règles
async function avecClasse() {
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1'), { ...classe('prof1', 'K7M2PX'), createdAt: new Date() })
    await setDoc(doc(db, 'classCodes', 'K7M2PX'), { classId: 'c1' })
  })
}

// Crée l'élève s1 et son code enfant en une écriture groupée, comme joinClass
function creerEleve(db, uid, { donnees = {}, code = donnees.childCode ?? 'ABCD2345', pointe = { classId: 'c1', studentId: 's1' } } = {}) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'classes', 'c1', 'students', 's1'), eleve(uid, { childCode: code, ...donnees }))
  batch.set(doc(db, 'childCodes', code), pointe)
  return batch.commit()
}

// Élève s1 (appareil app1, code ABCD2345) posé sans les règles
async function avecEleve() {
  await avecClasse()
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1', 'students', 's1'), { ...eleve('app1'), createdAt: new Date() })
    await setDoc(doc(db, 'childCodes', 'ABCD2345'), { classId: 'c1', studentId: 's1' })
  })
}

const SCORE = { gameType: 'quiz', score: 30, niveau: 'CE1-CE2', date: '2026-12-01T10:00:00.000Z', details: { seed: 12, language: 'fr' } }
const refScore = (db, id = 'sc_1') => doc(db, 'classes', 'c1', 'students', 's1', 'scores', id)

test('appareil (anonyme) : crée un élève avec le bon code de classe', async () => {
  await avecClasse()
  await assertSucceeds(creerEleve(appareil(), 'app1'))
})

test('élève : refusé si code de classe faux, deviceUids d\'un autre, parentUids non vide', async () => {
  await avecClasse()
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { classCode: 'Q3W4ER' } }))
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { deviceUids: ['autre'] } }))
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { parentUids: ['parent1'] } }))
})

test('élève : refusé si pseudonyme vide ou trop long, champ inconnu, niveau inconnu', async () => {
  await avecClasse()
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { pseudonym: '' } }))
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { pseudonym: 'x'.repeat(21) } }))
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { vraiNom: 'Jean' } }))
  await assertFails(creerEleve(appareil(), 'app1', { donnees: { level: 'CM3' } }))
})

test('élève : code enfant hors format, déjà pris, ou absent de l\'écriture : refusé', async () => {
  await avecClasse()
  await assertFails(creerEleve(appareil(), 'app1', { code: 'abcd2345' }))
  await assertFails(creerEleve(appareil(), 'app1', { code: 'ABCD234' }))
  await assertFails(setDoc(doc(appareil(), 'classes', 'c1', 'students', 's2'), eleve('app1', { childCode: 'QQQQ2345' })))
  await avecDonnees(db => setDoc(doc(db, 'childCodes', 'ABCD2345'), { classId: 'autre', studentId: 'x' }))
  await assertFails(creerEleve(appareil(), 'app1'))
})

test('code enfant qui ne pointe pas sur l\'élève créé : refusé', async () => {
  await avecClasse()
  await assertFails(creerEleve(appareil(), 'app1', { pointe: { classId: 'c1', studentId: 'autre' } }))
})

test('appareil de l\'élève : écrit un score valide ; renvoi identique accepté ; modification et suppression refusées', async () => {
  await avecEleve()
  const db = appareil('app1')
  await assertSucceeds(setDoc(refScore(db), SCORE))
  await assertSucceeds(setDoc(refScore(db), SCORE))
  await assertFails(setDoc(refScore(db), { ...SCORE, score: 999 }))
  await assertFails(deleteDoc(refScore(db)))
})

test('autre appareil : n\'écrit pas de score pour cet élève', async () => {
  await avecEleve()
  await assertFails(setDoc(refScore(appareil('intrus')), SCORE))
})

test('score invalide : négatif, trop grand, sans gameType, champ inconnu, details non objet', async () => {
  await avecEleve()
  const db = appareil('app1')
  await assertFails(setDoc(refScore(db, 'a'), { ...SCORE, score: -1 }))
  await assertFails(setDoc(refScore(db, 'b'), { ...SCORE, score: 100001 }))
  const sansType = { ...SCORE }
  delete sansType.gameType
  await assertFails(setDoc(refScore(db, 'c'), sansType))
  await assertFails(setDoc(refScore(db, 'd'), { ...SCORE, vraiNom: 'Jean' }))
  await assertFails(setDoc(refScore(db, 'e'), { ...SCORE, details: 'texte' }))
})

test('nouvel appareil : se rattache avec le bon code enfant, puis écrit un score', async () => {
  await avecEleve()
  const db = appareil('app2')
  await assertSucceeds(updateDoc(doc(db, 'classes', 'c1', 'students', 's1'), { deviceUids: arrayUnion('app2'), joinCode: 'ABCD2345' }))
  await assertSucceeds(setDoc(refScore(db, 'sc_2'), SCORE))
})

test('rattachement refusé : mauvais code enfant, retrait d\'un autre appareil, autre champ modifié', async () => {
  await avecEleve()
  const ref = doc(appareil('app2'), 'classes', 'c1', 'students', 's1')
  await assertFails(updateDoc(ref, { deviceUids: arrayUnion('app2'), joinCode: 'QQQQ2345' }))
  await assertFails(updateDoc(ref, { deviceUids: ['app2'], joinCode: 'ABCD2345' }))
  await assertFails(updateDoc(ref, { deviceUids: arrayUnion('app2'), joinCode: 'ABCD2345', pseudonym: 'Autre' }))
})

test('rattachement : sans le code enfant dans la requête, refusé même si le code est déjà stocké ; seul son propre uid s\'ajoute', async () => {
  await avecEleve()
  const ref = (uid) => doc(appareil(uid), 'classes', 'c1', 'students', 's1')
  await assertSucceeds(updateDoc(ref('app2'), { deviceUids: arrayUnion('app2'), joinCode: 'ABCD2345' }))
  // le code est resté dans le document : un intrus qui connaît les identifiants ne doit pas passer
  await assertFails(updateDoc(ref('intrus'), { deviceUids: arrayUnion('intrus') }))
  // un appareil déjà rattaché ne peut pas ajouter l'uid d'un autre
  await assertFails(updateDoc(ref('app2'), { deviceUids: arrayUnion('complice'), joinCode: 'ABCD2345' }))
  // un troisième appareil avec le bon code passe toujours
  await assertSucceeds(updateDoc(ref('app3'), { deviceUids: arrayUnion('app3'), joinCode: 'ABCD2345' }))
})

test('lectures : enseignant de la classe, admin et appareil de l\'élève lisent ; autre enseignant et intrus non', async () => {
  await avecEleve()
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1'), SCORE)
    await setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' })
  })
  const prof = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(getDoc(doc(prof, 'classes', 'c1', 'students', 's1')))
  await assertSucceeds(getDocs(collection(prof, 'classes', 'c1', 'students')))
  await assertSucceeds(getDocs(collection(prof, 'classes', 'c1', 'students', 's1', 'scores')))
  const admin = env.authenticatedContext('isaac').firestore()
  await assertSucceeds(getDocs(collection(admin, 'classes', 'c1', 'students', 's1', 'scores')))
  await assertSucceeds(getDoc(doc(appareil('app1'), 'classes', 'c1', 'students', 's1')))
  const autre = env.authenticatedContext('prof2').firestore()
  await assertFails(getDoc(doc(autre, 'classes', 'c1', 'students', 's1')))
  await assertFails(getDocs(collection(autre, 'classes', 'c1', 'students', 's1', 'scores')))
  await assertFails(getDoc(doc(appareil('intrus'), 'classes', 'c1', 'students', 's1')))
})

test('childCodes : get si connecté, jamais list', async () => {
  await avecEleve()
  await assertSucceeds(getDoc(doc(appareil('x'), 'childCodes', 'ABCD2345')))
  await assertFails(getDocs(collection(appareil('x'), 'childCodes')))
})

// --- Lot 3 : résumé de l'élève (stats) et suppression par l'enseignant -----

const STATS = { points: 50, games: 2, lastGame: 'quiz', lastDate: '2026-12-01T10:00:00.000Z', byGame: { quiz: { games: 2, points: 50, best: 30 } } }
const refEleve = (db) => doc(db, 'classes', 'c1', 'students', 's1')

test('stats : l\'appareil de l\'élève écrit un résumé valide ; refusé pour un autre appareil, un champ en plus, des points négatifs, byGame de 31 entrées, un autre champ modifié', async () => {
  await avecEleve()
  await assertSucceeds(updateDoc(refEleve(appareil('app1')), { stats: STATS }))
  await assertFails(updateDoc(refEleve(appareil('intrus')), { stats: STATS }))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: { ...STATS, vraiNom: 'Jean' } }))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: { ...STATS, points: -1 } }))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: { ...STATS, games: 1.5 } }))
  const trop = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`jeu${i}`, { games: 1 }]))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: { ...STATS, byGame: trop } }))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: STATS, pseudonym: 'Autre' }))
  await assertFails(updateDoc(refEleve(appareil('app1')), { stats: { ...STATS, lastGame: 'x'.repeat(41) } }))
})

// Élève s1 avec un score, un parent lié (parent1), un admin (isaac)
async function avecEleveEtScore() {
  await avecEleve()
  await avecDonnees(async db => {
    await setDoc(doc(db, 'classes', 'c1', 'students', 's1'), { ...eleve('app1'), parentUids: ['parent1'], createdAt: new Date() })
    await setDoc(doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1'), SCORE)
    await setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' })
  })
}

test('suppression : l\'enseignant de la classe supprime un score, le code enfant puis l\'élève', async () => {
  await avecEleveEtScore()
  const prof = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(deleteDoc(doc(prof, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1')))
  const lot = writeBatch(prof)
  lot.delete(doc(prof, 'childCodes', 'ABCD2345'))
  lot.delete(refEleve(prof))
  await assertSucceeds(lot.commit())
})

test('suppression : refusée pour un autre enseignant, l\'admin, l\'appareil de l\'élève, un parent lié', async () => {
  await avecEleveEtScore()
  const refSc = (db) => doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1')
  const intrus = {
    autre: env.authenticatedContext('prof2').firestore(),
    admin: env.authenticatedContext('isaac').firestore(),
    appareil: appareil('app1'),
    parent: env.authenticatedContext('parent1').firestore()
  }
  for (const [qui, db] of Object.entries(intrus)) {
    await assertFails(deleteDoc(refSc(db)), `score par ${qui}`)
    await assertFails(deleteDoc(doc(db, 'childCodes', 'ABCD2345')), `code par ${qui}`)
    await assertFails(deleteDoc(refEleve(db)), `élève par ${qui}`)
  }
})

test("suppression : des scores restés après la suppression de l'élève peuvent encore être effacés par l'enseignant, pas par un autre", async () => {
  await avecEleveEtScore()
  const prof = env.authenticatedContext('prof1').firestore()
  await assertSucceeds(deleteDoc(refEleve(prof)))
  const refSc = (db) => doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1')
  await assertFails(deleteDoc(refSc(env.authenticatedContext('prof2').firestore())))
  await assertSucceeds(deleteDoc(refSc(prof)))
})

// --- École des classes ------------------------------------------------------

// Écrit la classe c1 et son code avec l'école donnée (undefined : sans école)
function creerAvecEcole(db, school) {
  const donnees = classe('prof1', 'K7M2PX')
  if (school === undefined) delete donnees.school
  else donnees.school = school
  const batch = writeBatch(db)
  batch.set(doc(db, 'classes', 'c1'), donnees)
  batch.set(doc(db, 'classCodes', 'K7M2PX'), { classId: 'c1' })
  return batch.commit()
}
const prof = () => env.authenticatedContext('prof1').firestore()

test('école : classe sans école, école incomplète, champ en plus, type inconnu, nom trop long ou vide refusés', async () => {
  const { town, ...sansVille } = ECOLE
  for (const [cas, school] of Object.entries({
    absente: undefined,
    incomplete: sansVille,
    enPlus: { ...ECOLE, directeur: 'x' },
    type: { ...ECOLE, type: 'autre' },
    nomLong: { ...ECOLE, name: 'x'.repeat(81) },
    nomVide: { ...ECOLE, name: '' },
    villeVide: { ...ECOLE, town: '' },
    pasUnObjet: 'EP Bastos'
  })) {
    await assertFails(creerAvecEcole(prof(), school), cas)
  }
})

test('école : arrondissement null accepté', async () => {
  await assertSucceeds(creerAvecEcole(prof(), { ...ECOLE, district: null }))
})

// Classe c1 posée sans école (créée avant ce changement)
async function ancienneClasse() {
  await avecDonnees(async db => {
    const donnees = { ...classe('prof1', 'K7M2PX'), createdAt: new Date() }
    delete donnees.school
    await setDoc(doc(db, 'classes', 'c1'), donnees)
    await setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' })
  })
}
const refC1 = (db) => doc(db, 'classes', 'c1')

test("école : l'enseignant l'ajoute une fois à une classe qui n'en a pas, puis ne peut plus la changer", async () => {
  await ancienneClasse()
  await assertFails(updateDoc(refC1(prof()), { school: { ...ECOLE, type: 'autre' } }))
  await assertFails(updateDoc(refC1(prof()), { school: ECOLE, level: 'CM1-CM2' }))
  await assertSucceeds(updateDoc(refC1(prof()), { school: ECOLE }))
  await assertFails(updateDoc(refC1(prof()), { school: { ...ECOLE, name: 'Autre' } }))
})

test("école : autre enseignant, admin et connexion anonyme n'en ajoutent pas", async () => {
  await ancienneClasse()
  await assertFails(updateDoc(refC1(env.authenticatedContext('prof2').firestore()), { school: ECOLE }))
  await assertFails(updateDoc(refC1(env.authenticatedContext('isaac').firestore()), { school: ECOLE }))
  await assertFails(updateDoc(refC1(appareil('app1')), { school: ECOLE }))
})

test('école : renommer une classe, avec ou sans école, reste permis', async () => {
  await ancienneClasse()
  await assertSucceeds(updateDoc(refC1(prof()), { name: 'CE1 B' }))
  await assertSucceeds(updateDoc(refC1(prof()), { school: ECOLE }))
  await assertSucceeds(updateDoc(refC1(prof()), { name: 'CE1 C' }))
})

// --- Lot 4 : le parent (code enfant) -----------------------------------------

const lier = (uid, extra = { joinCode: 'ABCD2345' }) => updateDoc(refEleve(appareil(uid)), { parentUids: arrayUnion(uid), ...extra })
const refScore1 = (db) => doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_1')

async function eleveAvecScore(parentUids = []) {
  await avecEleve()
  await avecDonnees(async db => {
    await setDoc(refEleve(db), { ...eleve('app1'), parentUids, createdAt: new Date() })
    await setDoc(refScore1(db), SCORE)
  })
}

test("parent : se lie avec le bon code, puis lit l'élève et ses scores", async () => {
  await eleveAvecScore()
  await assertFails(getDoc(refEleve(appareil('parent1'))))
  await assertSucceeds(lier('parent1'))
  await assertSucceeds(getDoc(refEleve(appareil('parent1'))))
  await assertSucceeds(getDocs(collection(appareil('parent1'), 'classes', 'c1', 'students', 's1', 'scores')))
})

test("parent : refusé sans code dans la requête (même si un code est stocké), avec un mauvais code, pour un autre uid", async () => {
  await eleveAvecScore()
  await assertFails(lier('intrus', {}))
  await assertFails(lier('intrus', { joinCode: 'QQQQ2345' }))
  await assertSucceeds(lier('parent1'))
  await assertFails(lier('intrus', {}))
  await assertFails(updateDoc(refEleve(appareil('parent1')), { parentUids: arrayUnion('complice'), joinCode: 'ABCD2345' }))
  await assertFails(updateDoc(refEleve(appareil('x')), { parentUids: arrayUnion('x'), joinCode: 'ABCD2345', pseudonym: 'Autre' }))
})

test('parent : 10 au plus', async () => {
  await eleveAvecScore(Array.from({ length: 9 }, (_, i) => `p${i}`))
  await assertSucceeds(lier('p9'))
  await assertFails(lier('p10'))
})

test("parent : n'écrit ni score, ni résumé, ni deviceUids", async () => {
  await eleveAvecScore(['parent1'])
  const db = appareil('parent1')
  await assertFails(setDoc(doc(db, 'classes', 'c1', 'students', 's1', 'scores', 'sc_2'), SCORE))
  await assertFails(updateDoc(refEleve(db), { stats: STATS }))
  await assertFails(updateDoc(refEleve(db), { deviceUids: arrayUnion('parent1') }))
})

test('parent : se retire puis ne lit plus ; ne retire personne d\'autre', async () => {
  await eleveAvecScore(['parent1', 'parent2'])
  const db = appareil('parent1')
  await assertFails(updateDoc(refEleve(db), { parentUids: ['parent1'] }))
  await assertFails(updateDoc(refEleve(db), { parentUids: [] }))
  await assertFails(updateDoc(refEleve(appareil('intrus')), { parentUids: ['parent1'] }))
  await assertSucceeds(updateDoc(refEleve(db), { parentUids: ['parent2'] }))
  await assertFails(getDoc(refEleve(db)))
})

test("parent d'un autre élève : ne lit pas celui-ci", async () => {
  await eleveAvecScore()
  await avecDonnees(db => setDoc(doc(db, 'classes', 'c1', 'students', 's2'), { ...eleve('app2'), parentUids: ['parent9'], createdAt: new Date() }))
  await assertFails(getDoc(refEleve(appareil('parent9'))))
  await assertFails(getDoc(refScore1(appareil('parent9'))))
})

// --- Licences par école (espace Admin) --------------------------------------

const LICENCE = { status: 'actif', startDate: '2026-09-01', endDate: '2027-08-31', note: '120 USD', schoolName: 'EP Bastos', town: 'Yaoundé', updatedAt: serverTimestamp() }
const refLicence = (db, id = 'ep-bastos--yaounde') => doc(db, 'licenses', id)
const admin = () => env.authenticatedContext('isaac').firestore()
const avecAdmin = () => avecDonnees(db => setDoc(doc(db, 'admins', 'isaac'), { role: 'admin' }))

test('licences : l\'admin crée, lit et modifie une licence', async () => {
  await avecAdmin()
  await assertSucceeds(setDoc(refLicence(admin()), LICENCE))
  await assertSucceeds(getDoc(refLicence(admin())))
  await assertSucceeds(getDocs(collection(admin(), 'licenses')))
  await assertSucceeds(setDoc(refLicence(admin()), { ...LICENCE, status: 'suspendu', endDate: null, startDate: null, note: '', updatedAt: serverTimestamp() }))
})

test('licences : enseignant, appareil anonyme, autre compte et parent lié ne lisent ni n\'écrivent', async () => {
  await avecAdmin()
  await avecEleveEtScore(['parent1'])
  await avecDonnees(db => setDoc(refLicence(db), { ...LICENCE, updatedAt: new Date() }))
  const intrus = {
    enseignant: env.authenticatedContext('prof1').firestore(),
    anonyme: appareil('app1'),
    autre: env.authenticatedContext('prof2').firestore(),
    parent: appareil('parent1')
  }
  for (const [qui, db] of Object.entries(intrus)) {
    await assertFails(getDoc(refLicence(db)), `lecture par ${qui}`)
    await assertFails(getDocs(collection(db, 'licenses')), `liste par ${qui}`)
    await assertFails(setDoc(refLicence(db, 'autre-ecole--douala'), LICENCE), `écriture par ${qui}`)
    await assertFails(setDoc(refLicence(db), { ...LICENCE, status: 'pilote' }), `modification par ${qui}`)
  }
})

test('licences : statut inconnu, champ en plus, date mal formée, note de 201 signes, updatedAt falsifié refusés', async () => {
  await avecAdmin()
  const essais = {
    statut: { ...LICENCE, status: 'gratuit' },
    enPlus: { ...LICENCE, montant: 120 },
    sansChamp: (() => { const { town, ...reste } = LICENCE; return reste })(),
    dateMal: { ...LICENCE, endDate: '31/08/2027' },
    dateTexte: { ...LICENCE, startDate: 'demain' },
    noteLongue: { ...LICENCE, note: 'x'.repeat(201) },
    nomVide: { ...LICENCE, schoolName: '' },
    villeLongue: { ...LICENCE, town: 'x'.repeat(61) },
    horloge: { ...LICENCE, updatedAt: new Date('2020-01-01') }
  }
  for (const [cas, donnees] of Object.entries(essais)) {
    await assertFails(setDoc(refLicence(admin()), donnees), cas)
  }
  await assertSucceeds(setDoc(refLicence(admin()), { ...LICENCE, startDate: null, endDate: null }))
})

test('licences : identifiant à majuscules, de plus de 200 signes ou avec une espace refusé ; 141 signes (80 + 60) acceptés ; suppression refusée même pour l\'admin', async () => {
  await avecAdmin()
  await assertFails(setDoc(refLicence(admin(), 'EP-Bastos'), LICENCE))
  await assertSucceeds(setDoc(refLicence(admin(), 'a'.repeat(141)), LICENCE))
  await assertFails(setDoc(refLicence(admin(), 'a'.repeat(201)), LICENCE))
  await assertFails(setDoc(refLicence(admin(), 'ep bastos'), LICENCE))
  await assertSucceeds(setDoc(refLicence(admin()), LICENCE))
  await assertFails(deleteDoc(refLicence(admin())))
})

