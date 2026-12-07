// Licences par école : nettoyage de la saisie et état calculé (espace Admin).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LICENSE_STATUSES, licenseId, cleanLicense, licenseState, cleanNewSchool, schoolsWithLicences } from './license.js'
import { schoolKey } from './adminStats.js'

const AUJOURDHUI = new Date('2026-12-10T12:00:00.000Z')
const licence = (status, endDate = null) => ({ status, startDate: '2026-09-01', endDate })

test('LICENSE_STATUSES : pilote, actif, suspendu', () => {
  assert.deepEqual(LICENSE_STATUSES, ['pilote', 'actif', 'suspendu'])
})

test('licenseId : espaces → tirets, barre → deux tirets ; des écritures voisines donnent le même identifiant ; toujours accepté par les règles', () => {
  const id = licenseId(schoolKey({ name: 'École  Publique de Bastos', town: 'Yaoundé' }))
  assert.equal(id, 'ecole-publique-de-bastos--yaounde')
  assert.equal(id, licenseId(schoolKey({ name: 'ecole publique de BASTOS.', town: ' yaounde ' })))
  const long = licenseId(schoolKey({ name: 'x'.repeat(80), town: 'y'.repeat(60) }))
  assert.match(long, /^[a-z0-9-]{1,200}$/)
  assert.match(licenseId(schoolKey({ name: 'École ?! (Nkolbisson)', town: 'Ngaoundéré' })), /^[a-z0-9-]{1,200}$/)
})

test('cleanLicense : saisie valide, dates vides → null, note rognée', () => {
  assert.deepEqual(cleanLicense({ status: 'actif', startDate: '2026-09-01', endDate: '2027-08-31', note: '  120 USD  ' }),
    { status: 'actif', startDate: '2026-09-01', endDate: '2027-08-31', note: '120 USD' })
  assert.deepEqual(cleanLicense({ status: 'pilote', startDate: '', endDate: undefined }),
    { status: 'pilote', startDate: null, endDate: null, note: '' })
})

test('cleanLicense : statut inconnu, dates impossibles ou mal formées, fin avant début, note de 201 signes → invalid-license', () => {
  const mauvais = [
    { status: 'gratuit' },
    { status: 'actif', endDate: '2026-02-31' },
    { status: 'actif', startDate: '2026-13-01' },
    { status: 'actif', endDate: '31/08/2027' },
    { status: 'actif', endDate: 'demain' },
    { status: 'actif', startDate: '2027-01-02', endDate: '2027-01-01' },
    { status: 'actif', note: 'x'.repeat(201) },
    null
  ]
  for (const saisie of mauvais) assert.throws(() => cleanLicense(saisie), e => e.code === 'invalid-license', JSON.stringify(saisie))
  assert.equal(cleanLicense({ status: 'actif', endDate: '2028-02-29' }).endDate, '2028-02-29')
  assert.throws(() => cleanLicense({ status: 'actif', endDate: '2027-02-29' }), e => e.code === 'invalid-license')
  assert.equal(cleanLicense({ status: 'actif', startDate: '2027-01-01', endDate: '2027-01-01' }).endDate, '2027-01-01')
})

test('licenseState : école sans licence → none', () => {
  assert.deepEqual(licenseState(null, AUJOURDHUI), { state: 'none', daysLeft: null })
  assert.deepEqual(licenseState(undefined, AUJOURDHUI), { state: 'none', daysLeft: null })
})

test('licenseState : actif qui expire demain, aujourd\'hui, hier, dans 30 et 31 jours, sans fin', () => {
  const etat = (fin) => licenseState(licence('actif', fin), AUJOURDHUI)
  assert.deepEqual(etat('2026-12-11'), { state: 'expiring', daysLeft: 1 })
  assert.deepEqual(etat('2026-12-10'), { state: 'expiring', daysLeft: 0 })
  assert.deepEqual(etat('2026-12-09'), { state: 'expired', daysLeft: -1 })
  assert.deepEqual(etat('2027-01-09'), { state: 'expiring', daysLeft: 30 })
  assert.deepEqual(etat('2027-01-10'), { state: 'active', daysLeft: 31 })
  assert.deepEqual(etat(null), { state: 'active', daysLeft: null })
})

