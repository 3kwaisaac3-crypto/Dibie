// File d'envoi des scores (sauvegarde en ligne, lot 2 ; spec §5.5). Il n'y a
// pas de copie des scores : la file est déduite des scores locaux et de la
// liste des identifiants déjà confirmés par le serveur (SENT_KEY).
import { getScores, setProfileCloud, importScores } from '../db/index.js'
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'
import { rejoinWithChildCode } from './studentService.js'
import { computeStats, estEnvoyable } from './stats.js'

export const SENT_KEY = 'dibieSyncSent'
// { [profileId]: nombre de scores couverts par le dernier résumé confirmé }
export const STATS_KEY = 'dibieSyncStats'
// Identifiant du profil dont l'enseignant a retiré l'élève : le tableau de bord
// de l'élève l'explique une fois, puis efface la clé
export const REMOVED_KEY = 'dibieRemovedNotice'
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

// Scores repris d'un autre téléphone : déjà en ligne, à ne pas renvoyer
export function markSent(ids) {
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify([...new Set([...lireEnvoyes(), ...ids])]))
  } catch (e) {
    console.error('Erreur liste des scores envoyés:', e)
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

// Scores du profil rattaché, avec un id, pas encore envoyés, du plus ancien
// au plus récent
export function pendingScores(profile, scores, sentIds) {
  if (!profile?.cloud) return []
  const envoyes = new Set(sentIds)
  return scores
    .filter(s => s && s.userId === profile.id && typeof s.id === 'string' && estEnvoyable(s) && !envoyes.has(s.id))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
}

function lireStats() {
  try {
    const t = JSON.parse(localStorage.getItem(STATS_KEY) || '{}')
    return t !== null && typeof t === 'object' && !Array.isArray(t) ? t : {}
  } catch {
    return {}
  }
}

function noterStats(profileId, couverts) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify({ ...lireStats(), [profileId]: couverts }))
  } catch (e) {
    console.error('Erreur liste des résumés envoyés:', e)
  }
}

const scoresDuProfil = (profile) => getScores().filter(s => s && s.userId === profile.id && estEnvoyable(s))

// Le résumé de l'élève est à écrire : profil rattaché dont le nombre de scores
// ne correspond pas au dernier résumé confirmé (jamais résumé : vrai)
export const needsStats = (profile) => !!profile?.cloud && lireStats()[profile.id] !== scoresDuProfil(profile).length

// Nombre de scores en attente, lu dans le téléphone (sans Firebase)
export const pendingCount = (profile) => pendingScores(profile, getScores(), lireEnvoyes()).length

// Le code enfant n'existe plus (lecture permise à tout appareil connecté) ?
async function codeEnfantAbsent(ctx, cloud, timeoutMs) {
  try {
    const snap = await withTimeout(ctx.fb.getDoc(ctx.fb.doc(ctx.db, 'childCodes', cloud.childCode)), timeoutMs)
    return !snap.exists()
  } catch {
    return false
  }
}

// L'enseignant a supprimé l'élève : le profil quitte la classe, ses scores
// restent dans le téléphone et pourront partir vers une autre classe
function detacher(profile, sent) {
  setProfileCloud(profile.id, null)
  // Ses scores ont disparu de l'ancienne classe avec lui : toute son histoire
  // repartira vers la prochaine, avec un résumé recalculé. Les autres profils
  // du téléphone ne sont pas touchés.
  const siens = new Set(getScores().filter(s => s && s.userId === profile.id).map(s => s.id))
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(lireEnvoyes().filter(id => !siens.has(id))))
    const autres = { ...lireStats() }
    delete autres[profile.id]
    localStorage.setItem(STATS_KEY, JSON.stringify(autres))
  } catch (e) {
    console.error('Erreur remise à zéro des envois du profil:', e)
  }
  try { localStorage.setItem(REMOVED_KEY, profile.id) } catch { /* sans effet */ }
  // L'écran « Ma classe » déjà ouvert se met à jour sans attendre un rechargement
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('dibie:profile-detached', { detail: { profileId: profile.id } }))
  return { sent, pending: 0, error: 'student-removed' }
}

// Un autre téléphone sert au même élève : s'il y a plus de scores en ligne que
// dans celui-ci, on les reprend avant d'écrire le résumé. Le comptage coûte une
// lecture ; les scores ne sont relus que s'il en manque.
async function reprendreLesAutres(ctx, profile, timeoutMs) {
  const { db, fb } = ctx
  const { classId, studentId } = profile.cloud
  const ref = fb.collection(db, 'classes', classId, 'students', studentId, 'scores')
  const compte = await withTimeout(fb.getCountFromServer(ref), timeoutMs)
  if (compte.data().count <= scoresDuProfil(profile).length) return
  const lus = await withTimeout(fb.getDocsFromServer(ref), timeoutMs)
  const scores = lus.docs.map(d => ({ id: d.id, ...d.data() }))
  importScores(profile.id, scores)
  markSent(scores.map(s => s.id))
}

// Envoie les scores en attente du profil, un par un, dans l'ordre, puis son
// résumé. Chaque id confirmé est noté aussitôt : une coupure ne fait rien
// renvoyer deux fois.
export async function syncProfile(ctx, profile, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const { classId, studentId } = profile.cloud ?? {}
  const file = pendingScores(profile, getScores(), lireEnvoyes())
  let sent = 0
  let rattache = false
  // Autre identifiant d'appareil (enseignant déconnecté…) : on se rattache avec
  // le code enfant, une seule fois, puis on réessaie
  const tenter = async (action) => {
    try {
      return await action()
    } catch (e) {
      if (e?.code !== 'permission-denied' || rattache) throw e
      rattache = true
      try {
        await rejoinWithChildCode(ctx, profile.cloud, { timeoutMs })
      } catch (err) {
        // Rattachement impossible : si le code enfant n'existe plus, l'enseignant a supprimé l'élève
        if (['permission-denied', 'not-found'].includes(err?.code) && await codeEnfantAbsent(ctx, profile.cloud, timeoutMs)) {
          throw Object.assign(new Error('Élève supprimé'), { code: 'student-removed' })
        }
        throw err
      }
      return action()
    }
  }
  const envoyer = (s) => tenter(() => withTimeout(
    fb.setDoc(fb.doc(db, 'classes', classId, 'students', studentId, 'scores', s.id), sanitizeScore(s)),
    timeoutMs
  ))

  for (const s of file) {
    try {
      await envoyer(s)
    } catch (e) {
      // Refus définitif de ce seul score : on l'écarte et on continue
      if (e?.code === 'invalid-argument') { marquerEnvoye(s.id); continue }
      if (e?.code === 'student-removed') return detacher(profile, sent)
      return { sent, pending: file.length - sent, error: e?.code ?? 'unknown' }
    }
    marquerEnvoye(s.id)
    sent++
  }

  if (needsStats(profile)) {
    let scores
    try {
      await tenter(async () => {
        await reprendreLesAutres(ctx, profile, timeoutMs)
        scores = scoresDuProfil(profile)
        await withTimeout(
          fb.updateDoc(fb.doc(db, 'classes', classId, 'students', studentId), { stats: computeStats(scores) }),
          timeoutMs
        )
      })
    } catch (e) {
      if (e?.code === 'student-removed') return detacher(profile, sent)
      return { sent, pending: 0, error: e?.code ?? 'unknown' }
    }
    noterStats(profile.id, scores.length)
  }
  return { sent, pending: 0 }
}
