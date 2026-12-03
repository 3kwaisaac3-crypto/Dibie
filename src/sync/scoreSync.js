// File d'envoi des scores (sauvegarde en ligne, lot 2 ; spec §5.5). Il n'y a
// pas de copie des scores : la file est déduite des scores locaux et de la
// liste des identifiants déjà confirmés par le serveur (SENT_KEY).
import { getScores } from '../db/index.js'
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'
import { rejoinWithChildCode } from './studentService.js'

export const SENT_KEY = 'dibieSyncSent'
const MAX_DETAILS = 20
const MAX_DETAIL_TEXT = 100
const CHAMPS_SCORE = ['id', 'userId', 'gameType', 'score', 'niveau', 'date']

// Liste des identifiants déjà envoyés (vide si absente ou illisible)
function lireEnvoyes() {
  try {
    const liste = JSON.parse(localStorage.getItem(SENT_KEY) || '[]')
    return Array.isArray(liste) ? liste.filter(id => typeof id === 'string') : []
  } catch {
    return []
  }
}

function marquerEnvoye(id) {
  const liste = lireEnvoyes()
  if (liste.includes(id)) return
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify([...liste, id]))
  } catch (e) {
    console.error('Erreur liste des scores envoyés:', e)
  }
}

const detailSimple = v =>
  typeof v === 'number' ? Number.isFinite(v)
    : typeof v === 'boolean' ? true
      : typeof v === 'string' && v.length <= MAX_DETAIL_TEXT

// Ce qui part en ligne : les 4 champs du score, et en « details » les autres
// informations de la partie (graine, langue…), réduites aux valeurs simples
export function sanitizeScore(score) {
  const details = {}
  for (const [cle, valeur] of Object.entries(score)) {
    if (CHAMPS_SCORE.includes(cle) || !detailSimple(valeur)) continue
    if (Object.keys(details).length >= MAX_DETAILS) break
    details[cle] = valeur
  }
  return {
    gameType: score.gameType,
    score: score.score,
    niveau: score.niveau ?? null,
    date: score.date,
    details
  }
}

// Un score que les règles refuseraient toujours (valeur absente ou illisible)
// est écarté : il ne doit pas bloquer les suivants
const estEnvoyable = (s) =>
  typeof s.gameType === 'string' && s.gameType.length > 0 && s.gameType.length <= 40 &&
  typeof s.score === 'number' && Number.isFinite(s.score) && s.score >= 0 && s.score <= 100000 &&
  typeof s.date === 'string' && s.date.length <= 40

// Scores du profil rattaché, avec un id, pas encore envoyés, du plus ancien
// au plus récent
export function pendingScores(profile, scores, sentIds) {
  if (!profile?.cloud) return []
  const envoyes = new Set(sentIds)
  return scores
    .filter(s => s && s.userId === profile.id && typeof s.id === 'string' && estEnvoyable(s) && !envoyes.has(s.id))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
}

// Nombre de scores en attente, lu dans le téléphone (sans Firebase)
export const pendingCount = (profile) => pendingScores(profile, getScores(), lireEnvoyes()).length

// Envoie les scores en attente du profil, un par un, dans l'ordre. Chaque id
// confirmé est noté aussitôt : une coupure ne fait rien renvoyer deux fois.
export async function syncProfile(ctx, profile, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const { classId, studentId } = profile.cloud ?? {}
  const file = pendingScores(profile, getScores(), lireEnvoyes())
  let sent = 0
  let rattache = false
  const envoyer = (s) => withTimeout(
    fb.setDoc(fb.doc(db, 'classes', classId, 'students', studentId, 'scores', s.id), sanitizeScore(s)),
    timeoutMs
  )

  for (const s of file) {
    try {
      try {
        await envoyer(s)
      } catch (e) {
        // Autre identifiant d'appareil (enseignant déconnecté…) : on se
        // rattache avec le code enfant, une seule fois, puis on réessaie
        if (e?.code !== 'permission-denied' || rattache) throw e
        rattache = true
        await rejoinWithChildCode(ctx, profile.cloud, { timeoutMs })
        await envoyer(s)
      }
    } catch (e) {
      // Refus définitif de ce seul score : on l'écarte et on continue
      if (e?.code === 'invalid-argument') { marquerEnvoye(s.id); continue }
      return { sent, pending: file.length - sent, error: e?.code ?? 'unknown' }
    }
    marquerEnvoye(s.id)
    sent++
  }
  return { sent, pending: 0 }
}
