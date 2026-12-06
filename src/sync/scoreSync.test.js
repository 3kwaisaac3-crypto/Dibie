// File d'envoi des scores (sauvegarde en ligne, lot 2). Firebase est remplacé
// par un faux en mémoire, passé dans ctx : aucun réseau.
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

const { SENT_KEY, STATS_KEY, REMOVED_KEY, sanitizeScore, pendingScores, pendingCount, needsStats, syncProfile } = await import('./scoreSync.js')

const CLOUD = { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', classCode: 'K7M2PX' }
const PROFIL = { id: 'prof_x', name: 'Awa', level: 'CE1-CE2', cloud: CLOUD }
const score = (id, date, extra = {}) => ({ id, userId: 'prof_x', gameType: 'quiz', score: 30, niveau: 'CE1-CE2', date, ...extra })
const poser = (scores) => stockage.set('dibieScores', JSON.stringify(scores))
const envoyes = () => JSON.parse(stockage.get(SENT_KEY) ?? '[]')

beforeEach(() => stockage.clear())

// echecs : erreurs levées aux premiers setDoc (dans l'ordre des appels)
function fauxCtx({ echecs = [], echecsMaj = [], uid = 'app1', docs = {}, enLigne = [], echecCompte = null } = {}) {
  const lectures = []
  const ecrits = []
  const misAJour = []
  const fb = {
    doc: (db, ...segments) => ({ chemin: segments.join('/') }),
    arrayUnion: (...valeurs) => ({ arrayUnion: valeurs }),
    getDoc: async (ref) => ({ exists: () => ref.chemin in docs }),
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    // enLigne : scores présents au serveur (ceux d'un autre téléphone compris)
    getCountFromServer: async () => {
      if (echecCompte) throw echecCompte
      return { data: () => ({ count: enLigne.length }) }
    },
    getDocsFromServer: async (ref) => {
      lectures.push(ref.chemin)
      return { docs: enLigne.map(s => ({ id: s.id, data: () => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'id')) })) }
    },
    setDoc: async (ref, data) => {
      const echec = echecs.shift()
      if (echec) throw echec
      ecrits.push({ chemin: ref.chemin, data })
    },
    updateDoc: async (ref, data) => {
      const echec = echecsMaj.shift()
      if (echec) throw echec
      misAJour.push({ chemin: ref.chemin, data })
    }
  }
  return { ctx: { auth: { currentUser: { uid } }, db: {}, fb }, ecrits, misAJour, lectures }
}
const erreur = code => Object.assign(new Error(code), { code })

test('sanitizeScore : garde les 4 champs et des details simples', () => {
  const r = sanitizeScore(score('sc_1', '2026-12-01T10:00:00.000Z', { seed: 12, language: 'fr', gagne: true }))
  assert.deepEqual(r, {
    gameType: 'quiz', score: 30, niveau: 'CE1-CE2', date: '2026-12-01T10:00:00.000Z',
    details: { seed: 12, language: 'fr', gagne: true }
  })
})

test('sanitizeScore : retire objets, tableaux, longs textes et clés au-delà de 20 ; jamais id ni userId', () => {
  const extra = { objet: { a: 1 }, liste: [1], long: 'x'.repeat(101), nul: null }
  for (let i = 0; i < 25; i++) extra[`k${i}`] = i
  const { details, ...reste } = sanitizeScore(score('sc_1', 'd', extra))
  assert.equal(Object.keys(details).length, 20)
  for (const interdit of ['objet', 'liste', 'long', 'nul', 'id', 'userId']) assert.ok(!(interdit in details), interdit)
  assert.deepEqual(Object.keys(reste).sort(), ['date', 'gameType', 'niveau', 'score'])
})

test('sanitizeScore : niveau absent → null', () => {
  assert.equal(sanitizeScore({ ...score('sc_1', 'd'), niveau: undefined }).niveau, null)
})

test('pendingScores : profil non rattaché → []', () => {
  assert.deepEqual(pendingScores({ id: 'prof_x', cloud: null }, [score('a', '2026-01-01')], []), [])
})

