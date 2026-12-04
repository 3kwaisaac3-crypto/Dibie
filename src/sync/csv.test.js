// Export CSV (sauvegarde en ligne, lot 3) : jamais de formule exécutée dans un tableur.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { neutralizeCell, toCsv } from './csv.js'

test('neutralizeCell : =, +, -, @, tabulation, retour chariot reçoivent une apostrophe', () => {
  for (const v of ['=HYPERLINK("http://x","clic")', '+1', '-2', '@SUM(A1)', '\tx', '\rx']) {
    assert.equal(neutralizeCell(v), `'${v}`, JSON.stringify(v))
  }
})

test('neutralizeCell : un nombre, un texte ordinaire, null et undefined restent tels quels', () => {
  assert.equal(neutralizeCell(30), '30')
  assert.equal(neutralizeCell('Awa'), 'Awa')
  assert.equal(neutralizeCell('a=b'), 'a=b')
  assert.equal(neutralizeCell(null), '')
  assert.equal(neutralizeCell(undefined), '')
})

test('toCsv : BOM, séparateur « ; », champs entre guillemets doublés, fins de ligne \\r\\n', () => {
  const csv = toCsv(['Nom', 'Score'], [['Awa "la grande"', 30], ['x;y\nz', null]])
  assert.equal(csv[0], '\uFEFF')
  assert.equal(csv.slice(1), '"Nom";"Score"\r\n"Awa ""la grande""";"30"\r\n"x;y\nz";""')
})

test('toCsv : une formule dans une cellule ressort neutralisée dans le fichier', () => {
  const csv = toCsv(['Pseudonyme'], [['=cmd|calc'], ['+1'], ['-2'], ['@x']])
  assert.ok(csv.includes('"\'=cmd|calc"'))
  for (const f of ["'+1", "'-2", "'@x"]) assert.ok(csv.includes(`"${f}"`), f)
  assert.ok(!/"[=+\-@]/.test(csv.split('\r\n').slice(1).join('')))
})
