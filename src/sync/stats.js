// Résumé d'un élève, calculé par son téléphone et envoyé avec ses scores
// (sauvegarde en ligne, lot 3) : le tableau de bord lit ce seul document au lieu
// de tous les scores (quota gratuit).

// Un score que les règles refuseraient toujours (valeur absente ou illisible)
// est écarté : il ne doit pas bloquer les suivants
export const estEnvoyable = (s) =>
  typeof s.gameType === 'string' && s.gameType.length > 0 && s.gameType.length <= 40 &&
  typeof s.score === 'number' && Number.isFinite(s.score) && s.score >= 0 && s.score <= 100000 &&
  typeof s.date === 'string' && s.date.length <= 40

// { points, games, lastGame, lastDate, byGame: { [jeu]: { games, points, best } } }
// Entiers partout (les règles l'exigent) ; liste vide : zéros et null
export function computeStats(scores) {
  const valides = scores.filter(s => s && estEnvoyable(s))
  const byGame = {}
  let total = 0
  let dernier = null
  for (const s of valides) {
    const jeu = byGame[s.gameType] ?? (byGame[s.gameType] = { games: 0, points: 0, best: 0 })
    jeu.games++
    jeu.points += s.score
    jeu.best = Math.max(jeu.best, s.score)
    total += s.score
    if (!dernier || s.date > dernier.date) dernier = s
  }
  for (const jeu of Object.values(byGame)) { jeu.points = Math.round(jeu.points); jeu.best = Math.round(jeu.best) }
  return {
    points: Math.round(total),
    games: valides.length,
    lastGame: dernier?.gameType ?? null,
    lastDate: dernier?.date ?? null,
    byGame
  }
}
