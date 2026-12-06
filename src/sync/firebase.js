// Chargement de Firebase à la demande (sauvegarde en ligne ; spec §3 et §5).
// Seul fichier qui importe Firebase, et seulement par import() dynamique :
// jamais au démarrage ni pendant un jeu. Firestore garde son cache en mémoire
// seulement (pas d'IndexedDB, abandonné dans ce projet, CLAUDE.md).
import { FIREBASE_CONFIG, USE_EMULATOR } from './firebaseConfig.js'

const chargements = new Map()

// { auth, db, fb } ; fb : fonctions de Firebase utilisées par src/sync/*.
// nom : session séparée, avec sa propre connexion gardée à part. L'espace Parent
// a la sienne ('parent') : un enseignant ou un admin connecté sur le même
// téléphone ne la gêne pas, et leur compte ne devient jamais « parent ».
export function loadFirebase(nom) {
  if (!FIREBASE_CONFIG) return Promise.reject(Object.assign(new Error('Firebase non configuré'), { code: 'not-configured' }))
  if (!chargements.has(nom)) {
    chargements.set(nom, (async () => {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore')
      ])
      const app = appMod.initializeApp(FIREBASE_CONFIG, nom)
      // Connexion gardée dans localStorage, pas dans IndexedDB (CLAUDE.md)
      const auth = authMod.initializeAuth(app, {
        persistence: authMod.browserLocalPersistence,
        popupRedirectResolver: authMod.browserPopupRedirectResolver
      })
      const db = fsMod.initializeFirestore(app, { localCache: fsMod.memoryLocalCache() })
      if (USE_EMULATOR) {
        authMod.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
        fsMod.connectFirestoreEmulator(db, '127.0.0.1', 8080)
      }
      const fb = {
        // Auth
        GoogleAuthProvider: authMod.GoogleAuthProvider,
        signInWithPopup: authMod.signInWithPopup,
        signInAnonymously: authMod.signInAnonymously,
        signInWithEmailAndPassword: authMod.signInWithEmailAndPassword,
        createUserWithEmailAndPassword: authMod.createUserWithEmailAndPassword,
        signOut: authMod.signOut,
        onAuthStateChanged: authMod.onAuthStateChanged,
        // Firestore
        collection: fsMod.collection,
        doc: fsMod.doc,
        query: fsMod.query,
        where: fsMod.where,
        getDocs: fsMod.getDocs,
        getDocsFromServer: fsMod.getDocsFromServer,
        getCountFromServer: fsMod.getCountFromServer,
        getDoc: fsMod.getDoc,
        setDoc: fsMod.setDoc,
        updateDoc: fsMod.updateDoc,
        arrayUnion: fsMod.arrayUnion,
        arrayRemove: fsMod.arrayRemove,
        orderBy: fsMod.orderBy,
        limit: fsMod.limit,
        writeBatch: fsMod.writeBatch,
        serverTimestamp: fsMod.serverTimestamp
      }
      return { auth, db, fb }
    })().catch(e => {
      // Échec (réseau coupé pendant le chargement) : on pourra réessayer
      chargements.delete(nom)
      throw e
    }))
  }
  return chargements.get(nom)
}
