// Règles Firestore, lot 1 de la sauvegarde en ligne (spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.4) :
// classes, codes de classe, admins. Lancer avec : npm run test:rules
// (démarre l'émulateur Firestore ; Java 21 requis).
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore'

let env

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dibie',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') }
  })
})

after(async () => { await env.cleanup() })
beforeEach(async () => { await env.clearFirestore() })

const classe = (teacherUid, code) => ({
  name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr', className: 'CE1',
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