test('pendingScores : exclut envoyés, autre profil, sans id ; trie par date', () => {
  const scores = [
    score('c', '2026-03-01'), score('a', '2026-01-01'), score('b', '2026-02-01'),
    { ...score('d', '2026-04-01'), userId: 'autre' },
    { ...score('e', '2026-05-01'), id: undefined }
  ]
  assert.deepEqual(pendingScores(PROFIL, scores, ['b']).map(s => s.id), ['a', 'c'])
})

test('pendingCount : lit le téléphone', () => {
  poser([score('a', '2026-01-01'), score('b', '2026-02-01')])
  stockage.set(SENT_KEY, JSON.stringify(['a']))
  assert.equal(pendingCount(PROFIL), 1)
  stockage.set(SENT_KEY, 'illisible')
  assert.equal(pendingCount(PROFIL), 2)
})

test('syncProfile : envoie les 3 scores en attente, chacun une fois, au bon chemin', async () => {
  poser([score('sc_b', '2026-02-01'), score('sc_a', '2026-01-01'), score('sc_c', '2026-03-01')])
  const { ctx, ecrits } = fauxCtx()
  const r = await syncProfile(ctx, PROFIL)
  assert.deepEqual(r, { sent: 3, pending: 0 })
  assert.deepEqual(ecrits.map(e => e.chemin), [
    'classes/c1/students/s1/scores/sc_a',
    'classes/c1/students/s1/scores/sc_b',
    'classes/c1/students/s1/scores/sc_c'
  ])
  assert.deepEqual(envoyes().sort(), ['sc_a', 'sc_b', 'sc_c'])
})

test('syncProfile : envoi idempotent, un second appel n\'écrit rien', async () => {
  poser([score('sc_a', '2026-01-01')])
  const { ctx, ecrits } = fauxCtx()
  await syncProfile(ctx, PROFIL)
  const r = await syncProfile(ctx, PROFIL)
  assert.deepEqual(r, { sent: 0, pending: 0 })
  assert.equal(ecrits.length, 1)
})

test('syncProfile : réponse perdue puis renvoi → même chemin, même contenu', async () => {
  poser([score('sc_a', '2026-01-01', { seed: 1 })])
  const premier = fauxCtx({ echecs: [erreur('unavailable')] })
  assert.equal((await syncProfile(premier.ctx, PROFIL)).error, 'unavailable')
  assert.deepEqual(envoyes(), [])
  const second = fauxCtx()
  await syncProfile(second.ctx, PROFIL)
  assert.equal(second.ecrits[0].chemin, 'classes/c1/students/s1/scores/sc_a')
  assert.deepEqual(second.ecrits[0].data.details, { seed: 1 })
})

test('syncProfile : coupure au milieu → { sent: 1, pending: 2 }, le rappel envoie les 2 restants', async () => {
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01'), score('sc_c', '2026-03-01')])
  const { ctx } = fauxCtx({ echecs: [null, erreur('unavailable')] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 1, pending: 2, error: 'unavailable' })
  assert.deepEqual(envoyes(), ['sc_a'])
  const suite = fauxCtx()
  assert.deepEqual(await syncProfile(suite.ctx, PROFIL), { sent: 2, pending: 0 })
  assert.deepEqual(envoyes().sort(), ['sc_a', 'sc_b', 'sc_c'])
})

test('syncProfile : permission refusée → rattachement par code enfant, puis envoi', async () => {
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01')])
  const { ctx, ecrits, misAJour } = fauxCtx({ uid: 'app2', echecs: [erreur('permission-denied')] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 2, pending: 0 })
  assert.deepEqual(misAJour[0], { chemin: 'classes/c1/students/s1', data: { deviceUids: { arrayUnion: ['app2'] }, joinCode: 'ABCD2345' } })
  assert.equal(ecrits.length, 2)
})

test('syncProfile : permission toujours refusée après rattachement → error, rien de marqué envoyé', async () => {
  poser([score('sc_a', '2026-01-01')])
  const { ctx, misAJour } = fauxCtx({ echecs: [erreur('permission-denied'), erreur('permission-denied')] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 1, error: 'permission-denied' })
  assert.equal(misAJour.length, 1)
  assert.deepEqual(envoyes(), [])
})

