// Service des comptes enseignants et des classes (sauvegarde en ligne, lot 1).
// Firebase est remplacé par un faux en mémoire, passé dans ctx : aucun réseau.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClass, listMyClasses, describeCloudError, isRealUser } from './teacherService.js'
import { configFromEnv } from './firebaseConfig.js'
import { CODE_ALPHABET } from './codes.js'

// Faux Firestore : documents par chemin ; commitEchecs = erreurs à lever aux
// premiers commits (un code déjà pris donne permission-denied)
function fauxCtx({ uid = 'prof1', commitEchecs = [], docs = {} } = {}) {
  const ecrits = []
  let auto = 0
  const fb = {
    collection: (db, chemin) => ({ chemin }),
    doc: (dbOuCollection, ...segments) => segments.length
      ? { chemin: segments.join('/'), id: segments.at(-1) }
      : { chemin: `${dbOuCollection.chemin}/auto${++auto}`, id: `auto${auto}` },
    where: (champ, op, valeur) => ({ champ, op, valeur }),
    query: (collection, ...filtres) => ({ ...collection, filtres }),
    serverTimestamp: () => 'SERVER_TIME',
    writeBatch: () => {
      const lot = []
      return {
        set: (ref, data) => lot.push({ chemin: ref.chemin, data }),
        commit: async () => {
          const echec = commitEchecs.shift()
          if (echec) throw echec
          ecrits.push(lot)
        }
      }
    },
    getDocsFromServer: async (q) => fb.getDocs(q),
    getDocs: async (q) => {
      const tous = Object.entries(docs).filter(([chemin]) => chemin.startsWith(`${q.chemin}/`))
      const retenus = tous.filter(([, data]) => (q.filtres || []).every(f => data[f.champ] === f.valeur))
      return { docs: retenus.map(([chemin, data]) => ({ id: chemin.split('/').at(-1), data: () => data })) }
    }
  }
  return { ctx: { auth: { currentUser: uid ? { uid } : null }, db: {}, fb }, ecrits }
}

const tirage = () => { let i = 0; return () => ((i++ * 7) % 31) / 31 }

