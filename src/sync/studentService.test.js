// Rattachement d'un profil élève à sa classe (sauvegarde en ligne, lot 2).
// Firebase est remplacé par un faux en mémoire, passé dans ctx : aucun réseau.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { joinClass, rejoinWithChildCode, ensureDeviceUser } from './studentService.js'
import { describeCloudError } from './teacherService.js'
import { CODE_ALPHABET } from './codes.js'

// docs : documents existants par chemin ; commitEchecs : erreurs levées aux
// premiers commits (un code enfant déjà pris donne permission-denied)
function fauxCtx({ uid = 'app1', docs = {}, commitEchecs = [], getDocMuet = false } = {}) {
  const ecrits = []
  const lectures = []
  const misAJour = []
  let auto = 0
  let connexionsAnonymes = 0
  const auth = { currentUser: uid ? { uid, isAnonymous: true } : null }
  const fb = {
    collection: (db, ...segments) => ({ chemin: segments.join('/') }),
    doc: (dbOuCollection, ...segments) => segments.length
      ? { chemin: segments.join('/'), id: segments.at(-1) }
      : { chemin: `${dbOuCollection.chemin}/auto${++auto}`, id: `auto${auto}` },
    serverTimestamp: () => 'SERVER_TIME',
    arrayUnion: (...valeurs) => ({ arrayUnion: valeurs }),
    signInAnonymously: async (a) => { connexionsAnonymes++; a.currentUser = { uid: 'anon-nouveau', isAnonymous: true }; return { user: a.currentUser } },
    getDoc: (ref) => {
      lectures.push(ref.chemin)
      if (getDocMuet) return new Promise(() => {})
      const data = docs[ref.chemin]
      return Promise.resolve({ exists: () => data !== undefined, data: () => data, id: ref.id })
    },
    updateDoc: async (ref, data) => { misAJour.push({ chemin: ref.chemin, data }) },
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
    }
  }
  return { ctx: { auth, db: {}, fb }, ecrits, lectures, misAJour, connexions: () => connexionsAnonymes }
}

const PROFIL = { id: 'prof_x', name: 'Awa', level: 'CE1-CE2', class: 'CE1', subsystem: 'fr' }
const AVEC_CLASSE = { 'classCodes/K7M2PX': { classId: 'c1' } }
const tirage = () => { let i = 0; return () => ((i++ * 7) % 31) / 31 }

test('joinClass : code mal formé → invalid-code, aucune lecture', async () => {
  for (const saisie of ['k7m 2po', 'K7M2P', '']) {
    const { ctx, lectures } = fauxCtx({ docs: AVEC_CLASSE })
    await assert.rejects(joinClass(ctx, PROFIL, saisie), e => e.code === 'invalid-code', saisie)
    assert.deepEqual(lectures, [])
  }
})

test('joinClass : code inconnu → class-not-found', async () => {
  const { ctx, ecrits } = fauxCtx({ docs: AVEC_CLASSE })
  await assert.rejects(joinClass(ctx, PROFIL, 'Q3W4ER'), e => e.code === 'class-not-found')
  assert.equal(ecrits.length, 0)
})

test('joinClass : « k7m-2px » rejoint la classe de K7M2PX, élève et code enfant en une écriture', async () => {
  const { ctx, ecrits, lectures } = fauxCtx({ docs: AVEC_CLASSE })
  const r = await joinClass(ctx, PROFIL, ' k7m-2px ', { random: tirage() })
  assert.deepEqual(lectures, ['classCodes/K7M2PX'])
  assert.equal(ecrits.length, 1)
  const [eleve, code] = ecrits[0]
  assert.equal(eleve.chemin, `classes/c1/students/${r.studentId}`)
  assert.deepEqual(eleve.data, {
    pseudonym: 'Awa', level: 'CE1-CE2', class: 'CE1', subsystem: 'fr',
    classCode: 'K7M2PX', childCode: r.childCode,
    deviceUids: ['app1'], parentUids: [], createdAt: 'SERVER_TIME'
  })
  assert.equal(code.chemin, `childCodes/${r.childCode}`)
  assert.deepEqual(code.data, { classId: 'c1', studentId: r.studentId })
  assert.equal(r.childCode.length, 8)
  assert.ok([...r.childCode].every(c => CODE_ALPHABET.includes(c)))
  assert.deepEqual(r, { classId: 'c1', studentId: r.studentId, childCode: r.childCode, classCode: 'K7M2PX' })
})

test('joinClass : profil sans classe précise → class null', async () => {
  const { ctx, ecrits } = fauxCtx({ docs: AVEC_CLASSE })
  await joinClass(ctx, { ...PROFIL, class: undefined }, 'K7M2PX', { random: tirage() })
  assert.equal(ecrits[0][0].data.class, null)
})

test('joinClass : sans utilisateur, connexion anonyme d\'abord', async () => {
  const { ctx, ecrits, connexions } = fauxCtx({ uid: null, docs: AVEC_CLASSE })
  await joinClass(ctx, PROFIL, 'K7M2PX', { random: tirage() })
  assert.equal(connexions(), 1)
  assert.deepEqual(ecrits[0][0].data.deviceUids, ['anon-nouveau'])
})

