// Récupération d'un profil sur un autre téléphone (sauvegarde en ligne, lot 5).
// Firebase est remplacé par un faux en mémoire, localStorage simulé.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const stockage = new Map()
let plein = null // clé dont l'écriture échoue
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => (stockage.has(key) ? stockage.get(key) : null),
    setItem: (key, value) => { if (key === plein) throw new Error('quota'); stockage.set(key, String(value)) },
    removeItem: key => { stockage.delete(key) }
  }
})

const { restoreProfile } = await import('./restoreService.js')
const { sanitizeScore, pendingCount, SENT_KEY } = await import('./scoreSync.js')
const { describeCloudError } = await import('./teacherService.js')
const { createProfile, getProfiles, getScores, importScores } = await import('../db/index.js')

beforeEach(() => { stockage.clear(); plein = null })

const erreur = code => Object.assign(new Error(code), { code })
const ENLIGNE = { gameType: 'quizDefinition', score: 30, niveau: 'CE1-CE2', date: '2026-12-01T10:00:00.000Z', details: { seed: 7, language: 'fr' } }
const DOCS = () => ({
  'childCodes/ABCD2345': { classId: 'c1', studentId: 's1' },
  'classes/c1/students/s1': { pseudonym: 'Awa', level: 'CE1-CE2', class: 'CE1', subsystem: 'fr', classCode: 'K7M2PX', childCode: 'ABCD2345' },
  'classes/c1/students/s1/scores/sc_a': ENLIGNE,
  'classes/c1/students/s1/scores/sc_b': { ...ENLIGNE, score: 20, date: '2026-12-02T10:00:00.000Z', details: {} }
})

function fauxCtx({ docs = DOCS(), echecMaj = null, echecScores = null, refusLecture = false, muet = false } = {}) {
  const maj = []
  const fb = {
    doc: (db, ...seg) => ({ chemin: seg.join('/') }),
    collection: (db, ...seg) => ({ chemin: seg.join('/') }),
    arrayUnion: (...v) => ({ arrayUnion: v }),
    getDoc: (ref) => {
      if (muet) return new Promise(() => {})
      if (refusLecture && ref.chemin.startsWith('classes/')) return Promise.reject(erreur('permission-denied'))
      const data = docs[ref.chemin]
      return Promise.resolve({ exists: () => data !== undefined, data: () => data })
    },
    getDocsFromServer: async (ref) => {
      if (echecScores) throw echecScores
      const prefixe = ref.chemin + '/'
      return { docs: Object.keys(docs).filter(c => c.startsWith(prefixe)).map(c => ({ id: c.split('/').at(-1), data: () => docs[c] })) }
    },
    updateDoc: async (ref, data) => { if (echecMaj) throw echecMaj; maj.push({ chemin: ref.chemin, data }) }
  }
  return { ctx: { auth: { currentUser: { uid: 'nouveau', isAnonymous: true } }, db: {}, fb }, maj }
}

