// Licences par école (espace Admin ; plan
// docs/superpowers/plans/2026-12-07-gestion-des-licences.md). Suivi seulement :
// rien ne se bloque, une école expirée ou suspendue continue de fonctionner.
export const LICENSE_STATUSES = ['pilote', 'actif', 'suspendu']
const NOTE_MAX = 200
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
