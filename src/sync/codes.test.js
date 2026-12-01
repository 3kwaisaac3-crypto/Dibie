// Codes de classe et codes enfant (sauvegarde en ligne ; spec §5.2)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CODE_ALPHABET, CLASS_CODE_LENGTH, CHILD_CODE_LENGTH, generateCode, normalizeCode, isValidCode } from './codes.js'

// Tirage reproductible pour les tests
const suite = (valeurs) => { let i = 0; return () => valeurs[i++ % valeurs.length] }

test('alphabet : 31 signes, sans 0, O, 1, I ni L', () => {
  assert.equal(CODE_ALPHABET.length, 31)
  for (const c of '0O1IL') assert.ok(!CODE_ALPHABET.includes(c), c)
  assert.equal(new Set(CODE_ALPHABET).size, 31)
  assert.equal(CLASS_CODE_LENGTH, 6)
  assert.equal(CHILD_CODE_LENGTH, 8)
})

test('generateCode : bonne longueur, seulement des signes de l\'alphabet', () => {
  for (const longueur of [CLASS_CODE_LENGTH, CHILD_CODE_LENGTH]) {
    for (let n = 0; n < 200; n++) {
      const code = generateCode(longueur)
      assert.equal(code.length, longueur)
      assert.ok([...code].every(c => CODE_ALPHABET.includes(c)), code)
    }
  }
})

test('generateCode : même tirage, même code ; bornes du tirage', () => {
  assert.equal(generateCode(6, suite([0.5])), generateCode(6, suite([0.5])))
  assert.equal(generateCode(3, suite([0])), 'AAA')
  assert.equal(generateCode(3, suite([0.999999])), '999')
})

test('normalizeCode : majuscules, sans espaces ni tirets', () => {
  assert.equal(normalizeCode(' k7m-2px '), 'K7M2PX')
  assert.equal(normalizeCode('k7m 2px'), 'K7M2PX')
  assert.equal(normalizeCode(''), '')
  assert.equal(normalizeCode(undefined), '')
})

test('isValidCode : longueur et alphabet', () => {
  assert.equal(isValidCode('K7M2PX', 6), true)
  assert.equal(isValidCode('K7M2P0', 6), false, '0 interdit')
  assert.equal(isValidCode('K7M2PO', 6), false, 'O interdit')
  assert.equal(isValidCode('K7M2P', 6), false, 'trop court')
  assert.equal(isValidCode('K7M2PXAB', 8), true)
  assert.equal(isValidCode('k7m2px', 6), false, 'non normalisé')
})
