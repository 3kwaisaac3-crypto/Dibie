// Saisie de l'école d'une classe : nettoyage et validation.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanSchool, SCHOOL_TYPES } from './school.js'

const ECOLE = { name: 'EP Bastos', town: 'Yaoundé', region: 'Centre', department: 'Mfoundi', district: 'Yaoundé 1er', type: 'bilingue' }

test('cleanSchool : réduit les espaces, coupe les textes trop longs', () => {
  const r = cleanSchool({ ...ECOLE, name: '  EP   Bastos  ', town: 'x'.repeat(80) })
  assert.equal(r.name, 'EP Bastos')
  assert.equal(r.town.length, 60)
  assert.equal(cleanSchool({ ...ECOLE, name: 'n'.repeat(100) }).name.length, 80)
  assert.deepEqual(Object.keys(cleanSchool({ ...ECOLE, enPlus: 'x' })).sort(), ['department', 'district', 'name', 'region', 'town', 'type'])
})

test('cleanSchool : arrondissement vide ou « absent » → null', () => {
  assert.equal(cleanSchool({ ...ECOLE, district: '' }).district, null)
  assert.equal(cleanSchool({ ...ECOLE, district: 'absent' }).district, null)
  assert.equal(cleanSchool({ ...ECOLE, district: null }).district, null)
})

test('cleanSchool : refuse nom fait d\'espaces, ville vide, localisation incohérente, type inconnu', () => {
  const cas = {
    nom: { name: '   ' },
    ville: { town: '' },
    region: { region: 'Inconnue' },
    departement: { department: 'Wouri' },
    arrondissement: { district: 'Douala 1er' },
    type: { type: 'autre' }
  }
  for (const [nom, change] of Object.entries(cas)) {
    assert.throws(() => cleanSchool({ ...ECOLE, ...change }), e => e.code === 'invalid-school', nom)
  }
  assert.throws(() => cleanSchool(null), e => e.code === 'invalid-school')
})

test('SCHOOL_TYPES : les trois types', () => {
  assert.deepEqual(SCHOOL_TYPES, ['francophone', 'anglophone', 'bilingue'])
})
