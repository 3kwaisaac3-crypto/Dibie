// Suivi d'un enfant par son code (sauvegarde en ligne, lot 4 ; spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.6). Le
// parent n'écrit que son propre identifiant dans parentUids ; tout le reste est
// en lecture. Chaque fonction reçoit ctx = { auth, db, fb }.
import { CHILD_CODE_LENGTH, normalizeCode, isValidCode } from './codes.js'
import { NETWORK_TIMEOUT_MS, withTimeout, isRealUser } from './teacherService.js'
import { ensureDeviceUser } from './studentService.js'

// Enfants suivis sur ce téléphone : { classId, studentId, childCode, pseudonym }
export const CHILDREN_KEY = 'dibieChildren'
const SCORES_LUS = 50

const erreur = (code, message) => Object.assign(new Error(message), { code })

export function getChildren() {
  try {
    const liste = JSON.parse(localStorage.getItem(CHILDREN_KEY) || '[]')
    return Array.isArray(liste) ? liste.filter(e => e && e.classId && e.studentId && e.childCode) : []
  } catch {
    return []
  }
}

const memeEnfant = (a, b) => a.classId === b.classId && a.studentId === b.studentId

function enregistrer(liste) {
  localStorage.setItem(CHILDREN_KEY, JSON.stringify(liste))
}

// Un compte enseignant ou admin connecté sur ce téléphone ne doit jamais devenir
// « parent » : il suivrait l'enfant sur tous ses appareils
function refuserVraiCompte(ctx) {
  if (isRealUser(ctx.auth.currentUser)) throw erreur('teacher-signed-in', 'Compte enseignant connecté')
}

// Ajoute ce téléphone aux parents, avec le code enfant comme preuve
const ajouterParent = (ctx, enfant, uid, timeoutMs) => withTimeout(
  ctx.fb.updateDoc(refEleve(ctx, enfant), { parentUids: ctx.fb.arrayUnion(uid), joinCode: enfant.childCode }),
  timeoutMs
)

const refEleve = (ctx, e) => ctx.fb.doc(ctx.db, 'classes', e.classId, 'students', e.studentId)
const lireDoc = async (ctx, ref, timeoutMs) => withTimeout(ctx.fb.getDoc(ref), timeoutMs)

export async function linkChild(ctx, rawCode, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const childCode = normalizeCode(rawCode)
  if (!isValidCode(childCode, CHILD_CODE_LENGTH)) throw erreur('invalid-child-code', 'Code enfant mal formé')

  const { db, fb } = ctx
  const uid = await ensureDeviceUser(ctx, { timeoutMs })
  refuserVraiCompte(ctx)
  const code = await lireDoc(ctx, fb.doc(db, 'childCodes', childCode), timeoutMs)
  if (!code.exists()) throw erreur('child-not-found', 'Aucun enfant avec ce code')
  const { classId, studentId } = code.data()
  const lien = { classId, studentId }

  let refus = null
  try {
    await ajouterParent(ctx, { ...lien, childCode }, uid, timeoutMs)
  } catch (e) {
    if (e?.code !== 'permission-denied') throw e
    refus = e
  }
  // Refus alors que ce téléphone est déjà lié : l'élève reste lisible
  let snap
  try {
    snap = await lireDoc(ctx, refEleve(ctx, lien), timeoutMs)
  } catch (e) {
    // Ajout refusé et élève illisible : les 10 places sont prises
    if (refus && e?.code === 'permission-denied') throw erreur('parent-limit', 'Plus de place')
    throw e
  }
  if (!snap.exists()) throw erreur('child-not-found', 'Élève introuvable')

  const enfant = { classId, studentId, childCode, pseudonym: snap.data().pseudonym }
  enregistrer([...getChildren().filter(e => !memeEnfant(e, enfant)), enfant])
  return enfant
}

// Élève supprimé : son code enfant n'existe plus
async function estSupprime(ctx, enfant, timeoutMs) {
  try {
    const code = await lireDoc(ctx, ctx.fb.doc(ctx.db, 'childCodes', enfant.childCode), timeoutMs)
    return !code.exists()
  } catch {
    return false
  }
}

export async function readChild(ctx, enfant, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const uid = await ensureDeviceUser(ctx, { timeoutMs })
  const lire = async () => {
    const snap = await lireDoc(ctx, refEleve(ctx, enfant), timeoutMs)
    if (!snap.exists()) throw erreur('permission-denied', 'Élève introuvable')
    const requete = fb.query(
      fb.collection(db, 'classes', enfant.classId, 'students', enfant.studentId, 'scores'),
      fb.orderBy('date', 'desc'),
      fb.limit(SCORES_LUS)
    )
    const scores = await withTimeout(fb.getDocsFromServer(requete), timeoutMs)
    return { student: snap.data(), scores: scores.docs.map(d => d.data()) }
  }

  try {
    return await lire()
  } catch (e) {
    if (e?.code !== 'permission-denied') throw e
    if (await estSupprime(ctx, enfant, timeoutMs)) throw erreur('child-removed', 'Élève retiré')
  }
  // L'identifiant du téléphone a changé (enseignant passé sur ce téléphone,
  // données effacées) : on se relie une fois avec le code gardé
  refuserVraiCompte(ctx)
  try {
    await ajouterParent(ctx, enfant, uid, timeoutMs)
  } catch (e) {
    // Refusé aussi quand un autre chargement vient de relier ce téléphone : la
    // lecture ci-dessous tranche
    if (e?.code !== 'permission-denied') throw e
  }
  try {
    return await lire()
  } catch (e) {
    if (e?.code === 'permission-denied') throw erreur('parent-limit', 'Plus de place')
    throw e
  }
}

// Retire ce téléphone des parents puis oublie l'enfant. Refus (élève supprimé,
// identifiant perdu) : rien à retirer en ligne, on oublie quand même. Réseau
// coupé : l'enfant reste dans la liste.
export async function unlinkChild(ctx, enfant, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const uid = await ensureDeviceUser(ctx, { timeoutMs })
  try {
    await withTimeout(ctx.fb.updateDoc(refEleve(ctx, enfant), { parentUids: ctx.fb.arrayRemove(uid) }), timeoutMs)
  } catch (e) {
    if (!['permission-denied', 'not-found'].includes(e?.code)) throw e
  }
  enregistrer(getChildren().filter(e => !memeEnfant(e, enfant)))
}
