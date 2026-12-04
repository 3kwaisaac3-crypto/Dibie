// Vue admin en lecture seule (sauvegarde en ligne, lot 3) : toutes les classes,
// scores d'une classe, export CSV. Firebase est remplacé par un faux en mémoire.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listAllClasses, listClassScores, scoresToCsv } from './adminService.js'
import { describeCloudError } from './teacherService.js'

function fauxCtx({ docs = {}, refus = false } = {}) {
  const lectures = []
  const fb = {
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    getDocsFromServer: async (ref) => {
      lectures.push(ref.chemin)
      if (refus) throw Object.assign(new Error('refus'), { code: 'permission-denied' })
      const prefixe = ref.chemin + '/'
      return { docs: Object.keys(docs).filter(c => c.startsWith(prefixe) && !c.slice(prefixe.length).includes('/')).map(c => ({ id: c.split('/').at(-1), data: () => docs[c] })) }
    }
  }
  return { ctx: { auth: {}, db: {}, fb }, lectures }
}
const ms = (n) => ({ toMillis: () => n })

test('listAllClasses : toutes les classes, la plus récente d\'abord', async () => {
  const { ctx } = fauxCtx({ docs: {
    'classes/c1': { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr', teacherUid: 't1', code: 'AAAAAA', createdAt: ms(1) },
    'classes/c2': { name: 'CM2 B', level: 'CM1-CM2', subsystem: 'fr', className: 'CM2', teacherUid: 't2', code: 'BBBBBB', createdAt: ms(2) }
  } })
  const r = await listAllClasses(ctx)
  assert.deepEqual(r.map(c => c.id), ['c2', 'c1'])
  assert.equal(r[0].teacherUid, 't2')
  assert.equal(r[1].className, null)
})

test('listAllClasses : permission-denied remonté tel quel', async () => {
  await assert.rejects(listAllClasses(fauxCtx({ refus: true }).ctx), e => e.code === 'permission-denied')
})

test('listClassScores : une lecture de scores par élève, résultat groupé', async () => {
  const { ctx, lectures } = fauxCtx({ docs: {
    'classes/c1/students/s1': { pseudonym: 'Awa', level: 'CE1-CE2' },
    'classes/c1/students/s2': { pseudonym: 'Béa', level: 'CE1-CE2' },
    'classes/c1/students/s1/scores/a': { gameType: 'quiz', score: 30 },
    'classes/c1/students/s1/scores/b': { gameType: 'anagram', score: 10 }
  } })
  const r = await listClassScores(ctx, 'c1')
  assert.deepEqual(r.map(l => [l.student.pseudonym, l.scores.length]), [['Awa', 2], ['Béa', 0]])
  assert.deepEqual(lectures.sort(), ['classes/c1/students', 'classes/c1/students/s1/scores', 'classes/c1/students/s2/scores'])
})

const CLASSE = { name: 'CE1 A', code: 'K7M2PX' }
const LIGNES = [{
  student: { pseudonym: '=cmd|calc', level: 'CE1-CE2', class: 'CE1', childCode: 'ABCD2345', deviceUids: ['app1'] },
  scores: [{ gameType: 'quiz', score: 30, niveau: 'CE1-CE2', date: '2026-12-01T10:00:00.000Z', details: { seed: 1 } }]
}]

test('scoresToCsv : colonnes attendues, ni code enfant ni identifiant d\'appareil, pseudonyme neutralisé', () => {
  const csv = scoresToCsv(CLASSE, LIGNES)
  const [entete, ligne] = csv.replace('\uFEFF', '').split('\r\n')
  assert.equal(entete, '"École";"Ville";"Région";"Département";"Arrondissement";"Type d\'école";"Classe";"Code de classe";"Pseudonyme";"Niveau de l\'élève";"Classe de l\'élève";"Jeu";"Score";"Niveau du score";"Date"')
  assert.equal(ligne, '"";"";"";"";"";"";"CE1 A";"K7M2PX";"\'=cmd|calc";"CE1-CE2";"CE1";"quiz";"30";"CE1-CE2";"2026-12-01T10:00:00.000Z"')
  assert.ok(!csv.includes('ABCD2345') && !csv.includes('app1') && !csv.includes('seed'))
})

test('scoresToCsv : classe sans élève → seulement l\'en-tête', () => {
  assert.equal(scoresToCsv(CLASSE, []).split('\r\n').length, 1)
})

test('messages : élève retiré, compte non administrateur', () => {
  assert.match(describeCloudError({ code: 'student-removed' }).fr, /retiré/)
  assert.match(describeCloudError({ code: 'student-removed' }).en, /removed/)
  assert.match(describeCloudError({ code: 'not-admin' }).fr, /administrateur/)
  assert.match(describeCloudError({ code: 'not-admin' }).en, /administrator/)
})

const ECOLE = { name: '=EP Bastos', town: 'Yaoundé', region: 'Centre', department: 'Mfoundi', district: null, type: 'bilingue' }

test("scoresToCsv : colonnes de l'école ; nom commençant par = neutralisé ; arrondissement absent → vide", () => {
  const csv = scoresToCsv({ ...CLASSE, school: ECOLE }, LIGNES)
  const ligne = csv.split('\r\n')[1]
  assert.ok(ligne.startsWith('"\'=EP Bastos";"Yaoundé";"Centre";"Mfoundi";"";"bilingue";"CE1 A";'), ligne)
  assert.ok(!csv.includes('undefined') && !csv.includes('null'))
})

test('listAllClasses : école de la classe, ou null', async () => {
  const { ctx } = fauxCtx({ docs: { 'classes/c1': { name: 'A', school: ECOLE, createdAt: ms(2) }, 'classes/c2': { name: 'B', createdAt: ms(1) } } })
  assert.deepEqual((await listAllClasses(ctx)).map(c => c.school), [ECOLE, null])
})

