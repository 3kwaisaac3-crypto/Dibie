// Évolution d'un enfant sur 4 semaines (sauvegarde en ligne, lot 4).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weeklyProgress } from './progression.js'

const NOW = new Date('2026-12-28T12:00:00.000Z')
const s = (date, score) => ({ date, score })

test('weeklyProgress : 4 semaines de 7 jours finissant maintenant, de la plus ancienne à la plus récente', () => {
  const r = weeklyProgress([
    s('2026-12-28T10:00:00.000Z', 10),
    s('2026-12-22T10:00:00.000Z', 20),
    s('2026-12-15T10:00:00.000Z', 5),
    s('2026-12-01T10:00:00.000Z', 7),
    s('2026-11-29T10:00:00.000Z', 100)
  ], NOW)
  assert.deepEqual(r.map(w => [w.start, w.games, w.points]), [
    ['2026-11-30', 1, 7],
    ['2026-12-07', 0, 0],
    ['2026-12-14', 1, 5],
    ['2026-12-21', 2, 30]
  ])
})

test('weeklyProgress : aucun score → 4 semaines à zéro ; dates illisibles et scores absents ignorés', () => {
  assert.deepEqual(weeklyProgress([], NOW).map(w => [w.games, w.points]), [[0, 0], [0, 0], [0, 0], [0, 0]])
  assert.deepEqual(weeklyProgress([s('hier', 5), s(undefined, 5), s('2026-12-27T00:00:00.000Z', undefined)], NOW).at(-1), { start: '2026-12-21', games: 1, points: 0 })
})
