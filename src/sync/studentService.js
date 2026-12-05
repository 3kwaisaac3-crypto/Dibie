// Rattachement d'un profil élève à sa classe (sauvegarde en ligne, lot 2 ;
// spec docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.1 à
// §5.4). Chaque fonction reçoit ctx = { auth, db, fb } (loadFirebase, ou un
// faux dans les tests) : aucun import de Firebase ici.
import { CLASS_CODE_LENGTH, CHILD_CODE_LENGTH, generateCode, normalizeCode, isValidCode } from './codes.js'
import { NETWORK_TIMEOUT_MS, withTimeout } from './teacherService.js'

const erreur = (code, message) => Object.assign(new Error(message), { code })

const connexionsEnCours = new WeakMap()

// Identifiant de l'appareil : l'utilisateur déjà connecté (un enseignant sur
// son propre téléphone, par exemple), sinon une connexion anonyme, invisible
// pour l'enfant
export async function ensureDeviceUser(ctx, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { auth, fb } = ctx
  // Au démarrage, la connexion gardée dans le téléphone n'est lue qu'après un
  // instant : sans cette attente, on créerait un nouvel appareil à chaque fois
  if (typeof auth.authStateReady === 'function') await withTimeout(auth.authStateReady(), timeoutMs)
  if (auth.currentUser?.uid) return auth.currentUser.uid
  // Plusieurs chargements en même temps (parent de deux enfants) : une seule
  // connexion anonyme, partagée. Sinon chacun créerait la sienne et écrirait
  // avec un identifiant déjà remplacé.
  let connexion = connexionsEnCours.get(auth)
  if (!connexion) {
    connexion = withTimeout(fb.signInAnonymously(auth), timeoutMs).finally(() => connexionsEnCours.delete(auth))
    connexionsEnCours.set(auth, connexion)
  }
  const { user } = await connexion
  return user.uid
}

// Rejoint la classe dont le code est saisi. Crée en une seule écriture l'élève
// (pseudonyme, niveau, classe, sous-système du profil) et son code enfant.
// Code enfant déjà pris : les règles refusent (permission-denied), on en tire
// un autre, au plus maxTries fois.
export async function joinClass(ctx, profile, rawCode, { random = Math.random, maxTries = 5, timeoutMs = NETWORK_TIMEOUT_MS, resume = null, onAttempt = () => {} } = {}) {
  const classCode = normalizeCode(rawCode)
  if (!isValidCode(classCode, CLASS_CODE_LENGTH)) throw erreur('invalid-code', 'Code de classe mal formé')

  const { db, fb } = ctx
  const uid = await ensureDeviceUser(ctx, { timeoutMs })
  const snap = await withTimeout(fb.getDoc(fb.doc(db, 'classCodes', classCode)), timeoutMs)
  if (!snap.exists()) throw erreur('class-not-found', 'Aucune classe avec ce code')
  const { classId } = snap.data()

  // Reprise après une réponse perdue : si l'élève de l'essai précédent existe
  // déjà, on le reprend au lieu d'en créer un second
  const reprise = resume?.classId === classId && resume?.classCode === classCode ? resume : null
  if (reprise) {
    const existant = await withTimeout(fb.getDoc(fb.doc(db, 'classes', classId, 'students', reprise.studentId)), timeoutMs).catch(() => null)
    if (existant?.exists()) return { classId, studentId: reprise.studentId, childCode: reprise.childCode, classCode }
  }
  const studentRef = reprise
    ? fb.doc(db, 'classes', classId, 'students', reprise.studentId)
    : fb.doc(fb.collection(db, 'classes', classId, 'students'))
  const base = {
    pseudonym: profile.name,
    level: profile.level,
    class: profile.class ?? null,
    subsystem: profile.subsystem ?? 'fr',
    classCode,
    deviceUids: [uid],
    parentUids: []
  }
  for (let essai = 0; essai < maxTries; essai++) {
    const childCode = reprise && essai === 0 ? reprise.childCode : generateCode(CHILD_CODE_LENGTH, random)
    onAttempt({ classId, studentId: studentRef.id, childCode, classCode })
    const batch = fb.writeBatch(db)
    batch.set(studentRef, {
      pseudonym: base.pseudonym,
      level: base.level,
      class: base.class,
      subsystem: base.subsystem,
      classCode,
      childCode,
      deviceUids: base.deviceUids,
      parentUids: base.parentUids,
      createdAt: fb.serverTimestamp()
    })
    batch.set(fb.doc(db, 'childCodes', childCode), { classId, studentId: studentRef.id })
    try {
      await withTimeout(batch.commit(), timeoutMs)
      return { classId, studentId: studentRef.id, childCode, classCode }
    } catch (e) {
      if (e?.code !== 'permission-denied') throw e
    }
  }
  throw erreur('code-collision', 'Aucun code enfant libre')
}

// Nouvel identifiant d'appareil (enseignant déconnecté sur un téléphone
// partagé, connexion anonyme perdue…) : il s'ajoute à l'élève en prouvant le
// code enfant (règles : firestore.rules)
export async function rejoinWithChildCode(ctx, cloud, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const uid = await ensureDeviceUser(ctx, { timeoutMs })
  await withTimeout(
    fb.updateDoc(fb.doc(db, 'classes', cloud.classId, 'students', cloud.studentId), {
      deviceUids: fb.arrayUnion(uid),
      joinCode: cloud.childCode
    }),
    timeoutMs
  )
}
