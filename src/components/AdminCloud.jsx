import React, { useEffect, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { loadFirebase } from '../sync/firebase'
import { signInWithGoogle, signInWithEmail, signOut, onTeacherChange, isRealUser, describeCloudError } from '../sync/teacherService'
import { listAllClasses, listClassScores, scoresToCsv } from '../sync/adminService'
import { libelleNiveau } from '../data/niveaux'
import ClassStudents from './ClassStudents'
import AdminStats from './AdminStats'
import '../styles/AdminCloud.css'

// Télécharge un fichier texte (le CSV est fabriqué dans le téléphone ou l'ordinateur)
function telechargerCsv(nom, contenu) {
  const url = URL.createObjectURL(new Blob([contenu], { type: 'text/csv;charset=utf-8' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nom
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(url)
}

// Vue admin en lecture seule (sauvegarde en ligne, lot 3) : toutes les classes
// du pilote, leurs élèves, export CSV des scores d'une classe. Affichée
// seulement si Firebase est configuré. Il faut un compte (Google ou courriel)
// dont l'identifiant a son document `admins/{uid}` dans la console Firebase.
// États : loading, signedOut, signedIn, error ; liste : loading, ok, denied, error.
export default function AdminCloud() {
  const { language, isOnline } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [ctx, setCtx] = useState(null)
  const [status, setStatus] = useState('loading')
  const [user, setUser] = useState(null)
  const [classes, setClasses] = useState([])
  const [classesState, setClassesState] = useState('loading')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [openClassId, setOpenClassId] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let unsubscribe = () => {}
    let cancelled = false
    if (!isOnline) {
      setStatus('error')
      setMessage(describeCloudError({ code: 'unavailable' }))
      return undefined
    }
    setStatus('loading')
    setMessage(null)
    loadFirebase()
      .then(c => {
        if (cancelled) return
        setCtx(c)
        unsubscribe = onTeacherChange(c, u => {
          setUser(isRealUser(u) ? u : null)
          setStatus(isRealUser(u) ? 'signedIn' : 'signedOut')
        })
      })
      .catch(e => { if (!cancelled) { setStatus('error'); setMessage(describeCloudError(e)) } })
    return () => { cancelled = true; unsubscribe() }
  }, [isOnline, attempt])

  useEffect(() => {
    if (status !== 'signedIn' || !ctx) return undefined
    let cancelled = false
    setClassesState('loading')
    listAllClasses(ctx)
      .then(list => { if (!cancelled) { setClasses(list); setClassesState('ok'); setMessage(null) } })
      .catch(e => {
        if (cancelled) return
        if (e?.code === 'permission-denied') {
          setClassesState('denied')
          setMessage(describeCloudError({ code: 'not-admin' }))
        } else {
          setClassesState('error')
          setMessage(describeCloudError(e))
        }
      })
    return () => { cancelled = true }
  }, [status, ctx, attempt])

  const run = async (action) => {
    setBusy(true)
    setMessage(null)
    try { await action() } catch (e) { setMessage(describeCloudError(e)) } finally { setBusy(false) }
  }

  const handleSignIn = (e) => { e.preventDefault(); run(() => signInWithEmail(ctx, email, password)) }
  const handleGoogle = () => run(() => signInWithGoogle(ctx))
  const handleSignOut = () => run(async () => { await signOut(ctx); setClasses([]); setOpenClassId(null) })

  const handleExport = (classe) => run(async () => {
    const lignes = await listClassScores(ctx, classe.id)
    telechargerCsv(`dibie-${classe.code}-${new Date().toISOString().slice(0, 10)}.csv`, scoresToCsv(classe, lignes))
  })

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(user.uid)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="admin-cloud" aria-labelledby="admin-cloud-title">
      <h2 id="admin-cloud-title">{t('Classes en ligne (lecture seule)', 'Online classes (read only)')}</h2>

      {message && <p className="admin-cloud__message" role="alert">{say(message)}</p>}
      {status === 'loading' && <p className="admin-cloud__hint">{t('Chargement…', 'Loading…')}</p>}
      {status === 'error' && <button className="admin-cloud__btn" onClick={() => setAttempt(n => n + 1)}>{t('Réessayer', 'Try again')}</button>}

      {status === 'signedOut' && (
        <form className="admin-cloud__form" onSubmit={handleSignIn}>
          <p className="admin-cloud__hint">{t('Connectez-vous avec le compte administrateur.', 'Sign in with the administrator account.')}</p>
          <button type="button" className="admin-cloud__btn" onClick={handleGoogle} disabled={busy}>{t('Se connecter avec Google', 'Sign in with Google')}</button>
          <label htmlFor="admin-cloud-email">{t('Courriel', 'Email')}</label>
          <input id="admin-cloud-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label htmlFor="admin-cloud-password">{t('Mot de passe', 'Password')}</label>
          <input id="admin-cloud-password" type="password" autoComplete="current-password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="submit" className="admin-cloud__btn" disabled={busy}>{t('Se connecter', 'Sign in')}</button>
        </form>
      )}

      {status === 'signedIn' && (
        <>
          <div className="admin-cloud__row">
            <span>{t('Connecté :', 'Signed in:')} <strong>{user?.email ?? user?.displayName}</strong></span>
            <button className="admin-cloud__btn admin-cloud__btn--secondary" onClick={handleSignOut} disabled={busy}>{t('Se déconnecter', 'Sign out')}</button>
          </div>

          {classesState === 'loading' && <p className="admin-cloud__hint">{t('Chargement des classes…', 'Loading classes…')}</p>}
          {classesState === 'error' && <button className="admin-cloud__btn" onClick={() => setAttempt(n => n + 1)}>{t('Réessayer', 'Try again')}</button>}

          {classesState === 'denied' && (
            <div className="admin-cloud__denied">
              <p className="admin-cloud__hint">
                {t('Pour devenir administrateur, créez dans la console Firebase le document admins/ avec cet identifiant :', 'To become an administrator, create the document admins/ in the Firebase console with this identifier:')}
              </p>
              <p className="admin-cloud__uid" aria-label={t('Identifiant de ce compte', 'Identifier of this account')}>{user?.uid}</p>
              <button className="admin-cloud__btn admin-cloud__btn--secondary" onClick={handleCopy}>
                {copied ? t('Copié', 'Copied') : t('Copier', 'Copy')}
              </button>
            </div>
          )}

          {classesState === 'ok' && (
            <button className="admin-cloud__btn admin-cloud__btn--secondary admin-cloud__jump" onClick={() => document.getElementById('admin-stats-title')?.scrollIntoView({ block: 'start' })}>
              {t('Aller aux statistiques et abonnements ↓', 'Go to statistics and subscriptions ↓')}
            </button>
          )}

          {classesState === 'ok' && (classes.length === 0
            ? <p className="admin-cloud__hint">{t('Aucune classe en ligne pour le moment.', 'No online class yet.')}</p>
            : (
              <ul className="admin-cloud__classes">
                {classes.map(c => (
                  <li key={c.id} className="admin-cloud__class">
                    <span className="admin-cloud__class-name">{c.name}</span>
                    <span className="admin-cloud__class-level">
                      {libelleNiveau(c.level, c.subsystem === 'en' ? 'en' : 'fr')}{c.className ? ` · ${c.className}` : ''} · {t('enseignant', 'teacher')} {String(c.teacherUid).slice(0, 6)}
                    </span>
                    <span className="admin-cloud__code">{c.code}</span>
                    <span className="admin-cloud__school">
                      {c.school
                        ? `${c.school.name} · ${c.school.town} · ${c.school.region} · ${c.school.type}`
                        : t('École non renseignée', 'School not specified')}
                    </span>
                    <button className="admin-cloud__btn admin-cloud__btn--secondary" aria-expanded={openClassId === c.id} onClick={() => setOpenClassId(openClassId === c.id ? null : c.id)}>
                      {openClassId === c.id ? t('Masquer les élèves', 'Hide pupils') : t('Voir les élèves', 'View pupils')}
                    </button>
                    {openClassId === c.id && (
                      <div className="admin-cloud__panel">
                        <ClassStudents ctx={ctx} classe={c} readOnly />
                        <button className="admin-cloud__btn" onClick={() => handleExport(c)} disabled={busy}>
                          {busy ? t('Export…', 'Exporting…') : t('Exporter les scores de la classe (CSV)', 'Export the class scores (CSV)')}
                        </button>
                        <p className="admin-cloud__hint">{t('L’export lit tous les scores de la classe : à utiliser avec modération (quota gratuit).', 'The export reads all the class scores: use sparingly (free quota).')}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              ))}

          {classesState === 'ok' && <AdminStats ctx={ctx} />}
        </>
      )}
    </section>
  )
}
