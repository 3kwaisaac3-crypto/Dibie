// Chargement de Firebase à la demande (sauvegarde en ligne ; spec §3 et §5).
// Seul fichier qui importe Firebase, et seulement par import() dynamique :
// jamais au démarrage ni pendant un jeu. Firestore garde son cache en mémoire
// seulement (pas d'IndexedDB, abandonné dans ce projet, CLAUDE.md).
import { FIREBASE_CONFIG, USE_EMULATOR } from './firebaseConfig.js'

let chargement = null

// { auth, db, fb } ; fb : fonctions de Firebase utilisées par src/sync/*
export function loadFirebase() {
  if (!FIREBASE_CONFIG) return Promise.reject(Object.assign(new Error('Firebase non configuré'), { code: 'not-configured' }))
  if (!chargement) {
    chargement = (async () => {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore')
      ])
      const app = appMod.initializeApp(FIREBASE_CONFIG)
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
      chargement = null
      throw e
    })
  }
  return chargement
}
