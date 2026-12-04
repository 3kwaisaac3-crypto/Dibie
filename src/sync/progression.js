// Évolution d'un enfant : parties et points des 4 dernières semaines (périodes
// de 7 jours finissant maintenant), de la plus ancienne à la plus récente
// (sauvegarde en ligne, lot 4).
const SEMAINE_MS = 7 * 24 * 60 * 60 * 1000
const SEMAINES = 4

export function weeklyProgress(scores, now = new Date()) {
  const fin = now.getTime()
  const debut = fin - SEMAINES * SEMAINE_MS
  const semaines = Array.from({ length: SEMAINES }, (_, i) => ({
    start: new Date(debut + i * SEMAINE_MS).toISOString().slice(0, 10), games: 0, points: 0
  }))
  for (const s of scores) {
    const t = Date.parse(s?.date)
    if (Number.isNaN(t) || t < debut || t > fin) continue
    const semaine = semaines[Math.min(SEMAINES - 1, Math.floor((t - debut) / SEMAINE_MS))]
    semaine.games++
    if (Number.isFinite(s.score)) semaine.points += s.score
  }
  return semaines
}
