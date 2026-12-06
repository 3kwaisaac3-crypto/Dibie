// Déclenchement de l'envoi des scores (sauvegarde en ligne, lot 2).
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const stockage = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => (stockage.has(key) ? stockage.get(key) : null),
    setItem: (key, value) => { stockage.set(key, String(value)) },
    removeItem: key => { stockage.delete(key) }
  }
})

const { nextDelay, runSyncOnce, startSyncScheduler } = await import('./syncScheduler.js')

const CLOUD = { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', classCode: 'K7M2PX' }
beforeEach(() => stockage.clear())

function espion() {
  const appels = []
  return { appels, load: async () => { appels.push('load'); throw new Error('ne devrait pas être appelé') } }
}
function poserProfilEtScore() {
  stockage.set('dibieProfiles', JSON.stringify([{ id: 'p1', name: 'Awa', level: 'CE1-CE2', cloud: CLOUD }]))
  stockage.set('dibieScores', JSON.stringify([{ id: 'sc_1', userId: 'p1', gameType: 'quiz', score: 10, niveau: 'CE1-CE2', date: '2026-12-01' }]))
}

test('nextDelay : 30 s, 60 s, 120 s, 240 s, 480 s, puis 600 s au plus', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(nextDelay), [30000, 60000, 120000, 240000, 480000, 600000, 600000])
})

test('runSyncOnce : aucun score en attente → Firebase jamais chargé', async () => {
  const { appels, load } = espion()
  assert.deepEqual(await runSyncOnce({ load, online: () => true }), { sent: 0, pending: 0 })
  assert.deepEqual(appels, [])
})

test('runSyncOnce : hors ligne → Firebase jamais chargé, scores restent en attente', async () => {
  poserProfilEtScore()
  const { appels, load } = espion()
  assert.deepEqual(await runSyncOnce({ load, online: () => false }), { sent: 0, pending: 1 })
  assert.deepEqual(appels, [])
})

test('runSyncOnce : tous les scores envoyés mais stats à écrire → Firebase chargé', async () => {
  poserProfilEtScore()
  stockage.set('dibieSyncSent', JSON.stringify(['sc_1']))
  const { appels, load } = espion()
  const r = await runSyncOnce({ load, online: () => true })
  assert.deepEqual(appels, ['load'])
  assert.ok(r.error)
})

test('runSyncOnce : scores envoyés et stats à jour → Firebase jamais chargé', async () => {
  poserProfilEtScore()
  stockage.set('dibieSyncSent', JSON.stringify(['sc_1']))
  stockage.set('dibieSyncStats', JSON.stringify({ p1: 1 }))
  const { appels, load } = espion()
  assert.deepEqual(await runSyncOnce({ load, online: () => true }), { sent: 0, pending: 0 })
  assert.deepEqual(appels, [])
})

test('runSyncOnce : chargement de Firebase impossible → erreur, rien de perdu', async () => {
  poserProfilEtScore()
  const { load } = espion()
  const r = await runSyncOnce({ load, online: () => true })
  assert.equal(r.pending, 1)
  assert.ok(r.error)
})

test('startSyncScheduler : échec → nouvel essai à 30 s ; retour du réseau → essai immédiat ; stop efface tout', async () => {
  const minuteurs = []
  const cible = new EventTarget()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  let appels = 0
  const stop = startSyncScheduler({
    run: async () => { appels++; return { sent: 0, pending: 1, error: 'unavailable' } },
    setTimer: (fn, ms) => { minuteurs.push({ fn, ms }); return minuteurs.length },
    clearTimer: () => {},
    target: cible,
    doc
  })
  await new Promise(r => setImmediate(r))
  assert.equal(appels, 1)
  assert.equal(minuteurs.at(-1).ms, 30000)
  cible.dispatchEvent(new Event('online'))
  await new Promise(r => setImmediate(r))
  assert.equal(appels, 2)
  cible.dispatchEvent(new Event('dibie:score-saved'))
  assert.equal(minuteurs.at(-1).ms, 3000)
  stop()
  cible.dispatchEvent(new Event('online'))
  await new Promise(r => setImmediate(r))
  assert.equal(appels, 2)
})

test('startSyncScheduler : error student-removed → aucun nouvel essai planifié', async () => {
  const minuteurs = []
  const stop = startSyncScheduler({
    run: async () => ({ sent: 0, pending: 0, error: 'student-removed' }),
    setTimer: (fn, ms) => { minuteurs.push(ms); return minuteurs.length },
    clearTimer: () => {},
    target: new EventTarget(),
    doc: Object.assign(new EventTarget(), { visibilityState: 'visible' })
  })
  await new Promise(r => setImmediate(r))
  assert.deepEqual(minuteurs, [])
  stop()
})

test('runSyncOnce : un profil retiré ne bloque pas les autres et ne compte plus comme en attente', async () => {
  stockage.set('dibieProfiles', JSON.stringify([
    { id: 'p1', name: 'Awa', cloud: CLOUD },
    { id: 'p2', name: 'Béa', cloud: { ...CLOUD, studentId: 's2', childCode: 'EFGH6789' } }
  ]))
  stockage.set('dibieScores', JSON.stringify([
    { id: 'a', userId: 'p1', gameType: 'quiz', score: 1, date: '2026-12-01' },
    { id: 'b', userId: 'p2', gameType: 'quiz', score: 1, date: '2026-12-01' }
  ]))
  stockage.set('dibieSyncStats', JSON.stringify({ p1: 1, p2: 1 }))
  const ecrits = []
  const refus = Object.assign(new Error('x'), { code: 'permission-denied' })
  const ctx = {
    auth: { currentUser: { uid: 'app1' } }, db: {},
    fb: {
      doc: (db, ...seg) => ({ chemin: seg.join('/') }),
      arrayUnion: (...v) => ({ arrayUnion: v }),
      setDoc: async (ref) => { if (ref.chemin.includes('s1')) throw refus; ecrits.push(ref.chemin) },
      updateDoc: async () => { throw refus },
      getDoc: async () => ({ exists: () => false }),
      collection: () => ({}),
      getCountFromServer: async () => ({ data: () => ({ count: 0 }) })
    }
  }
  const r = await runSyncOnce({ load: async () => ctx, online: () => true })
  assert.deepEqual(r, { sent: 1, pending: 0 })
  assert.deepEqual(ecrits, ['classes/c1/students/s2/scores/b'])
})

test('startSyncScheduler : annonce la fin de chaque envoi (dibie:sync-done), pour que l\'écran se mette à jour', async () => {
  const cible = new EventTarget()
  let annonces = 0
  cible.addEventListener('dibie:sync-done', () => annonces++)
  const stop = startSyncScheduler({
    run: async () => ({ sent: 1, pending: 0 }),
    setTimer: () => 1,
    clearTimer: () => {},
    target: cible,
    doc: Object.assign(new EventTarget(), { visibilityState: 'visible' })
  })
  await new Promise(r => setImmediate(r))
  assert.equal(annonces, 1)
  stop()
})
