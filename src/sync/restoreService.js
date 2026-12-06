// Récupération d'un profil sur un autre téléphone avec le code enfant
// (sauvegarde en ligne, lot 5 ; spec §5.2 et §5.6). Le téléphone se rattache à
// l'élève (règle du lot 2), recrée le profil local et recopie ses scores, notés
// déjà envoyés. Tout est lu en ligne avant d'écrire quoi que ce soit.
import { createProfile, getProfiles, findProfileByStudent, setProfileCloud, importScores, removeProfile, PROFILE_NAME_MAX, classesOf } from '../db/index.js'
import { CHILD_CODE_LENGTH, normalizeCode, isValidCode } from './codes.js'
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'
import { ensureDeviceUser, rejoinWithChildCode } from './studentService.js'
import { markSent } from './scoreSync.js'

const erreur = (code, message) => Object.assign(new Error(message), { code })

// Pseudonyme libre sur ce téléphone : « Awa », puis « Awa 2 », « Awa 3 »…
function pseudoLibre(pseudo) {
  const pris = new Set(getProfiles().map(p => p.name.toLowerCase()))
  let nom = pseudo
  for (let n = 2; pris.has(nom.toLowerCase()); n++) {
    nom = `${pseudo.slice(0, PROFILE_NAME_MAX - String(n).length - 1).trim()} ${n}`
  }
  return nom
}

function creerProfilLocal(eleve) {
  const subsystem = eleve.subsystem ?? 'fr'
  const classe = classesOf(eleve.level, subsystem).includes(eleve.class) ? eleve.class : null
  const r = createProfile({ name: pseudoLibre(eleve.pseudonym), level: eleve.level, class: classe, subsystem })
  // Seule une écriture impossible est « plus de place » ; le reste, ce sont des données en ligne inattendues
  if (r.error) throw erreur(r.error === 'storage' ? 'storage-full' : 'invalid-student', `Profil non créé (${r.error})`)
  return r.profile
}

export async function restoreProfile(ctx, rawCode, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const childCode = normalizeCode(rawCode)
  if (!isValidCode(childCode, CHILD_CODE_LENGTH)) throw erreur('invalid-child-code', 'Code enfant mal formé')

  const { db, fb } = ctx
  await ensureDeviceUser(ctx, { timeoutMs })
  const code = await withTimeout(fb.getDoc(fb.doc(db, 'childCodes', childCode)), timeoutMs)
  if (!code.exists()) throw erreur('child-not-found', 'Aucun élève avec ce code')
  const { classId, studentId } = code.data()

  try {
    await rejoinWithChildCode(ctx, { classId, studentId, childCode }, { timeoutMs })
  } catch (e) {
    // Refusé aussi quand ce téléphone est déjà rattaché : la lecture tranche
    if (e?.code !== 'permission-denied') throw e
  }
  const snap = await withTimeout(fb.getDoc(fb.doc(db, 'classes', classId, 'students', studentId)), timeoutMs)
  if (!snap.exists()) throw erreur('child-not-found', 'Élève introuvable')
  const eleve = snap.data()
  const lus = await withTimeout(fb.getDocsFromServer(fb.collection(db, 'classes', classId, 'students', studentId, 'scores')), timeoutMs)
  const scores = lus.docs.map(d => ({ id: d.id, ...d.data() }))

  const existant = findProfileByStudent(classId, studentId)
  const profile = existant ?? creerProfilLocal(eleve)
  const cloud = { classId, studentId, childCode, classCode: eleve.classCode }
  try {
    if (!setProfileCloud(profile.id, cloud)) throw erreur('storage-full', 'Rattachement non enregistré')
    const ajoutes = importScores(profile.id, scores)
    markSent(scores.map(s => s.id))
    return { profile: { ...profile, cloud }, scores: ajoutes }
  } catch (e) {
    // Profil créé à l'instant et récupération impossible : rien ne reste à
    // moitié fait (une relance ne créerait pas un second profil « Awa 2 »)
    if (!existant) removeProfile(profile.id)
    throw e
  }
}
