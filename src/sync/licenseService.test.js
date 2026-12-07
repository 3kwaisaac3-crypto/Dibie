// Lecture et enregistrement des licences, export CSV (plan
// docs/superpowers/plans/2026-12-07-gestion-des-licences.md, tâche 2).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listLicenses, saveLicense, schoolsToCsv } from './adminService.js'
import { describeCloudError } from './teacherService.js'

const NOW = new Date('2026-12-10T12:00:00.000Z')

function fauxCtx({ docs = {}, echecEcriture = null } = {}) {
  const ecrits = []
  const fb = {
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    doc: (db, ...segments) => ({ chemin: segments.join('/') }),
    serverTimestamp: () => 'SERVER_TIME',
    getDocsFromServer: async (ref) => {
      const prefixe = ref.chemin + '/'
      return { docs: Object.keys(docs).filter(c => c.startsWith(prefixe)).map(c => ({ id: c.slice(prefixe.length), data: () => docs[c] })) }
    },
    setDoc: async (ref, data) => { if (echecEcriture) throw echecEcriture; ecrits.push({ chemin: ref.chemin, data }) }
  }
  return { ctx: { auth: {}, db: {}, fb }, ecrits }
}

const ECOLE = { key: 'ep bastos|yaounde', name: 'EP Bastos', town: 'Yaoundé' }

test('listLicenses : un objet par identifiant d\'école', async () => {
  const { ctx } = fauxCtx({ docs: { 'licenses/ep-bastos--yaounde': { status: 'actif' }, 'licenses/autre--douala': { status: 'pilote' } } })
  const r = await listLicenses(ctx)
  assert.deepEqual(Object.keys(r).sort(), ['autre--douala', 'ep-bastos--yaounde'])
  assert.equal(r['ep-bastos--yaounde'].status, 'actif')
  assert.deepEqual(await listLicenses(fauxCtx().ctx), {})
})

test('saveLicense : écrit les 7 champs au chemin de l\'école, heure du serveur', async () => {
  const { ctx, ecrits } = fauxCtx()
  await saveLicense(ctx, ECOLE, { status: 'actif', startDate: '2026-09-01', endDate: '2027-08-31', note: ' 120 USD ' })
  assert.deepEqual(ecrits, [{
    chemin: 'licenses/ep-bastos--yaounde',
    data: { status: 'actif', startDate: '2026-09-01', endDate: '2027-08-31', note: '120 USD', schoolName: 'EP Bastos', town: 'Yaoundé', updatedAt: 'SERVER_TIME' }
  }])
})

test('saveLicense : saisie invalide → invalid-license avant tout envoi ; refus du serveur remonté', async () => {
  const { ctx, ecrits } = fauxCtx()
  await assert.rejects(saveLicense(ctx, ECOLE, { status: 'actif', endDate: '2026-02-31' }), e => e.code === 'invalid-license')
  await assert.rejects(saveLicense(ctx, ECOLE, { status: 'gratuit' }), e => e.code === 'invalid-license')
  assert.equal(ecrits.length, 0)
  const refus = Object.assign(new Error('x'), { code: 'permission-denied' })
  await assert.rejects(saveLicense(fauxCtx({ echecEcriture: refus }).ctx, ECOLE, { status: 'pilote' }), e => e.code === 'permission-denied')
})

const STATS = {
  bySchool: [
    { key: 'ep bastos|yaounde', name: 'EP Bastos', town: 'Yaoundé', region: 'Centre', type: 'bilingue', classes: 2, students: 3, activeStudents: 1, games: 8 },
    { key: 'lycee|douala', name: '=cmd', town: 'Douala', region: 'Littoral', type: 'anglophone', classes: 1, students: 0, activeStudents: 0, games: 0 }
  ]
}

test('schoolsToCsv : colonnes de l\'abonnement ; état calculé ; sans licence « Non défini » et colonnes vides ; note « =x » neutralisée', () => {
  const licences = { 'ep-bastos--yaounde': { status: 'actif', startDate: '2026-09-01', endDate: '2026-12-20', note: '=SOMME(A1)' } }
  const csv = schoolsToCsv(STATS, licences, NOW)
  const [entete, ...lignes] = csv.replace('﻿', '').split('\r\n')
  assert.equal(entete, '"École";"Ville";"Région";"Type d\'école";"Classes";"Élèves";"Élèves actifs (7 jours)";"Parties";"Abonnement";"Début";"Fin";"Note"')
  assert.equal(lignes[0], '"EP Bastos";"Yaoundé";"Centre";"bilingue";"2";"3";"1";"8";"Expire bientôt";"2026-09-01";"2026-12-20";"\'=SOMME(A1)"')
  assert.equal(lignes[1], '"\'=cmd";"Douala";"Littoral";"anglophone";"1";"0";"0";"0";"Non défini";"";"";""')
})

test('schoolsToCsv : sans le paramètre des licences, toutes les écoles « Non défini »', () => {
  const csv = schoolsToCsv(STATS)
  assert.equal((csv.match(/"Non défini"/g) ?? []).length, 2)
})

test('message : licence invalide', () => {
  assert.match(describeCloudError({ code: 'invalid-license' }).fr, /abonnement/i)
  assert.match(describeCloudError({ code: 'invalid-license' }).en, /subscription/i)
})

test('schoolsToCsv : une école ajoutée à la main (abonnement, aucune classe) a sa ligne, à zéro', () => {
  const csv = schoolsToCsv(STATS, { 'college-vogt--yaounde': { status: 'pilote', startDate: null, endDate: null, note: '', schoolName: 'Collège Vogt', town: 'Yaoundé' } }, NOW)
  assert.ok(csv.includes('"Collège Vogt";"Yaoundé";"";"";"0";"0";"0";"0";"Pilote";"";"";""'), csv)
})
