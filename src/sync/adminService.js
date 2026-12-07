// Vue admin en lecture seule (sauvegarde en ligne, lot 3 ; spec §5.6) : toutes
// les classes, les scores d'une classe, export CSV. Le compte doit avoir son
// document `admins/{uid}` (créé à la main dans la console) : sinon les règles
// refusent (permission-denied). Aucune écriture ici.
import { NETWORK_TIMEOUT_MS, withTimeout, millis } from './teacherService.js'
import { listStudents } from './classService.js'
import { toCsv } from './csv.js'
import { computeAdminStats } from './adminStats.js'
import { cleanLicense, licenseId, licenseState, schoolsWithLicences } from './license.js'

export async function listAllClasses(ctx, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const snap = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'classes')), timeoutMs)
  return snap.docs
    .map(d => {
      const v = d.data()
      return {
        id: d.id, name: v.name, level: v.level, subsystem: v.subsystem, className: v.className ?? null,
        teacherUid: v.teacherUid, code: v.code, school: v.school ?? null, createdAt: v.createdAt ?? null
      }
    })
    .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
}

// Élèves d'une classe et leurs scores (une lecture de scores par élève)
export async function listClassScores(ctx, classId, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const eleves = await listStudents(ctx, classId, { timeoutMs })
  return Promise.all(eleves.map(async (student) => {
    const snap = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'classes', classId, 'students', student.id, 'scores')), timeoutMs)
    return { student, scores: snap.docs.map(d => d.data()) }
  }))
}

const ENTETE = ['École', 'Ville', 'Région', 'Département', 'Arrondissement', 'Type d\'école', 'Classe', 'Code de classe', 'Pseudonyme', 'Niveau de l\'élève', 'Classe de l\'élève', 'Jeu', 'Score', 'Niveau du score', 'Date']

// Un score par ligne. Jamais de code enfant ni d'identifiant d'appareil.
export function scoresToCsv(classe, lignes) {
  // Classe sans école (créée avant qu'elle soit demandée) : colonnes vides
  const e = classe.school ?? {}
  const ecole = [e.name, e.town, e.region, e.department, e.district, e.type]
  const rows = lignes.flatMap(({ student, scores }) => scores.map(s => [
    ...ecole, classe.name, classe.code, student.pseudonym, student.level, student.class,
    s.gameType, s.score, s.niveau, s.date
  ]))
  return toCsv(ENTETE, rows)
}

// Statistiques de toutes les classes : les classes, puis les élèves de chacune
// (un document par élève, avec son résumé). Une lecture en échec fait échouer
// l'ensemble avec son code.
export async function loadAdminStats(ctx, now = new Date(), { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const classes = await listAllClasses(ctx, { timeoutMs })
  const listes = await Promise.all(classes.map(c => listStudents(ctx, c.id, { timeoutMs })))
  const parClasse = Object.fromEntries(classes.map((c, i) => [c.id, listes[i]]))
  return computeAdminStats(classes, parClasse, now)
}

// Licences de toutes les écoles : un objet { identifiant d'école: licence }
export async function listLicenses(ctx, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const snap = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'licenses')), timeoutMs)
  return Object.fromEntries(snap.docs.map(d => [d.id, d.data()]))
}

// Enregistre la licence d'une école (school : { key, name, town }, de bySchool).
// Saisie invalide : invalid-license avant tout envoi.
export async function saveLicense(ctx, school, input, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const propre = cleanLicense(input)
  await withTimeout(fb.setDoc(fb.doc(db, 'licenses', licenseId(school.key)), {
    ...propre, schoolName: school.name, town: school.town, updatedAt: fb.serverTimestamp()
  }), timeoutMs)
}

const ENTETE_ECOLES = ['École', 'Ville', 'Région', 'Type d\'école', 'Classes', 'Élèves', 'Élèves actifs (7 jours)', 'Parties', 'Abonnement', 'Début', 'Fin', 'Note']
const ETATS_CSV = { none: 'Non défini', pilot: 'Pilote', active: 'Actif', expiring: 'Expire bientôt', expired: 'Expiré', suspended: 'Suspendu' }

// Une ligne par école, avec son abonnement. Aucun nom d'élève ni code enfant.
export const schoolsToCsv = (stats, licenses = {}, now = new Date()) => toCsv(ENTETE_ECOLES, schoolsWithLicences(stats.bySchool, licenses).map(e => {
  const licence = licenses[licenseId(e.key)] ?? null
  return [
    e.name, e.town, e.region, e.type, e.classes, e.students, e.activeStudents, e.games,
    ETATS_CSV[licenseState(licence, now).state], licence?.startDate, licence?.endDate, licence?.note
  ]
}))

