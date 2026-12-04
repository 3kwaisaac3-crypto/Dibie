// Déclenchement de l'envoi des scores (sauvegarde en ligne, lot 2 ; spec §5.5).
// Jamais attendu par un jeu. Firebase n'est chargé que s'il y a des scores à
// envoyer et que le téléphone est en ligne.
import { getProfiles } from '../db/index.js'
import { loadFirebase } from './firebase.js'
import { pendingCount, needsStats, syncProfile } from './scoreSync.js'
import { ensureDeviceUser } from './studentService.js'
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'

const BASE_DELAY_MS = 30000
const MAX_DELAY_MS = 600000
const AFTER_GAME_DELAY_MS = 3000

// 30 s, 60 s, 120 s, 240 s, 480 s, puis 600 s au plus
export const nextDelay = (failures) => Math.min(BASE_DELAY_MS * 2 ** failures, MAX_DELAY_MS)

let enCours = null

// Envoie ce qui est en attente, pour tous les profils rattachés. Un seul envoi
// à la fois : un appel pendant un envoi reprend le même.
export function runSyncOnce({ load = loadFirebase, online = () => navigator.onLine } = {}) {
  if (enCours) return enCours
  enCours = (async () => {
    const profils = getProfiles().filter(p => p.cloud)
    const total = profils.reduce((n, p) => n + pendingCount(p), 0)
    const aResumer = profils.some(needsStats)
    if (total === 0 && !aResumer) return { sent: 0, pending: 0 }
    if (!online()) return { sent: 0, pending: total }
    let sent = 0
    let pending = total
    try {
      const ctx = await withTimeout(load(), NETWORK_TIMEOUT_MS)
      await ensureDeviceUser(ctx)
      for (const p of profils) {
        const avant = pendingCount(p)
        if (avant === 0 && !needsStats(p)) continue
        const r = await syncProfile(ctx, p)
        sent += r.sent
        pending -= r.sent
        // Élève supprimé par l'enseignant : ce profil n'attend plus rien, les autres continuent
        if (r.error === 'student-removed') { pending -= avant - r.sent; continue }
        if (r.error) return { sent, pending, error: r.error }
      }
    } catch (e) {
      return { sent, pending, error: e?.code ?? 'unknown' }
    }
    return { sent, pending }
  })().finally(() => { enCours = null })
  return enCours
}

// Lance l'envoi au démarrage, au retour du réseau, au retour au premier plan
// et peu après une partie ; réessaie avec un délai croissant après un échec.
// Renvoie une fonction qui arrête tout.
export function startSyncScheduler({ run = runSyncOnce, setTimer = setTimeout, clearTimer = clearTimeout, target = window, doc = document } = {}) {
  let echecs = 0
  let minuteur = null
  let arrete = false

  const planifier = (delai) => {
    clearTimer(minuteur)
    minuteur = setTimer(declencher, delai)
  }
  async function declencher() {
    if (arrete) return
    clearTimer(minuteur)
    const r = await run().catch(() => ({ sent: 0, pending: 1, error: 'unknown' }))
    if (arrete) return
    // L'écran « Ma classe » rafraîchit son compteur de scores en attente
    target.dispatchEvent(new Event('dibie:sync-done'))
    if ((r.error && r.error !== 'student-removed') || r.pending > 0) planifier(nextDelay(echecs++))
    else echecs = 0
  }
  const auRetourReseau = () => { echecs = 0; declencher() }
  const auPremierPlan = () => { if (doc.visibilityState === 'visible') declencher() }
  const apresPartie = () => planifier(AFTER_GAME_DELAY_MS)

  target.addEventListener('online', auRetourReseau)
  target.addEventListener('dibie:score-saved', apresPartie)
  doc.addEventListener('visibilitychange', auPremierPlan)
  declencher()

  return () => {
    arrete = true
    clearTimer(minuteur)
    target.removeEventListener('online', auRetourReseau)
    target.removeEventListener('dibie:score-saved', apresPartie)
    doc.removeEventListener('visibilitychange', auPremierPlan)
  }
}
