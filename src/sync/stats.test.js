// Résumé de l'élève envoyé avec ses scores (sauvegarde en ligne, lot 3).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeStats, estEnvoyable } from './stats.js'

const s = (id, gameType, score, date, extra = {}) => ({ id, userId: 'p1', gameType, score, niveau: 'CE1-CE2', date, ...extra })

test('computeStats : 3 scores de 2 jeux → totaux, dernier jeu, détail par jeu', () => {
  const r = computeStats([
    s('a', 'quiz', 30, '2026-12-01T10:00:00.000Z'),
    s('c', 'anagram', 10, '2026-12-03T10:00:00.000Z'),
    s('b', 'quiz', 20, '2026-12-02T10:00:00.000Z')
  ])
  assert.deepEqual(r, {
    points: 60, games: 3, lastGame: 'anagram', lastDate: '2026-12-03T10:00:00.000Z',
    byGame: { quiz: { games: 2, points: 50, best: 30 }, anagram: { games: 1, points: 10, best: 10 } }
  })
})

test('computeStats : liste vide → zéros et null', () => {
  assert.deepEqual(computeStats([]), { points: 0, games: 0, lastGame: null, lastDate: null, byGame: {} })
})

test('computeStats : un score invalide est ignoré, les points restent entiers', () => {
  const r = computeStats([s('a', 'quiz', 10.4, '2026-12-01'), s('b', 'quiz', 10.4, '2026-12-02'), s('c', 'quiz', null, '2026-12-03'), s('d', '', 5, '2026-12-04')])
  assert.equal(r.games, 2)
  assert.equal(r.points, 21)
  assert.ok(Number.isInteger(r.points) && Number.isInteger(r.byGame.quiz.points) && Number.isInteger(r.byGame.quiz.best))
})

test('estEnvoyable : score null, date absente, sans type refusés', () => {
  assert.equal(estEnvoyable(s('a', 'quiz', 1, 'd')), true)
  assert.equal(estEnvoyable(s('a', 'quiz', null, 'd')), false)
  assert.equal(estEnvoyable({ ...s('a', 'quiz', 1, 'd'), date: undefined }), false)
  assert.equal(estEnvoyable(s('a', '', 1, 'd')), false)
})