test('syncProfile : rattachement impossible (réseau) → error du rattachement', async () => {
  poser([score('sc_a', '2026-01-01')])
  const { ctx } = fauxCtx({ echecs: [erreur('permission-denied')] })
  ctx.fb.updateDoc = async () => { throw erreur('unavailable') }
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 1, error: 'unavailable' })
})

test('pendingScores : un score inenvoyable (score null, date absente, sans type) ne bloque pas les autres', () => {
  const scores = [
    score('mauvais1', '2026-01-01', { score: null }),
    { ...score('mauvais2', '2026-01-02'), date: undefined },
    { ...score('mauvais3', '2026-01-03'), gameType: '' },
    score('bon', '2026-01-04')
  ]
  assert.deepEqual(pendingScores(PROFIL, scores, []).map(s => s.id), ['bon'])
})

test('syncProfile : score refusé définitivement (invalid-argument) → écarté, les suivants partent', async () => {
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01')])
  const { ctx, ecrits } = fauxCtx({ echecs: [erreur('invalid-argument')] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 1, pending: 0 })
  assert.deepEqual(ecrits.map(e => e.chemin), ['classes/c1/students/s1/scores/sc_b'])
  assert.deepEqual((await syncProfile(fauxCtx().ctx, PROFIL)), { sent: 0, pending: 0 })
})

const lireStats = () => JSON.parse(stockage.get(STATS_KEY) ?? '{}')

test('needsStats : non rattaché faux ; rattaché jamais résumé vrai ; à jour faux ; un score de plus vrai', () => {
  poser([score('a', '2026-01-01')])
  assert.equal(needsStats({ id: 'prof_x', cloud: null }), false)
  assert.equal(needsStats(PROFIL), true)
  stockage.set(STATS_KEY, JSON.stringify({ prof_x: 1 }))
  assert.equal(needsStats(PROFIL), false)
  poser([score('a', '2026-01-01'), score('b', '2026-02-01')])
  assert.equal(needsStats(PROFIL), true)
})

test("syncProfile : après l'envoi de 2 scores, écrit les stats complètes au chemin de l'élève", async () => {
  poser([score('sc_a', '2026-01-01', {}), score('sc_b', '2026-02-01', {})])
  const { ctx, misAJour } = fauxCtx()
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 2, pending: 0 })
  assert.deepEqual(misAJour, [{
    chemin: 'classes/c1/students/s1',
    data: { stats: { points: 60, games: 2, lastGame: 'quiz', lastDate: '2026-02-01', byGame: { quiz: { games: 2, points: 60, best: 30 } } } }
  }])
  assert.deepEqual(lireStats(), { prof_x: 2 })
})

test("syncProfile : tout est envoyé mais les stats n'ont jamais été écrites (élève du lot 2) → écrit les stats", async () => {
  poser([score('sc_a', '2026-01-01')])
  stockage.set(SENT_KEY, JSON.stringify(['sc_a']))
  const { ctx, ecrits, misAJour } = fauxCtx()
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 0 })
  assert.equal(ecrits.length, 0)
  assert.equal(misAJour.length, 1)
  const encore = fauxCtx()
  await syncProfile(encore.ctx, PROFIL)
  assert.equal(encore.misAJour.length, 0)
})

test("syncProfile : l'écriture des stats échoue (unavailable) → scores restent envoyés, error, le rappel n'écrit que les stats", async () => {
  poser([score('sc_a', '2026-01-01')])
  const premier = fauxCtx({ echecsMaj: [erreur('unavailable')] })
  assert.deepEqual(await syncProfile(premier.ctx, PROFIL), { sent: 1, pending: 0, error: 'unavailable' })
  assert.deepEqual(envoyes(), ['sc_a'])
  assert.deepEqual(lireStats(), {})
  const second = fauxCtx()
  assert.deepEqual(await syncProfile(second.ctx, PROFIL), { sent: 0, pending: 0 })
  assert.equal(second.ecrits.length, 0)
  assert.equal(second.misAJour.length, 1)
})