test('licenseState : pilote, pilote expiré, suspendu (même avec une fin dépassée)', () => {
  assert.deepEqual(licenseState(licence('pilote'), AUJOURDHUI), { state: 'pilot', daysLeft: null })
  assert.equal(licenseState(licence('pilote', '2026-12-01'), AUJOURDHUI).state, 'expired')
  assert.equal(licenseState(licence('pilote', '2026-12-20'), AUJOURDHUI).state, 'expiring')
  assert.equal(licenseState(licence('suspendu', '2026-12-01'), AUJOURDHUI).state, 'suspended')
  assert.equal(licenseState(licence('suspendu'), AUJOURDHUI).state, 'suspended')
})

test("licenseState : le jour est le jour local, même juste après minuit (00 h 30 heure locale, fin la veille → expiré)", () => {
  const minuit = new Date(2026, 11, 10, 0, 30)
  assert.deepEqual(licenseState(licence('actif', '2026-12-09'), minuit), { state: 'expired', daysLeft: -1 })
  assert.deepEqual(licenseState(licence('actif', '2026-12-10'), minuit), { state: 'expiring', daysLeft: 0 })
  const soir = new Date(2026, 11, 10, 23, 30)
  assert.deepEqual(licenseState(licence('actif', '2026-12-10'), soir), { state: 'expiring', daysLeft: 0 })
})

test('licenseState : fin illisible (donnée altérée) → traitée comme sans date, jamais NaN', () => {
  const r = licenseState({ status: 'actif', endDate: 'bizarre' }, AUJOURDHUI)
  assert.deepEqual(r, { state: 'active', daysLeft: null })
})

test('cleanNewSchool : nom et ville rognés, clé de regroupement ; vide ou trop long → invalid-license', () => {
  assert.deepEqual(cleanNewSchool({ name: '  EP Bastos ', town: ' Yaoundé ' }), { key: schoolKey({ name: 'EP Bastos', town: 'Yaoundé' }), name: 'EP Bastos', town: 'Yaoundé' })
  const mauvais = [{ name: '', town: 'Yaoundé' }, { name: 'EP', town: '   ' }, { name: 'x'.repeat(81), town: 'Y' }, { name: 'EP', town: 'y'.repeat(61) }, { name: '?!', town: 'Yaoundé' }, null]
  for (const saisie of mauvais) assert.throws(() => cleanNewSchool(saisie), e => e.code === 'invalid-license', JSON.stringify(saisie))
})

test('schoolsWithLicences : ajoute à zéro les écoles qui ont un abonnement mais aucune classe, sans doublon', () => {
  const bySchool = [{ key: 'ep bastos|yaounde', name: 'EP Bastos', town: 'Yaoundé', region: 'Centre', type: 'bilingue', classes: 2, students: 3, activeStudents: 1, games: 8 }]
  const licences = {
    'ep-bastos--yaounde': { status: 'actif', schoolName: 'ep bastos', town: 'Yaoundé' },
    'college-vogt--yaounde': { status: 'pilote', schoolName: 'Collège Vogt', town: 'Yaoundé' }
  }
  const r = schoolsWithLicences(bySchool, licences)
  assert.equal(r.length, 2)
  assert.equal(r[0], bySchool[0])
  assert.deepEqual(r[1], { key: 'college vogt|yaounde', name: 'Collège Vogt', town: 'Yaoundé', region: null, type: null, classes: 0, students: 0, activeStudents: 0, games: 0 })
  assert.equal(licenseId(r[1].key), 'college-vogt--yaounde')
  assert.deepEqual(schoolsWithLicences([], {}), [])
  assert.deepEqual(schoolsWithLicences(bySchool, { 'bizarre': { status: 'actif' } }), bySchool)
})
