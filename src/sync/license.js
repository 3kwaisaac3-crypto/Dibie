// Licences par école (espace Admin ; plan
// docs/superpowers/plans/2026-12-07-gestion-des-licences.md). Suivi seulement :
// rien ne se bloque, une école expirée ou suspendue continue de fonctionner.
import { schoolKey } from './adminStats.js'

export const LICENSE_STATUSES = ['pilote', 'actif', 'suspendu']
const NOTE_MAX = 200
const NOM_ECOLE_MAX = 80
const VILLE_MAX = 60
const EXPIRE_BIENTOT_JOURS = 30
const JOUR_MS = 24 * 60 * 60 * 1000

const refus = () => Object.assign(new Error('Licence invalide'), { code: 'invalid-license' })

// Identifiant du document : l'identité de l'école (adminStats.schoolKey) avec
// espaces → tirets et barre → deux tirets (règles : [a-z0-9-], 200 signes au plus)
export const licenseId = (schoolKey) => schoolKey.replace(/ /g, '-').replace('|', '--')

// Jour AAAA-MM-JJ qui existe vraiment au calendrier (pas « 2026-02-31 »), en
// nombre de jours depuis 1970 ; null si la date est vide ou impossible
function jourCalendrier(texte) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte ?? '')
  if (!m) return null
  const [annee, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = Date.UTC(annee, mois - 1, jour)
  const d = new Date(t)
  const existe = d.getUTCFullYear() === annee && d.getUTCMonth() === mois - 1 && d.getUTCDate() === jour
  return existe ? t / JOUR_MS : null
}

function dateSaisie(valeur) {
  if (valeur === undefined || valeur === null || valeur === '') return null
  if (jourCalendrier(valeur) === null) throw refus()
  return valeur
}

// Saisie de l'admin → ce qui s'écrit en ligne (mêmes limites que les règles)
export function cleanLicense(input) {
  if (!input || !LICENSE_STATUSES.includes(input.status)) throw refus()
  const startDate = dateSaisie(input.startDate)
  const endDate = dateSaisie(input.endDate)
  if (startDate && endDate && jourCalendrier(endDate) < jourCalendrier(startDate)) throw refus()
  const note = String(input.note ?? '').trim()
  if (note.length > NOTE_MAX) throw refus()
  return { status: input.status, startDate, endDate, note }
}

// École saisie à la main par l'admin (aucune classe encore en ligne) : nom et
// ville rognés, mêmes limites que les règles ; la clé doit contenir au moins
// une lettre ou un chiffre dans le nom et la ville
export function cleanNewSchool(input) {
  const name = String(input?.name ?? '').trim()
  const town = String(input?.town ?? '').trim()
  if (!name || !town || name.length > NOM_ECOLE_MAX || town.length > VILLE_MAX) throw refus()
  const key = schoolKey({ name, town })
  const [partNom, partVille] = key.split('|')
  if (!partNom || !partVille) throw refus()
  return { key, name, town }
}

// Les écoles du tableau (bySchool) plus, à zéro, celles qui ont un abonnement
// mais aucune classe en ligne (ajoutées à la main)
export function schoolsWithLicences(bySchool, licences) {
  const connues = new Set(bySchool.map(e => licenseId(e.key)))
  const ajoutees = []
  for (const [id, l] of Object.entries(licences ?? {})) {
    if (connues.has(id) || !l?.schoolName || !l?.town) continue
    const key = schoolKey({ name: l.schoolName, town: l.town })
    if (licenseId(key) !== id) continue
    connues.add(id)
    ajoutees.push({ key, name: l.schoolName, town: l.town, region: null, type: null, classes: 0, students: 0, activeStudents: 0, games: 0 })
  }
  ajoutees.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  return ajoutees.length ? [...bySchool, ...ajoutees] : bySchool
}

// État affiché : none (pas de fiche), suspended, expired (fin dépassée),
// expiring (fin dans 30 jours ou moins), pilot, active ; daysLeft = jours
// restants (négatif si dépassée), null sans date de fin lisible
export function licenseState(license, today = new Date()) {
  if (!license) return { state: 'none', daysLeft: null }
  if (license.status === 'suspendu') return { state: 'suspended', daysLeft: null }
  const fin = jourCalendrier(license.endDate)
  // Jour du calendrier local (et non UTC) : la fin « 2026-12-09 » est dépassée dès minuit au Cameroun
  const ce_jour = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / JOUR_MS
  const daysLeft = fin === null ? null : fin - ce_jour
  if (daysLeft !== null && daysLeft < 0) return { state: 'expired', daysLeft }
  if (daysLeft !== null && daysLeft <= EXPIRE_BIENTOT_JOURS) return { state: 'expiring', daysLeft }
  return { state: license.status === 'pilote' ? 'pilot' : 'active', daysLeft }
}
