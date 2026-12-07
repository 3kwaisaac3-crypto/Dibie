// Statistiques de l'espace Admin (écoles, classes, élèves actifs).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeAdminStats, schoolKey } from './adminStats.js'

const NOW = new Date('2026-12-10T12:00:00.000Z')
const il_y_a = (ms) => new Date(NOW.getTime() - ms).toISOString()
const JOUR = 24 * 60 * 60 * 1000
const ecole = (name, town, region, type) => ({ name, town, region, department: 'D', district: null, type })
const classe = (id, school) => ({ id, name: id, school })
const eleve = (stats) => ({ pseudonym: 'x', stats })

const CLASSES = [
  classe('c1', ecole('EP Bastos', 'Yaoundé', 'Centre', 'bilingue')),
  classe('c2', ecole('ep  BASTOS', 'yaounde', 'Centre', 'bilingue')),
  classe('c3', ecole('École Nkolbisson', 'Yaoundé', 'Centre', 'francophone')),
  classe('c4', ecole('Lycée Bilingue', 'Douala', 'Littoral', 'anglophone')),
  classe('c5', null)
]
const ELEVES = {
  c1: [eleve({ games: 5, lastDate: il_y_a(JOUR) }), eleve(null)],
  c2: [eleve({ games: 3, lastDate: il_y_a(8 * JOUR) })],
  c3: [eleve({ games: 2, lastDate: il_y_a(6.9 * JOUR) }), eleve({ games: 'x', lastDate: 'hier' })],
  c4: [],
  c5: [eleve({ games: 1, lastDate: il_y_a(3600000) })]
}

test('schoolKey : sans accents, sans casse, espaces et ponctuation réduits ; école absente → null', () => {
  assert.equal(schoolKey(ecole('EP Bastos', 'Yaoundé')), schoolKey(ecole('  ép.  BASTOS ', 'yaounde')))
  assert.notEqual(schoolKey(ecole('EP Bastos', 'Yaoundé')), schoolKey(ecole('EP Bastos', 'Douala')))
  assert.equal(schoolKey(null), null)
})

test('totaux : 3 écoles (les deux « EP Bastos » n\'en font qu\'une), 5 classes, 6 élèves, 3 actifs, 11 parties, 1 classe sans école', () => {
  const { totals } = computeAdminStats(CLASSES, ELEVES, NOW)
  assert.deepEqual(totals, { schools: 3, classes: 5, students: 6, activeStudents: 3, games: 11, classesWithoutSchool: 1 })
})

test('par région : classe sans école sous « null », triés par élèves puis nom', () => {
  const { byRegion } = computeAdminStats(CLASSES, ELEVES, NOW)
  assert.deepEqual(byRegion, [
    { name: 'Centre', schools: 2, classes: 3, students: 5, activeStudents: 2, games: 10 },
    { name: null, schools: 0, classes: 1, students: 1, activeStudents: 1, games: 1 },
    { name: 'Littoral', schools: 1, classes: 1, students: 0, activeStudents: 0, games: 0 }
  ])
})

test('par type d\'école', () => {
  const { byType } = computeAdminStats(CLASSES, ELEVES, NOW)
  assert.deepEqual(byType.map(t => [t.name, t.schools, t.classes, t.students, t.activeStudents, t.games]), [
    ['bilingue', 1, 2, 3, 1, 8],
    ['francophone', 1, 1, 2, 1, 2],
    [null, 0, 1, 1, 1, 1],
    ['anglophone', 1, 1, 0, 0, 0]
  ])
})

test('par école : regroupées, nom de la première classe rencontrée, tri par élèves puis nom', () => {
  const { bySchool } = computeAdminStats(CLASSES, ELEVES, NOW)
  assert.deepEqual(bySchool.map(s => [s.name, s.town, s.region, s.type, s.classes, s.students, s.activeStudents, s.games]), [
    ['EP Bastos', 'Yaoundé', 'Centre', 'bilingue', 2, 3, 1, 8],
    ['École Nkolbisson', 'Yaoundé', 'Centre', 'francophone', 1, 2, 1, 2],
    ['Lycée Bilingue', 'Douala', 'Littoral', 'anglophone', 1, 0, 0, 0]
  ])
})

test('actif : exactement 7 jours compte, une seconde de plus non ; activeDays réglable', () => {
  const un = (lastDate) => computeAdminStats([CLASSES[0]], { c1: [eleve({ games: 1, lastDate })] }, NOW).totals.activeStudents
  assert.equal(un(il_y_a(7 * JOUR)), 1)
  assert.equal(un(il_y_a(7 * JOUR + 1000)), 0)
  assert.equal(computeAdminStats([CLASSES[0]], { c1: [eleve({ games: 1, lastDate: il_y_a(20 * JOUR) })] }, NOW, { activeDays: 30 }).totals.activeStudents, 1)
})

test('élève sans résumé, date illisible, parties invalides : jamais NaN, compté inactif', () => {
  const eleves = [eleve(null), eleve({}), eleve({ games: -3, lastDate: 'n\'importe quoi' }), eleve({ games: 2.5, lastDate: null }), eleve({ games: NaN, lastDate: undefined })]
  const { totals, bySchool } = computeAdminStats([CLASSES[0]], { c1: eleves }, NOW)
  assert.deepEqual([totals.students, totals.activeStudents, totals.games], [5, 0, 0])
  assert.ok(Object.values(bySchool[0]).every(v => !Number.isNaN(v)))
})

test('aucune classe, ou classe sans élève : zéros et tableaux vides', () => {
  const vide = computeAdminStats([], {}, NOW)
  assert.deepEqual(vide.totals, { schools: 0, classes: 0, students: 0, activeStudents: 0, games: 0, classesWithoutSchool: 0 })
  assert.deepEqual([vide.byRegion, vide.byType, vide.bySchool], [[], [], []])
  const sansEleve = computeAdminStats([CLASSES[0]], {}, NOW)
  assert.deepEqual([sansEleve.totals.classes, sansEleve.totals.students, sansEleve.totals.schools], [1, 0, 1])
})
