// Comptes enseignants et classes (sauvegarde en ligne, lot 1 ; spec §5.1 à
// §5.4). Chaque fonction reçoit ctx = { auth, db, fb } (loadFirebase, ou un
// faux dans les tests) : aucun import de Firebase ici.
import { CLASS_CODE_LENGTH, generateCode } from './codes.js'
import { cleanSchool } from './school.js'

const CLASS_NAME_MAX = 40

// Wi-Fi sans Internet, portail captif, données mobiles mortes : le téléphone se
// croit en ligne et Firestore attend sans fin. Au-delà de ce délai, on répond
// « Connexion Internet nécessaire » au lieu de rester bloqué.
export const NETWORK_TIMEOUT_MS = 15000

export function withTimeout(promise, timeoutMs) {
  let timer
  const delai = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Pas de réponse du serveur'), { code: 'unavailable' })), timeoutMs)
  })
  return Promise.race([promise, delai]).finally(() => clearTimeout(timer))
}

// --- Connexion -------------------------------------------------------------

// Google par fenêtre surgissante (un onglet sur mobile) : la redirection casse
// quand le site n'est pas sur le domaine Firebase (cloisonnement des données
// entre sites dans Chrome)
export const signInWithGoogle = ({ auth, fb }) => fb.signInWithPopup(auth, new fb.GoogleAuthProvider())

export const signInWithEmail = ({ auth, fb }, email, password) =>
  fb.signInWithEmailAndPassword(auth, String(email).trim(), password)

export const createEmailAccount = ({ auth, fb }, email, password) =>
  fb.createUserWithEmailAndPassword(auth, String(email).trim(), password)

export const signOut = ({ auth, fb }) => fb.signOut(auth)

// callback(user | null) ; renvoie la fonction de désabonnement
// Vrai compte (Google ou courriel). La connexion anonyme d'un téléphone d'élève
// est aussi une « connexion » Firebase : elle n'ouvre ni l'espace Enseignant ni
// l'espace Admin.
export const isRealUser = (user) => !!user && !user.isAnonymous

export const onTeacherChange = ({ auth, fb }, callback) => fb.onAuthStateChanged(auth, callback)

// --- Classes ---------------------------------------------------------------

const currentUid = (auth) => {
  const uid = auth?.currentUser?.uid
  if (!uid) throw Object.assign(new Error('Enseignant non connecté'), { code: 'auth/not-signed-in' })
  return uid
}

// Crée la classe et son code en une seule écriture groupée (règles :
// firestore.rules). Code déjà pris : les règles refusent (permission-denied),
// on tire un autre code, au plus maxTries fois.
export async function createClass(ctx, { name, level, subsystem, className = null, school }, { random = Math.random, maxTries = 5, timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const teacherUid = currentUid(ctx.auth)
  const classRef = fb.doc(fb.collection(db, 'classes'))
  const data = {
    name: String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, CLASS_NAME_MAX),
    level,
    subsystem,
    className: className || null,
    teacherUid
  }
  // Sinon les règles refuseraient (permission-denied), pris à tort pour un code déjà pris
  if (data.name === '') throw Object.assign(new Error('Nom de classe vide'), { code: 'invalid-name' })
  data.school = cleanSchool(school)
  for (let essai = 0; essai < maxTries; essai++) {
    const code = generateCode(CLASS_CODE_LENGTH, random)
    const batch = fb.writeBatch(db)
    batch.set(classRef, { ...data, code, createdAt: fb.serverTimestamp() })
    batch.set(fb.doc(db, 'classCodes', code), { classId: classRef.id })
    try {
      await withTimeout(batch.commit(), timeoutMs)
      return { classId: classRef.id, code }
    } catch (e) {
      if (e?.code !== 'permission-denied') throw e
    }
  }
  throw Object.assign(new Error('Aucun code de classe libre'), { code: 'code-collision' })
}

export const millis = (v) => (typeof v?.toMillis === 'function' ? v.toMillis() : v instanceof Date ? v.getTime() : Number(v) || 0)

// Classes de l'enseignant connecté, la plus récente d'abord. Lecture depuis le
// serveur : hors réseau, une lecture ordinaire répondrait avec le cache (vide
// au premier chargement) et l'enseignant croirait ses classes perdues.
export async function listMyClasses(ctx, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const uid = currentUid(ctx.auth)
  const requete = fb.query(fb.collection(db, 'classes'), fb.where('teacherUid', '==', uid))
  const snap = await withTimeout(fb.getDocsFromServer(requete), timeoutMs)
  return snap.docs
    .map(d => {
      const v = d.data()
      return { id: d.id, name: v.name, level: v.level, subsystem: v.subsystem, className: v.className ?? null, code: v.code, school: v.school ?? null, createdAt: v.createdAt ?? null }
    })
    .sort((a, b) => millis(b.createdAt) - millis(a.createdAt))
}

