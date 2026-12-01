// Configuration publique de Firebase (sauvegarde en ligne ; spec §5.7).
// Ces valeurs ne sont pas secrètes : la sécurité vient des règles Firestore.
// Elles viennent de .env.local (non commité) et des variables Vercel. Sans
// elles, rien n'est en ligne et l'application marche comme avant.
const VARIABLES = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  appId: 'VITE_FIREBASE_APP_ID'
}

// Configuration complète, ou null s'il manque une variable
export function configFromEnv(env) {
  const config = {}
  for (const [cle, variable] of Object.entries(VARIABLES)) {
    const valeur = env?.[variable]
    if (typeof valeur !== 'string' || valeur.trim() === '') return null
    config[cle] = valeur.trim()
  }
  return config
}

// import.meta.env n'existe que dans Vite (absent sous node --test)
const ENV = import.meta.env ?? {}

export const FIREBASE_CONFIG = configFromEnv(ENV)
export const USE_EMULATOR = ENV.VITE_FIREBASE_USE_EMULATOR === '1'

export const isCloudConfigured = () => FIREBASE_CONFIG !== null