test('syncProfile : stats refusées (appareil inconnu) → rattachement par code enfant, puis stats', async () => {
  poser([score('sc_a', '2026-01-01')])
  stockage.set(SENT_KEY, JSON.stringify(['sc_a']))
  const { ctx, misAJour } = fauxCtx({ uid: 'app2', echecsMaj: [erreur('permission-denied')] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 0 })
  assert.equal(misAJour.length, 2)
  assert.deepEqual(Object.keys(misAJour[0].data).sort(), ['deviceUids', 'joinCode'])
  assert.deepEqual(Object.keys(misAJour[1].data), ['stats'])
})

const profilsLocaux = () => JSON.parse(stockage.get('dibieProfiles') ?? '[]')

test('syncProfile : élève supprimé (rattachement refusé, code enfant absent) → profil détaché, scores locaux intacts, student-removed', async () => {
  stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01')])
  const { ctx, ecrits } = fauxCtx({ echecs: [erreur('permission-denied')], echecsMaj: [erreur('permission-denied')], docs: {} })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 0, error: 'student-removed' })
  assert.equal(ecrits.length, 0)
  assert.equal(profilsLocaux()[0].cloud, null)
  assert.equal(stockage.get(REMOVED_KEY), 'prof_x')
  assert.equal(JSON.parse(stockage.get('dibieScores')).length, 2)
  assert.deepEqual(envoyes(), [])
  assert.equal(pendingCount(profilsLocaux()[0]), 0)
})

test('syncProfile : un nouveau rattachement renvoie les scores jamais envoyés après un détachement', async () => {
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01')])
  stockage.set(SENT_KEY, JSON.stringify(['sc_a']))
  const nouveau = { ...PROFIL, cloud: { ...CLOUD, studentId: 's2' } }
  assert.deepEqual(pendingScores(nouveau, JSON.parse(stockage.get('dibieScores')), envoyes()).map(s => s.id), ['sc_b'])
})

test('syncProfile : permission refusée alors que le code enfant existe encore → error permission-denied, profil toujours rattaché', async () => {
  stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
  poser([score('sc_a', '2026-01-01')])
  const { ctx } = fauxCtx({ echecs: [erreur('permission-denied')], echecsMaj: [erreur('permission-denied')], docs: { 'childCodes/ABCD2345': {} } })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 1, error: 'permission-denied' })
  assert.deepEqual(profilsLocaux()[0].cloud, CLOUD)
  assert.equal(stockage.get(REMOVED_KEY), undefined)
})

test("syncProfile : élève supprimé découvert pendant l'écriture du résumé → détaché aussi", async () => {
  stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
  poser([score('sc_a', '2026-01-01')])
  stockage.set(SENT_KEY, JSON.stringify(['sc_a']))
  const { ctx } = fauxCtx({ echecsMaj: [erreur('permission-denied'), erreur('not-found')], docs: {} })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 0, pending: 0, error: 'student-removed' })
  assert.equal(profilsLocaux()[0].cloud, null)
})

test("syncProfile : le détachement d'un élève supprimé est annoncé à l'écran (dibie:profile-detached)", async () => {
  const fenetre = new EventTarget()
  globalThis.window = fenetre
  try {
    let annonces = 0
    fenetre.addEventListener('dibie:profile-detached', () => { annonces++ })
    stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
    poser([score('sc_a', '2026-01-01')])
    const { ctx } = fauxCtx({ echecs: [erreur('permission-denied')], echecsMaj: [erreur('permission-denied')], docs: {} })
    await syncProfile(ctx, PROFIL)
    assert.equal(annonces, 1)
  } finally {
    delete globalThis.window
  }
})

test("syncProfile : l'annonce du détachement nomme le profil concerné (deux profils sur un téléphone)", async () => {
  const fenetre = new EventTarget()
  globalThis.window = fenetre
  try {
    const annonces = []
    fenetre.addEventListener('dibie:profile-detached', (e) => { annonces.push(e.detail?.profileId) })
    stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
    poser([score('sc_a', '2026-01-01')])
    const { ctx } = fauxCtx({ echecs: [erreur('permission-denied')], echecsMaj: [erreur('permission-denied')], docs: {} })
    await syncProfile(ctx, PROFIL)
    assert.deepEqual(annonces, ['prof_x'])
  } finally {
    delete globalThis.window
  }
})