// École d'une classe créée avant qu'elle soit demandée : ajoutée une fois
// (les règles refusent de la changer ensuite)
export async function setClassSchool(ctx, classId, school, { timeoutMs = NETWORK_TIMEOUT_MS } = {}) {
  const { db, fb } = ctx
  const propre = cleanSchool(school)
  await withTimeout(fb.updateDoc(fb.doc(db, 'classes', classId), { school: propre }), timeoutMs)
}

// --- Messages d'erreur -----------------------------------------------------

const MESSAGES = {
  offline: {
    fr: 'Connexion Internet nécessaire. Les jeux marchent toujours sans réseau.',
    en: 'Internet connection needed. The games still work offline.'
  },
  credentials: { fr: 'Courriel ou mot de passe incorrect.', en: 'Wrong email or password.' },
  exists: { fr: 'Ce courriel a déjà un compte : connectez-vous.', en: 'This email already has an account: sign in.' },
  weak: { fr: 'Mot de passe trop court : 6 caractères au moins.', en: 'Password too short: at least 6 characters.' },
  name: { fr: 'Donnez un nom de la classe.', en: 'Give the class a name.' },
  badCode: { fr: 'Ce code de classe n’est pas valide : il a 6 signes, sans 0, O, 1, I ni L.', en: 'This class code is not valid: it has 6 characters, without 0, O, 1, I or L.' },
  noClass: { fr: 'Aucune classe n’a ce code. Vérifiez-le auprès de l’enseignant.', en: 'No class has this code. Check it with the teacher.' },
  removed: {
    fr: 'Ton enseignant t’a retiré de la classe. Tes scores restent dans ce téléphone : tu peux rejoindre une classe avec un nouveau code.',
    en: 'Your teacher removed you from the class. Your scores stay on this phone: you can join a class with a new code.'
  },
  school: {
    fr: 'Complétez l’école : nom, ville, région, département et type d’école.',
    en: 'Complete the school: name, town, region, division and school type.'
  },
  badChildCode: {
    fr: 'Ce code enfant n’est pas valide : il a 8 signes, sans 0, O, 1, I ni L.',
    en: 'This child code is not valid: it has 8 characters, without 0, O, 1, I or L.'
  },
  noChild: { fr: 'Aucun enfant n’a ce code. Vérifiez-le auprès de l’enseignant.', en: 'No child has this code. Check it with the teacher.' },
  childRemoved: { fr: 'Cet enfant n’est plus suivi : l’enseignant l’a retiré de la classe.', en: 'This child is no longer followed: the teacher removed them from the class.' },
  teacherSigned: {
    fr: 'Un compte enseignant ou administrateur est connecté sur ce téléphone. Déconnectez-le (Espace Enseignant) pour suivre un enfant.',
    en: 'A teacher or administrator account is signed in on this phone. Sign out (Teacher space) to follow a child.'
  },
  parentLimit: {
    fr: 'Trop de téléphones suivent déjà cet enfant. Contactez l’enseignant.',
    en: 'Too many phones already follow this child. Contact the teacher.'
  },
  storage: { fr: 'Plus de place dans ce téléphone.', en: 'This phone has no storage left.' },
  license: {
    fr: 'Abonnement invalide : vérifiez le nom et la ville de l’école, le statut, les dates (la fin ne précède pas le début) et la note (200 signes au plus).',
    en: 'Invalid subscription: check the school name and town, the status, the dates (the end is not before the start) and the note (200 characters at most).'
  },
  notAdmin: { fr: 'Ce compte n’est pas administrateur.', en: 'This account is not an administrator.' },
  other: { fr: 'Une erreur est survenue. Réessayez.', en: 'Something went wrong. Please try again.' }
}

const CODES = {
  unavailable: 'offline',
  'auth/network-request-failed': 'offline',
  'auth/wrong-password': 'credentials',
  'auth/invalid-credential': 'credentials',
  'auth/user-not-found': 'credentials',
  'auth/invalid-email': 'credentials',
  'auth/email-already-in-use': 'exists',
  'auth/weak-password': 'weak',
  'invalid-name': 'name',
  'invalid-code': 'badCode',
  'class-not-found': 'noClass',
  'student-removed': 'removed',
  'not-admin': 'notAdmin',
  'invalid-license': 'license',
  'storage-full': 'storage',
  'invalid-child-code': 'badChildCode',
  'child-not-found': 'noChild',
  'child-removed': 'childRemoved',
  'teacher-signed-in': 'teacherSigned',
  'parent-limit': 'parentLimit',
  'invalid-school': 'school'
}

export const describeCloudError = (error) => MESSAGES[CODES[error?.code] ?? 'other']
