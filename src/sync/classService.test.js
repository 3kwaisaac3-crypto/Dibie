// Lecture des élèves d'une classe et suppression d'un élève (sauvegarde en
// ligne, lot 3). Firebase est remplacé par un faux en mémoire : aucun réseau.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listStudents, deleteStudent } from './classService.js'

// docs : documents par chemin ; echecsCommit : erreurs levées aux premiers commits
// (null = le commit réussit) ; un commit réussi retire les documents supprimés
function fauxCtx({ docs = {}, echecsCommit = [] } = {}) {
  const lots = []
  const lire = (ref) => {
    const prefixe = ref.chemin + '/'
    return Object.keys(docs)
      .filter(c => c.startsWith(prefixe) && !c.slice(prefixe.length).includes('/'))
      .map(c => ({ id: c.split('/').at(-1), ref: { chemin: c }, data: () => docs[c] }))
  }
  const fb = {
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    doc: (db, ...segments) => ({ chemin: segments.join('/') }),
    getDocsFromServer: async (ref) => ({ docs: lire(ref) }),
    writeBatch: () => {
      const ops = []
      return {
        delete: (ref) => ops.push(ref.chemin),
        commit: async () => {
          const echec = echecsCommit.shift()
          if (echec) throw echec
          lots.push(ops)
          for (const c of ops) delete docs[c]
        }
      }
    }
  }
  return { ctx: { auth: {}, db: {}, fb }, docs, lots }
}
const erreur = code => Object.assign(new Error(code), { code })
const sc = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`classes/c1/students/s1/scores/sc${i}`, { score: i }]))
const ELEVE = { id: 's1', childCode: 'ABCD2345' }

test('listStudents : tri par pseudonyme sans tenir compte de la casse ; sans stats → null', async () => {
  const { ctx } = fauxCtx({ docs: {
    'classes/c1/students/a': { pseudonym: 'Zoé', level: 'CE1-CE2', childCode: 'AAAAAAAA', stats: { points: 5 } },
    'classes/c1/students/b': { pseudonym: 'awa', level: 'CE1-CE2', childCode: 'BBBBBBBB' },
    'classes/c1/students/c': { pseudonym: 'Béa', level: 'CE1-CE2', childCode: 'CCCCCCCC' },
    'classes/c2/students/d': { pseudonym: 'Autre classe' }
  } })
  const r = await listStudents(ctx, 'c1')
  assert.deepEqual(r.map(e => e.pseudonym), ['awa', 'Béa', 'Zoé'])
  assert.equal(r[0].stats, null)
  assert.deepEqual(r[2].stats, { points: 5 })
  assert.equal(r[0].id, 'b')
})

test('listStudents : classe vide → []', async () => {
  assert.deepEqual(await listStudents(fauxCtx().ctx, 'c1'), [])
})

test('deleteStudent : supprime les scores, puis dans un même lot le code enfant et l\'élève', async () => {
  const { ctx, docs, lots } = fauxCtx({ docs: {
    ...sc(3), 'classes/c1/students/s1': { pseudonym: 'Awa' }, 'childCodes/ABCD2345': { classId: 'c1' }
  } })
  assert.deepEqual(await deleteStudent(ctx, 'c1', ELEVE), { deletedScores: 3 })
  assert.equal(lots.length, 2)
  assert.equal(lots[0].length, 3)
  assert.deepEqual(lots[1], ['childCodes/ABCD2345', 'classes/c1/students/s1'])
  assert.deepEqual(Object.keys(docs), [])
})

test('deleteStudent : batchSize 2 avec 5 scores → 3 lots de scores puis le lot final', async () => {
  const { ctx, lots } = fauxCtx({ docs: { ...sc(5), 'classes/c1/students/s1': {}, 'childCodes/ABCD2345': {} } })
  await deleteStudent(ctx, 'c1', ELEVE, { batchSize: 2 })
  assert.deepEqual(lots.map(l => l.length), [2, 2, 1, 2])
})

test('deleteStudent : coupure pendant les scores → élève et code enfant intacts ; le rappel termine', async () => {
  const { ctx, docs, lots } = fauxCtx({
    docs: { ...sc(4), 'classes/c1/students/s1': {}, 'childCodes/ABCD2345': {} },
    echecsCommit: [null, erreur('unavailable')]
  })
  await assert.rejects(deleteStudent(ctx, 'c1', ELEVE, { batchSize: 2 }), e => e.code === 'unavailable')
  assert.ok('classes/c1/students/s1' in docs && 'childCodes/ABCD2345' in docs)
  assert.equal(Object.keys(docs).filter(c => c.includes('/scores/')).length, 2)
  assert.deepEqual(await deleteStudent(ctx, 'c1', ELEVE, { batchSize: 2 }), { deletedScores: 2 })
  assert.deepEqual(Object.keys(docs), [])
  assert.ok(lots.length >= 3)
})

test('deleteStudent : coupure sur le lot final → rien du lot supprimé (atomique) ; le rappel termine', async () => {
  const { ctx, docs } = fauxCtx({
    docs: { ...sc(1), 'classes/c1/students/s1': {}, 'childCodes/ABCD2345': {} },
    echecsCommit: [null, erreur('unavailable')]
  })
  await assert.rejects(deleteStudent(ctx, 'c1', ELEVE), e => e.code === 'unavailable')
  assert.ok('classes/c1/students/s1' in docs && 'childCodes/ABCD2345' in docs)
  await deleteStudent(ctx, 'c1', ELEVE)
  assert.deepEqual(Object.keys(docs), [])
})

test('deleteStudent : réseau muet sur la lecture des scores → unavailable', { timeout: 2000 }, async () => {
  const { ctx } = fauxCtx()
  ctx.fb.getDocsFromServer = () => new Promise(() => {})
  await assert.rejects(deleteStudent(ctx, 'c1', ELEVE, { timeoutMs: 20 }), e => e.code === 'unavailable')
})
