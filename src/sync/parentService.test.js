// Suivi d'un enfant par son code (sauvegarde en ligne, lot 4). Firebase est
// remplacé par un faux en mémoire, passé dans ctx : aucun réseau.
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

const { CHILDREN_KEY, getChildren, linkChild, readChild, unlinkChild } = await import('./parentService.js')
const { describeCloudError } = await import('./teacherService.js')
beforeEach(() => stockage.clear())

const erreur = code => Object.assign(new Error(code), { code })
const DOCS = () => ({
  'childCodes/ABCD2345': { classId: 'c1', studentId: 's1' },
  'classes/c1/students/s1': { pseudonym: 'Awa', level: 'CE1-CE2', stats: { points: 50 }, parentUids: [] }
})

// echecsMaj : erreurs des premiers updateDoc ; refusLecture : lecture de l'élève refusée
function fauxCtx({ uid = 'parent1', docs = DOCS(), echecsMaj = [], refusLecture = false, refusJusquAuLien = false, anonyme = true, muet = false } = {}) {
  const maj = []
  const requetes = []
  const fb = {
    doc: (db, ...seg) => ({ chemin: seg.join('/') }),
    collection: (db, ...seg) => ({ chemin: seg.join('/') }),
    query: (ref, ...contraintes) => ({ chemin: ref.chemin, contraintes }),
    orderBy: (champ, sens) => ['orderBy', champ, sens],
    limit: (n) => ['limit', n],
    arrayUnion: (...v) => ({ arrayUnion: v }),
    arrayRemove: (...v) => ({ arrayRemove: v }),
    getDoc: (ref) => {
      if (muet) return new Promise(() => {})
      if ((refusLecture || (refusJusquAuLien && maj.length === 0)) && ref.chemin.startsWith('classes/')) return Promise.reject(erreur('permission-denied'))
      const data = docs[ref.chemin]
      return Promise.resolve({ exists: () => data !== undefined, data: () => data })
    },
    getDocsFromServer: async (q) => {
      requetes.push(q)
      return { docs: Object.keys(docs).filter(c => c.startsWith(q.chemin + '/')).map(c => ({ data: () => docs[c] })) }
    },
    updateDoc: async (ref, data) => {
      const e = echecsMaj.shift()
      if (e) throw e
      maj.push({ chemin: ref.chemin, data })
    }
  }
  return { ctx: { auth: { currentUser: { uid, isAnonymous: anonyme } }, db: {}, fb }, maj, requetes }
}