test('restoreProfile : « abcd-2345 » recrée le profil, sa classe et ses scores, notés déjà envoyés', async () => {
  const { ctx, maj } = fauxCtx()
  const r = await restoreProfile(ctx, ' abcd-2345 ')
  assert.deepEqual(maj, [{ chemin: 'classes/c1/students/s1', data: { deviceUids: { arrayUnion: ['nouveau'] }, joinCode: 'ABCD2345' } }])
  assert.equal(r.scores, 2)
  const [p] = getProfiles()
  assert.equal(r.profile.id, p.id)
  assert.deepEqual([p.name, p.level, p.class, p.subsystem], ['Awa', 'CE1-CE2', 'CE1', 'fr'])
  assert.deepEqual(p.cloud, { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', classCode: 'K7M2PX' })
  const scores = getScores()
  assert.deepEqual(scores.map(s => [s.id, s.userId, s.score]), [['sc_a', p.id, 30], ['sc_b', p.id, 20]])
  assert.equal(scores[0].seed, 7)
  assert.equal(pendingCount(p), 0)
  assert.deepEqual(JSON.parse(stockage.get(SENT_KEY)).sort(), ['sc_a', 'sc_b'])
  assert.deepEqual(sanitizeScore(scores[0]), ENLIGNE)
})

test('restoreProfile : code mal formé → invalid-child-code ; inconnu → child-not-found ; rien créé', async () => {
  await assert.rejects(restoreProfile(fauxCtx().ctx, 'abc'), e => e.code === 'invalid-child-code')
  await assert.rejects(restoreProfile(fauxCtx().ctx, 'QQQQ2345'), e => e.code === 'child-not-found')
  assert.deepEqual(getProfiles(), [])
})

test('restoreProfile : coupure pendant la lecture des scores → rien créé ; relance : un seul profil, aucun doublon', async () => {
  await assert.rejects(restoreProfile(fauxCtx({ echecScores: erreur('unavailable') }).ctx, 'ABCD2345'), e => e.code === 'unavailable')
  assert.deepEqual(getProfiles(), [])
  await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  const r = await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  assert.equal(r.scores, 0)
  assert.equal(getProfiles().length, 1)
  assert.equal(getScores().length, 2)
})

test('restoreProfile : élève déjà sur ce téléphone (rattachement refusé car déjà fait) → profil repris', async () => {
  await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  const id = getProfiles()[0].id
  const r = await restoreProfile(fauxCtx({ echecMaj: erreur('permission-denied') }).ctx, 'ABCD2345')
  assert.equal(r.profile.id, id)
  assert.equal(getProfiles().length, 1)
})

test('restoreProfile : pseudonyme déjà pris par un autre profil → suffixe 2', async () => {
  createProfile({ name: 'Awa', level: 'SIL-CP' })
  const r = await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  assert.equal(r.profile.name, 'Awa 2')
  assert.equal(getProfiles().length, 2)
})

test('restoreProfile : élève supprimé (lecture refusée) → child-not-found si le code n\'existe plus', async () => {
  await assert.rejects(restoreProfile(fauxCtx({ docs: {}, refusLecture: true }).ctx, 'ABCD2345'), e => e.code === 'child-not-found')
})

test('restoreProfile : plus de place → storage-full ; relance avec de la place : un seul profil complet', async () => {
  plein = 'dibieScores'
  await assert.rejects(restoreProfile(fauxCtx().ctx, 'ABCD2345'), e => e.code === 'storage-full')
  plein = null
  await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  assert.equal(getProfiles().length, 1)
  assert.equal(getScores().length, 2)
})

test('restoreProfile : réseau muet → unavailable', { timeout: 2000 }, async () => {
  await assert.rejects(restoreProfile(fauxCtx({ muet: true }).ctx, 'ABCD2345', { timeoutMs: 20 }), e => e.code === 'unavailable')
})

test('importScores : identifiants déjà présents ignorés, détails remis à plat', () => {
  assert.equal(importScores('p1', [{ id: 'x', ...ENLIGNE }]), 1)
  assert.equal(importScores('p1', [{ id: 'x', ...ENLIGNE }, { id: 'y', ...ENLIGNE }]), 1)
  assert.deepEqual(getScores()[0], { seed: 7, language: 'fr', id: 'x', userId: 'p1', gameType: 'quizDefinition', score: 30, niveau: 'CE1-CE2', date: ENLIGNE.date })
})

test('message : plus de place dans le téléphone', () => {
  assert.match(describeCloudError({ code: 'storage-full' }).fr, /Plus de place/)
  assert.match(describeCloudError({ code: 'storage-full' }).en, /storage/i)
})

test('restoreProfile : plus de place pour les scores → aucun profil à moitié créé', async () => {
  plein = 'dibieScores'
  await assert.rejects(restoreProfile(fauxCtx().ctx, 'ABCD2345'), e => e.code === 'storage-full')
  assert.deepEqual(getProfiles(), [])
})

test('restoreProfile : rattachement impossible à enregistrer (2e écriture des profils refusée) → aucun profil créé, relance sans « Awa 2 »', async () => {
  const setItem = globalThis.localStorage.setItem
  let ecritures = 0
  globalThis.localStorage.setItem = (k, v) => { if (k === 'dibieProfiles' && ++ecritures === 2) throw new Error('quota'); setItem(k, v) }
  try {
    await assert.rejects(restoreProfile(fauxCtx().ctx, 'ABCD2345'), e => e.code === 'storage-full')
  } finally {
    globalThis.localStorage.setItem = setItem
  }
  assert.deepEqual(getProfiles(), [])
  await restoreProfile(fauxCtx().ctx, 'ABCD2345')
  assert.deepEqual(getProfiles().map(p => p.name), ['Awa'])
})

test('restoreProfile : élève au niveau inconnu (données en ligne altérées) → erreur qui n\'est pas « plus de place », rien créé', async () => {
  const docs = DOCS()
  docs['classes/c1/students/s1'].level = 'CM3'
  await assert.rejects(restoreProfile(fauxCtx({ docs }).ctx, 'ABCD2345'), e => e.code === 'invalid-student')
  assert.deepEqual(getProfiles(), [])
})
