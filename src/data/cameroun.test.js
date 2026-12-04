// Subdivisions du Cameroun pour la saisie de l'école.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGIONS, departmentsOf, districtsOf } from './cameroun.js'

const departements = () => REGIONS.flatMap(r => r.departments)
const arrondissements = () => departements().flatMap(d => d.districts)

test('cameroun : 10 régions, 58 départements, 360 arrondissements', () => {
  assert.equal(REGIONS.length, 10)
  assert.equal(departements().length, 58)
  assert.equal(arrondissements().length, 360)
})

test('cameroun : aucun nom vide, en double dans un département, ou tout en majuscules ; longueurs acceptées par les règles', () => {
  for (const r of REGIONS) assert.ok(r.name.length <= 40)
  for (const d of departements()) {
    assert.ok(d.name.length > 0 && d.name.length <= 60)
    assert.equal(new Set(d.districts).size, d.districts.length, d.name)
    for (const a of d.districts) {
      assert.ok(a.length > 0 && a.length <= 60, a)
      assert.ok(a !== a.toUpperCase(), `en majuscules : ${a}`)
    }
  }
})

test('cameroun : Mfoundi a 7 arrondissements, Wouri 6 ; départements d\'une région', () => {
  assert.equal(districtsOf('Centre', 'Mfoundi').length, 7)
  assert.ok(districtsOf('Centre', 'Mfoundi').includes('Yaoundé 1er'))
  assert.equal(districtsOf('Littoral', 'Wouri').length, 6)
  assert.deepEqual(departmentsOf('Littoral'), ['Moungo', 'Nkam', 'Sanaga-Maritime', 'Wouri'])
  assert.deepEqual(departmentsOf('Inconnue'), [])
  assert.deepEqual(districtsOf('Centre', 'Wouri'), [])
})
