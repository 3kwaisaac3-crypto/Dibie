// Statistiques de l'espace Admin (écoles, classes, élèves actifs ; plan
// docs/superpowers/plans/2026-12-07-statistiques-admin.md). Calcul pur, à partir
// de données déjà en ligne : les classes avec leur école, et le résumé `stats`
// de chaque élève. Aucun nom d'élève ne ressort.
const JOUR_MS = 24 * 60 * 60 * 1000

// Forme comparable d'un texte : sans accents, sans casse, espaces et
// ponctuation réduits (« ép.  BASTOS » = « EP Bastos »)
const normaliser = (texte) => String(texte ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Identité d'une école : nom et ville normalisés ; null si la classe n'a pas d'école
export function schoolKey(school) {
  if (!school) return null
  return `${normaliser(school.name)}|${normaliser(school.town)}`
}

const nombreDeParties = (stats) => (Number.isInteger(stats?.games) && stats.games >= 0 ? stats.games : 0)

function estActif(stats, debut) {
  const t = Date.parse(stats?.lastDate)
  return !Number.isNaN(t) && t >= debut
}

const vide = () => ({ schools: new Set(), classes: 0, students: 0, activeStudents: 0, games: 0 })

function ajouter(groupe, cle, eleves) {
  groupe.classes++
  groupe.students += eleves.students
  groupe.activeStudents += eleves.active
  groupe.games += eleves.games
  if (cle) groupe.schools.add(cle)
}

const comparer = (a, b) =>
  b.students - a.students ||
  (a.name === null) - (b.name === null) ||
  String(a.name).localeCompare(String(b.name), 'fr', { sensitivity: 'base' })

const versListe = (groupes) => [...groupes].map(([name, g]) => ({
  name, schools: g.schools.size, classes: g.classes, students: g.students, activeStudents: g.activeStudents, games: g.games
})).sort(comparer)

export function computeAdminStats(classes, studentsByClass, now = new Date(), { activeDays = 7 } = {}) {
  const debut = now.getTime() - activeDays * JOUR_MS
  const regions = new Map()
  const types = new Map()
  const ecoles = new Map()
  const totaux = { schools: 0, classes: 0, students: 0, activeStudents: 0, games: 0, classesWithoutSchool: 0 }

  for (const classe of classes) {
    const liste = studentsByClass[classe.id] ?? []
    const eleves = {
      students: liste.length,
      active: liste.filter(e => estActif(e.stats, debut)).length,
      games: liste.reduce((somme, e) => somme + nombreDeParties(e.stats), 0)
    }
    const cle = schoolKey(classe.school)
    const region = classe.school?.region ?? null
    const type = classe.school?.type ?? null

    totaux.classes++
    totaux.students += eleves.students
    totaux.activeStudents += eleves.active
    totaux.games += eleves.games
    if (!cle) totaux.classesWithoutSchool++

    ajouter(regions.get(region) ?? regions.set(region, vide()).get(region), cle, eleves)
    ajouter(types.get(type) ?? types.set(type, vide()).get(type), cle, eleves)
    if (cle) {
      const e = ecoles.get(cle) ?? ecoles.set(cle, { ...vide(), name: classe.school.name, town: classe.school.town, region, type }).get(cle)
      ajouter(e, cle, eleves)
    }
  }
  totaux.schools = ecoles.size

  const bySchool = [...ecoles].map(([key, e]) => ({
    key, name: e.name, town: e.town, region: e.region, type: e.type,
    classes: e.classes, students: e.students, activeStudents: e.activeStudents, games: e.games
  })).sort(comparer)

  return { totals: totaux, byRegion: versListe(regions), byType: versListe(types), bySchool }
}