test('createClass : classe et code en une seule écriture groupée, au nom de l\'enseignant connecté', async () => {
  const { ctx, ecrits } = fauxCtx()
  const { classId, code } = await createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr', className: 'CE1' }, { random: tirage() })
  assert.equal(ecrits.length, 1, 'un seul commit')
  const [classe, codeDoc] = ecrits[0]
  assert.equal(classe.chemin, `classes/${classId}`)
  assert.deepEqual(classe.data, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr', className: 'CE1', teacherUid: 'prof1', code, createdAt: 'SERVER_TIME' })
  assert.equal(codeDoc.chemin, `classCodes/${code}`)
  assert.deepEqual(codeDoc.data, { classId })
  assert.equal(code.length, 6)
  assert.ok([...code].every(c => CODE_ALPHABET.includes(c)))
})

test('createClass : className absent enregistré à null ; nom coupé et nettoyé', async () => {
  const { ctx, ecrits } = fauxCtx()
  await createClass(ctx, { name: '  CE1   A  ', level: 'CE1-CE2', subsystem: 'fr' }, { random: tirage() })
  assert.equal(ecrits[0][0].data.className, null)
  assert.equal(ecrits[0][0].data.name, 'CE1 A')
})

test('createClass : code déjà pris, un autre code est tiré et la création réussit', async () => {
  const pris = Object.assign(new Error('pris'), { code: 'permission-denied' })
  const { ctx, ecrits } = fauxCtx({ commitEchecs: [pris] })
  const { code } = await createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr' }, { random: tirage() })
  assert.equal(ecrits.length, 1)
  assert.equal(ecrits[0][1].chemin, `classCodes/${code}`)
})

test('createClass : au-delà de maxTries, erreur « code-collision »', async () => {
  const pris = () => Object.assign(new Error('pris'), { code: 'permission-denied' })
  const { ctx } = fauxCtx({ commitEchecs: [pris(), pris(), pris()] })
  await assert.rejects(
    createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr' }, { random: tirage(), maxTries: 3 }),
    e => e.code === 'code-collision'
  )
})

test('createClass : autre erreur (réseau) transmise telle quelle, sans nouvel essai', async () => {
  const reseau = Object.assign(new Error('hors ligne'), { code: 'unavailable' })
  const { ctx, ecrits } = fauxCtx({ commitEchecs: [reseau] })
  await assert.rejects(createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr' }), e => e.code === 'unavailable')
  assert.equal(ecrits.length, 0)
})

test('createClass : nom vide refusé avant tout envoi (« invalid-name »), pas pris pour un code déjà pris', async () => {
  const { ctx, ecrits } = fauxCtx()
  await assert.rejects(createClass(ctx, { name: '   ', level: 'CE1-CE2', subsystem: 'fr' }), e => e.code === 'invalid-name')
  assert.equal(ecrits.length, 0)
  assert.match(describeCloudError({ code: 'invalid-name' }).fr, /nom de la classe/)
})

test('createClass : réseau annoncé mais muet (commit sans réponse) → « unavailable » après le délai, sans nouvel essai', { timeout: 2000 }, async () => {
  const { ctx, ecrits } = fauxCtx()
  let commits = 0
  const batchMuet = ctx.fb.writeBatch
  ctx.fb.writeBatch = () => ({ ...batchMuet(), set: () => {}, commit: () => { commits++; return new Promise(() => {}) } })
  await assert.rejects(
    createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr' }, { random: tirage(), timeoutMs: 20 }),
    e => e.code === 'unavailable'
  )
  assert.equal(commits, 1)
  assert.equal(ecrits.length, 0)
})

test('createClass : sans enseignant connecté, erreur « auth/not-signed-in »', async () => {
  const { ctx } = fauxCtx({ uid: null })
  await assert.rejects(createClass(ctx, { name: 'CE1 A', level: 'CE1-CE2', subsystem: 'fr' }), e => e.code === 'auth/not-signed-in')
})

test('listMyClasses : seulement les classes de l\'enseignant, la plus récente d\'abord', async () => {
  const ts = (ms) => ({ toMillis: () => ms })
  const { ctx } = fauxCtx({
    docs: {
      'classes/a': { name: 'Ancienne', teacherUid: 'prof1', code: 'AAAAAA', createdAt: ts(1000) },
      'classes/b': { name: 'Récente', teacherUid: 'prof1', code: 'BBBBBB', createdAt: ts(5000) },
      'classes/c': { name: 'Autre prof', teacherUid: 'prof2', code: 'CCCCCC', createdAt: ts(9000) }
    }
  })
  const classes = await listMyClasses(ctx)
  assert.deepEqual(classes.map(c => [c.id, c.name, c.code]), [['b', 'Récente', 'BBBBBB'], ['a', 'Ancienne', 'AAAAAA']])
})

test('listMyClasses : serveur injoignable → « unavailable », jamais une liste vide tirée du cache', { timeout: 2000 }, async () => {
  const { ctx } = fauxCtx({ docs: {} })
  // Firestore hors ligne : la lecture ordinaire répond avec le cache (vide),
  // la lecture « depuis le serveur » échoue
  ctx.fb.getDocs = async () => ({ docs: [], metadata: { fromCache: true } })
  ctx.fb.getDocsFromServer = async () => { throw Object.assign(new Error('injoignable'), { code: 'unavailable' }) }
  await assert.rejects(listMyClasses(ctx), e => e.code === 'unavailable')
})

test('listMyClasses : serveur muet → « unavailable » après le délai', { timeout: 2000 }, async () => {
  const { ctx } = fauxCtx({ docs: {} })
  ctx.fb.getDocsFromServer = () => new Promise(() => {})
  await assert.rejects(listMyClasses(ctx, { timeoutMs: 20 }), e => e.code === 'unavailable')
})

test('describeCloudError : hors ligne, identifiants, compte existant, mot de passe court, autre', () => {
  assert.match(describeCloudError({ code: 'unavailable' }).fr, /Connexion Internet nécessaire/)
  assert.match(describeCloudError({ code: 'auth/network-request-failed' }).en, /Internet connection needed/)
  assert.match(describeCloudError({ code: 'auth/wrong-password' }).fr, /Courriel ou mot de passe incorrect/)
  assert.match(describeCloudError({ code: 'auth/invalid-credential' }).fr, /Courriel ou mot de passe incorrect/)
  assert.match(describeCloudError({ code: 'auth/email-already-in-use' }).fr, /déjà un compte/)
  assert.match(describeCloudError({ code: 'auth/weak-password' }).fr, /6 caractères/)
  assert.match(describeCloudError(new Error('?')).fr, /Réessayez/)
  assert.match(describeCloudError(undefined).fr, /Réessayez/)
})

test('configFromEnv : configuration complète, ou null s\'il manque une variable', () => {
  const env = { VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'd', VITE_FIREBASE_PROJECT_ID: 'p', VITE_FIREBASE_APP_ID: 'a' }
  assert.deepEqual(configFromEnv(env), { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' })
  assert.equal(configFromEnv({ ...env, VITE_FIREBASE_APP_ID: '' }), null)
  assert.equal(configFromEnv({}), null)
  assert.equal(configFromEnv(undefined), null)
})

test("isRealUser : la connexion anonyme d'un téléphone d'élève n'est pas un compte enseignant", () => {
  assert.equal(isRealUser(null), false)
  assert.equal(isRealUser(undefined), false)
  assert.equal(isRealUser({ uid: 'app1', isAnonymous: true }), false)
  assert.equal(isRealUser({ uid: 'prof1', isAnonymous: false, email: 'a@b.test' }), true)
})