test('linkChild : « abcd-2345 » lie l\'enfant, avec le code comme preuve, et le garde dans le téléphone', async () => {
  const { ctx, maj } = fauxCtx()
  const enfant = await linkChild(ctx, ' abcd-2345 ')
  assert.deepEqual(maj, [{ chemin: 'classes/c1/students/s1', data: { parentUids: { arrayUnion: ['parent1'] }, joinCode: 'ABCD2345' } }])
  assert.deepEqual(enfant, { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', pseudonym: 'Awa' })
  assert.deepEqual(getChildren(), [enfant])
})

test('linkChild : code mal formé → invalid-child-code ; code inconnu → child-not-found ; rien d\'enregistré', async () => {
  for (const saisie of ['ABCD234', 'ABCDO345', '']) {
    await assert.rejects(linkChild(fauxCtx().ctx, saisie), e => e.code === 'invalid-child-code', saisie)
  }
  await assert.rejects(linkChild(fauxCtx().ctx, 'QQQQ2345'), e => e.code === 'child-not-found')
  assert.deepEqual(getChildren(), [])
})

test('linkChild : déjà lié (écriture refusée mais élève lisible) → réussite, un seul enfant dans la liste', async () => {
  await linkChild(fauxCtx().ctx, 'ABCD2345')
  const docs = DOCS()
  docs['classes/c1/students/s1'].parentUids = ['parent1']
  await linkChild(fauxCtx({ docs, echecsMaj: [erreur('permission-denied')] }).ctx, 'ABCD2345')
  assert.equal(getChildren().length, 1)
})

test('linkChild : refus et élève illisible (10 parents déjà) → parent-limit, rien d\'enregistré', async () => {
  const { ctx } = fauxCtx({ echecsMaj: [erreur('permission-denied')], refusLecture: true })
  await assert.rejects(linkChild(ctx, 'ABCD2345'), e => e.code === 'parent-limit')
  assert.deepEqual(getChildren(), [])
})

test('linkChild : réseau muet → unavailable', { timeout: 2000 }, async () => {
  await assert.rejects(linkChild(fauxCtx({ muet: true }).ctx, 'ABCD2345', { timeoutMs: 20 }), e => e.code === 'unavailable')
})

test('getChildren : liste vide si absente ou illisible', () => {
  assert.deepEqual(getChildren(), [])
  stockage.set(CHILDREN_KEY, 'illisible')
  assert.deepEqual(getChildren(), [])
})

const ENFANT = { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', pseudonym: 'Awa' }

test('readChild : l\'élève et ses 50 derniers scores, les plus récents d\'abord', async () => {
  const docs = DOCS()
  docs['classes/c1/students/s1/scores/a'] = { score: 10 }
  const { ctx, requetes } = fauxCtx({ docs })
  const r = await readChild(ctx, ENFANT)
  assert.equal(r.student.pseudonym, 'Awa')
  assert.deepEqual(r.scores, [{ score: 10 }])
  assert.deepEqual(requetes[0].contraintes, [['orderBy', 'date', 'desc'], ['limit', 50]])
})

test('readChild : élève supprimé (lecture refusée, code enfant absent) → child-removed', async () => {
  await assert.rejects(readChild(fauxCtx({ docs: {}, refusLecture: true }).ctx, ENFANT), e => e.code === 'child-removed')
})

test('readChild : identifiant du téléphone changé → se relie une fois avec le code gardé, puis lit', async () => {
  const { ctx, maj } = fauxCtx({ uid: 'nouveau', refusJusquAuLien: true })
  const r = await readChild(ctx, ENFANT)
  assert.equal(r.student.pseudonym, 'Awa')
  assert.deepEqual(maj, [{ chemin: 'classes/c1/students/s1', data: { parentUids: { arrayUnion: ['nouveau'] }, joinCode: 'ABCD2345' } }])
})

test('readChild : reliaison refusée (plus de place) → parent-limit', async () => {
  const { ctx } = fauxCtx({ refusLecture: true, echecsMaj: [erreur('permission-denied')] })
  await assert.rejects(readChild(ctx, ENFANT), e => e.code === 'parent-limit')
})

test('compte enseignant connecté sur le téléphone : ni lien ni reliaison avec ce compte → teacher-signed-in', async () => {
  const lien = fauxCtx({ anonyme: false })
  await assert.rejects(linkChild(lien.ctx, 'ABCD2345'), e => e.code === 'teacher-signed-in')
  assert.equal(lien.maj.length, 0)
  assert.deepEqual(getChildren(), [])
  const lecture = fauxCtx({ anonyme: false, refusLecture: true })
  await assert.rejects(readChild(lecture.ctx, ENFANT), e => e.code === 'teacher-signed-in')
  assert.equal(lecture.maj.length, 0)
})

test('unlinkChild : retire son identifiant et efface l\'enfant du téléphone', async () => {
  stockage.set(CHILDREN_KEY, JSON.stringify([ENFANT, { ...ENFANT, studentId: 's2' }]))
  const { ctx, maj } = fauxCtx()
  await unlinkChild(ctx, ENFANT)
  assert.deepEqual(maj, [{ chemin: 'classes/c1/students/s1', data: { parentUids: { arrayRemove: ['parent1'] } } }])
  assert.deepEqual(getChildren().map(e => e.studentId), ['s2'])
})

test('unlinkChild : élève disparu (refus) → effacé quand même ; réseau coupé → gardé', async () => {
  stockage.set(CHILDREN_KEY, JSON.stringify([ENFANT]))
  await assert.rejects(unlinkChild(fauxCtx({ echecsMaj: [erreur('unavailable')] }).ctx, ENFANT), e => e.code === 'unavailable')
  assert.equal(getChildren().length, 1)
  await unlinkChild(fauxCtx({ echecsMaj: [erreur('permission-denied')] }).ctx, ENFANT)
  assert.deepEqual(getChildren(), [])
})

test('messages : code enfant mal tapé, inconnu, enfant retiré, en français et en anglais', () => {
  assert.match(describeCloudError({ code: 'invalid-child-code' }).fr, /8 signes/)
  assert.match(describeCloudError({ code: 'child-not-found' }).en, /No child/)
  assert.match(describeCloudError({ code: 'child-removed' }).fr, /plus suivi/)
})

test('messages : compte enseignant connecté, trop de téléphones', () => {
  assert.match(describeCloudError({ code: 'teacher-signed-in' }).fr, /Déconnectez/)
  assert.match(describeCloudError({ code: 'teacher-signed-in' }).en, /Sign out/)
  assert.match(describeCloudError({ code: 'parent-limit' }).fr, /Trop de téléphones/)
  assert.match(describeCloudError({ code: 'parent-limit' }).en, /Too many phones/)
})


test('readChild : reliaison refusée mais élève devenu lisible (autre chargement déjà relié) → réussite', async () => {
  let lectures = 0
  const { ctx } = fauxCtx({ echecsMaj: [erreur('permission-denied')] })
  const lire = ctx.fb.getDoc
  ctx.fb.getDoc = (ref) => (ref.chemin.startsWith('classes/') && lectures++ === 0 ? Promise.reject(erreur('permission-denied')) : lire(ref))
  assert.equal((await readChild(ctx, ENFANT)).student.pseudonym, 'Awa')
})