test("syncProfile : après détachement, l'historique du profil repart vers la prochaine classe (envois et résumé remis à zéro), sans toucher aux autres profils", async () => {
  stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
  poser([score('sc_a', '2026-01-01'), score('sc_b', '2026-02-01'), { ...score('sc_autre', '2026-02-02'), userId: 'autre' }])
  stockage.set(SENT_KEY, JSON.stringify(['sc_a', 'sc_b', 'sc_autre']))
  stockage.set(STATS_KEY, JSON.stringify({ prof_x: 1, autre: 1 }))
  const { ctx } = fauxCtx({ echecsMaj: [erreur('permission-denied'), erreur('permission-denied')], docs: {} })
  await syncProfile(ctx, PROFIL)
  assert.deepEqual(envoyes(), ['sc_autre'])
  assert.deepEqual(lireStats(), { autre: 1 })
  const nouveau = { ...PROFIL, cloud: { ...CLOUD, studentId: 's2' } }
  assert.deepEqual(pendingScores(nouveau, JSON.parse(stockage.get('dibieScores')), envoyes()).map(s => s.id), ['sc_a', 'sc_b'])
  assert.equal(needsStats(nouveau), true)
})

// --- Deux téléphones (lot 5) ------------------------------------------------

const AILLEURS = { id: 'sc_autre', gameType: 'anagram', score: 100, niveau: 'CE1-CE2', date: '2026-01-15', details: { seed: 3 } }
const enLigneDe = (id, date) => ({ id, gameType: 'quiz', score: 30, niveau: 'CE1-CE2', date, details: {} })

test('autre téléphone : les scores manquants sont repris et comptés dans le résumé', async () => {
  stockage.set('dibieProfiles', JSON.stringify([PROFIL]))
  poser([score('sc_a', '2026-01-01')])
  const { ctx, misAJour, ecrits } = fauxCtx({ enLigne: [enLigneDe('sc_a', '2026-01-01'), AILLEURS] })
  assert.deepEqual(await syncProfile(ctx, PROFIL), { sent: 1, pending: 0 })
  assert.equal(ecrits.length, 1)
  assert.equal(misAJour[0].data.stats.games, 2)
  assert.equal(misAJour[0].data.stats.points, 130)
  const repris = JSON.parse(stockage.get('dibieScores')).find(s => s.id === 'sc_autre')
  assert.deepEqual([repris.userId, repris.seed], ['prof_x', 3])
  assert.equal(pendingCount(PROFIL), 0)
  assert.equal(needsStats(PROFIL), false)
  const encore = fauxCtx({ enLigne: [enLigneDe('sc_a', '2026-01-01'), AILLEURS] })
  await syncProfile(encore.ctx, PROFIL)
  assert.equal(encore.ecrits.length, 0)
  assert.equal(encore.lectures.length, 0)
  assert.equal(JSON.parse(stockage.get('dibieScores')).length, 2)
})

test('un seul téléphone : comptage égal → aucune lecture des scores', async () => {
  poser([score('sc_a', '2026-01-01')])
  const { ctx, lectures, misAJour } = fauxCtx({ enLigne: [enLigneDe('sc_a', '2026-01-01')] })
  await syncProfile(ctx, PROFIL)
  assert.deepEqual(lectures, [])
  assert.equal(misAJour[0].data.stats.games, 1)
})

test('comptage impossible → résumé non écrit, error ; le passage suivant l\'écrit', async () => {
  poser([score('sc_a', '2026-01-01')])
  const premier = fauxCtx({ echecCompte: erreur('unavailable') })
  assert.deepEqual(await syncProfile(premier.ctx, PROFIL), { sent: 1, pending: 0, error: 'unavailable' })
  assert.equal(premier.misAJour.length, 0)
  const second = fauxCtx({ enLigne: [enLigneDe('sc_a', '2026-01-01')] })
  assert.deepEqual(await syncProfile(second.ctx, PROFIL), { sent: 0, pending: 0 })
  assert.equal(second.misAJour.length, 1)
})

