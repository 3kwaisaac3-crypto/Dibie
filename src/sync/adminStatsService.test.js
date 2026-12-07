// Lecture des statistiques de l'espace Admin et export CSV (plan
// docs/superpowers/plans/2026-12-07-statistiques-admin.md, tâche 2).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadAdminStats, schoolsToCsv } from './adminService.js'

const NOW = new Date('2026-12-10T12:00:00.000Z')
const RECENT = '2026-12-09T10:00:00.000Z'
const ms = (n) => ({ toMillis: () => n })
const ECOLE = { name: 'EP Bastos', town: 'Yaoundé', region: 'Centre', department: 'Mfoundi', district: null, type: 'bilingue' }

// Faux Firestore : documents par chemin ; refus : chemin dont la lecture est refusée
function fauxCtx({ docs, refus = null } = {}) {
  const lectures = []
  const fb = {
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    getDocsFromServer: async (ref) => {
      lectures.push(ref.chemin)
      if (refus && ref.chemin.includes(refus)) throw Object.assign(new Error('refus'), { code: 'permission-denied' })
      const prefixe = ref.chemin + '/'
      return { docs: Object.keys(docs).filter(c => c.startsWith(prefixe) && !c.slice(prefixe.length).includes('/')).map(c => ({ id: c.split('/').at(-1), data: () => docs[c] })) }
    }
  }
  return { ctx: { auth: {}, db: {}, fb }, lectures }
}
const DOCS = () => ({
  'classes/c1': { name: 'CE1 A', school: ECOLE, createdAt: ms(2) },
  'classes/c2': { name: 'CE2 B', createdAt: ms(1) },
  'classes/c1/students/s1': { pseudonym: 'Awa', stats: { games: 4, lastDate: RECENT } },
  'classes/c1/students/s2': { pseudonym: 'Béa' },
  'classes/c2/students/s3': { pseudonym: 'Zoé', stats: { games: 1, lastDate: '2026-01-01T00:00:00.000Z' } }
})

test('loadAdminStats : lit les classes puis les élèves de chaque classe, et calcule', async () => {
  const { ctx, lectures } = fauxCtx({ docs: DOCS() })
  const s = await loadAdminStats(ctx, NOW)
  assert.deepEqual(lectures.sort(), ['classes', 'classes/c1/students', 'classes/c2/students'])
  assert.deepEqual(s.totals, { schools: 1, classes: 2, students: 3, activeStudents: 1, games: 5, classesWithoutSchool: 1 })
})

test('loadAdminStats : aucune classe → zéros, une seule lecture', async () => {
  const { ctx, lectures } = fauxCtx({ docs: {} })
  const s = await loadAdminStats(ctx, NOW)
  assert.equal(s.totals.classes, 0)
  assert.deepEqual(lectures, ['classes'])
})

test('loadAdminStats : permission-denied remonté tel quel (compte non admin ou élèves illisibles)', async () => {
  await assert.rejects(loadAdminStats(fauxCtx({ docs: DOCS(), refus: 'classes/c2/students' }).ctx, NOW), e => e.code === 'permission-denied')
  await assert.rejects(loadAdminStats(fauxCtx({ docs: DOCS(), refus: 'classes' }).ctx, NOW), e => e.code === 'permission-denied')
})

test('schoolsToCsv : une ligne par école, colonnes attendues, école « =x » neutralisée, aucun nom d\'élève', async () => {
  const docs = DOCS()
  docs['classes/c3'] = { name: 'CM1', school: { ...ECOLE, name: '=cmd', town: 'Douala', region: 'Littoral', type: 'anglophone' }, createdAt: ms(3) }
  const csv = schoolsToCsv(await loadAdminStats(fauxCtx({ docs }).ctx, NOW))
  const [entete, ...lignes] = csv.replace('﻿', '').split('\r\n')
  assert.equal(entete, '"École";"Ville";"Région";"Type d\'école";"Classes";"Élèves";"Élèves actifs (7 jours)";"Parties";"Abonnement";"Début";"Fin";"Note"')
  assert.equal(lignes.length, 2)
  assert.ok(lignes.some(l => l.startsWith('"EP Bastos";"Yaoundé";"Centre";"bilingue";"1";"2";')))
  assert.ok(lignes.some(l => l.startsWith('"\'=cmd";"Douala";"Littoral";"anglophone";"1";"0";"0";"0";"Non défini";"";"";""')))
  for (const nom of ['Awa', 'Béa', 'Zoé']) assert.ok(!csv.includes(nom))
})

test('schoolsToCsv : aucune école → seulement l\'en-tête', () => {
  const csv = schoolsToCsv({ bySchool: [] })
  assert.equal(csv.split('\r\n').length, 1)
})