test('ensureDeviceUser : garde l\'utilisateur courant (enseignant sur le même téléphone)', async () => {
  const { ctx, connexions } = fauxCtx({ uid: 'prof1' })
  assert.equal(await ensureDeviceUser(ctx), 'prof1')
  assert.equal(connexions(), 0)
})

test('ensureDeviceUser : attend la lecture de la connexion gardée avant de décider', async () => {
  const { ctx, connexions } = fauxCtx({ uid: null })
  ctx.auth.authStateReady = async () => { ctx.auth.currentUser = { uid: 'gardé', isAnonymous: true } }
  assert.equal(await ensureDeviceUser(ctx), 'gardé')
  assert.equal(connexions(), 0)
})

test('joinClass : code enfant déjà pris (permission-denied) → autre code, puis succès', async () => {
  const pris = Object.assign(new Error('pris'), { code: 'permission-denied' })
  const { ctx, ecrits } = fauxCtx({ docs: AVEC_CLASSE, commitEchecs: [pris] })
  const r = await joinClass(ctx, PROFIL, 'K7M2PX', { random: tirage() })
  assert.equal(ecrits.length, 1)
  assert.equal(ecrits[0][1].chemin, `childCodes/${r.childCode}`)
})

test('joinClass : réseau muet → unavailable après le délai', { timeout: 2000 }, async () => {
  const { ctx } = fauxCtx({ docs: AVEC_CLASSE, getDocMuet: true })
  await assert.rejects(joinClass(ctx, PROFIL, 'K7M2PX', { timeoutMs: 20 }), e => e.code === 'unavailable')
})

test('rejoinWithChildCode : ajoute l\'uid courant à deviceUids, avec le code enfant comme preuve', async () => {
  const { ctx, misAJour } = fauxCtx({ uid: 'app2' })
  await rejoinWithChildCode(ctx, { classId: 'c1', studentId: 's1', childCode: 'ABCD2345', classCode: 'K7M2PX' })
  assert.deepEqual(misAJour, [{ chemin: 'classes/c1/students/s1', data: { deviceUids: { arrayUnion: ['app2'] }, joinCode: 'ABCD2345' } }])
})

test('messages : code de classe mal tapé, classe inconnue', () => {
  assert.match(describeCloudError({ code: 'invalid-code' }).fr, /code de classe/)
  assert.match(describeCloudError({ code: 'class-not-found' }).fr, /Aucune classe/)
  assert.match(describeCloudError({ code: 'class-not-found' }).en, /No class/)
})

test('joinClass : réponse perdue puis nouvel essai avec « resume » → même élève, pas de doublon', async () => {
  const essais = []
  const premier = fauxCtx({ docs: AVEC_CLASSE, commitEchecs: [Object.assign(new Error('muet'), { code: 'unavailable' })] })
  await assert.rejects(joinClass(premier.ctx, PROFIL, 'K7M2PX', { random: tirage(), onAttempt: r => essais.push(r) }), e => e.code === 'unavailable')
  assert.equal(essais.length, 1)
  // l'écriture est finalement arrivée au serveur : l'élève existe
  const resume = essais[0]
  const second = fauxCtx({ docs: { ...AVEC_CLASSE, [`classes/c1/students/${resume.studentId}`]: { deviceUids: ['app1'] } } })
  const r = await joinClass(second.ctx, PROFIL, 'K7M2PX', { resume })
  assert.deepEqual(r, { classId: 'c1', studentId: resume.studentId, childCode: resume.childCode, classCode: 'K7M2PX' })
  assert.equal(second.ecrits.length, 0)
})

test('joinClass : « resume » alors que l\'élève n\'existe pas → même identifiant et même code enfant réécrits', async () => {
  const resume = { classId: 'c1', studentId: 'stud1', childCode: 'ABCD2345', classCode: 'K7M2PX' }
  const { ctx, ecrits } = fauxCtx({ docs: AVEC_CLASSE })
  const r = await joinClass(ctx, PROFIL, 'K7M2PX', { resume })
  assert.equal(r.studentId, 'stud1')
  assert.equal(r.childCode, 'ABCD2345')
  assert.equal(ecrits[0][0].chemin, 'classes/c1/students/stud1')
})

test('ensureDeviceUser : deux appels en même temps → une seule connexion anonyme, le même identifiant', async () => {
  let connexions = 0
  const auth = { currentUser: null }
  const ctx = { auth, db: {}, fb: { signInAnonymously: async (a) => { const n = ++connexions; await new Promise(r => setImmediate(r)); a.currentUser = { uid: `anon-${n}`, isAnonymous: true }; return { user: a.currentUser } } } }
  const [x, y] = await Promise.all([ensureDeviceUser(ctx), ensureDeviceUser(ctx)])
  assert.equal(connexions, 1)
  assert.equal(x, y)
  assert.equal(x, auth.currentUser.uid)
})

test('ensureDeviceUser : après une connexion anonyme échouée, un nouvel appel réessaie', async () => {
  let essais = 0
  const auth = { currentUser: null }
  const ctx = { auth, db: {}, fb: { signInAnonymously: async (a) => { if (++essais === 1) throw Object.assign(new Error('x'), { code: 'unavailable' }); a.currentUser = { uid: 'anon', isAnonymous: true }; return { user: a.currentUser } } } }
  await assert.rejects(ensureDeviceUser(ctx), e => e.code === 'unavailable')
  assert.equal(await ensureDeviceUser(ctx), 'anon')
})
