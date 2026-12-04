import React, { useEffect, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { loadFirebase } from '../sync/firebase'
import {
  signInWithGoogle, signInWithEmail, createEmailAccount, signOut, onTeacherChange, isRealUser,
  createClass, listMyClasses, setClassSchool, describeCloudError
} from '../sync/teacherService'
import { PROFILE_LEVELS, classesOf } from '../db/index'
import { libelleNiveau } from '../data/niveaux'
import ClassStudents from './ClassStudents'
import SchoolFields, { EMPTY_SCHOOL } from './SchoolFields'
import '../styles/TeacherCloud.css'

// Section « Ma classe en ligne » de l'espace Enseignant (sauvegarde en ligne,
// lot 1). Affichée seulement si Firebase est configuré (TeacherDashboard).
// Firebase est chargé à l'ouverture de cette section, jamais pendant un jeu.
// États : loading, signedOut, signedIn, error (avec message).
export default function TeacherCloud() {
  const { language, isOnline } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [ctx, setCtx] = useState(null)
  const [status, setStatus] = useState('loading')
  const [teacher, setTeacher] = useState(null)
  const [classes, setClasses] = useState([])
  // État de la liste : jamais « Aucune classe » si elle n'a pas été lue
  const [classesState, setClassesState] = useState('loading') // loading | ok | error
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [form, setForm] = useState({ name: '', level: 'CE1-CE2', subsystem: 'fr', className: '' })
  const [created, setCreated] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [openClassId, setOpenClassId] = useState(null)
  const [school, setSchool] = useState(EMPTY_SCHOOL)
  // Classe sans école en cours de complément : { id, school } ou null
  const [completing, setCompleting] = useState(null)

  // Chargement de Firebase, puis suivi de la connexion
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
        unsubscribe = onTeacherChange(c, user => {
          setTeacher(isRealUser(user) ? user : null)
          setStatus(isRealUser(user) ? 'signedIn' : 'signedOut')
        })
      })
      .catch(e => {
        if (cancelled) return
        setStatus('error')
        setMessage(describeCloudError(e?.code ? e : { code: 'unavailable' }))
      })
    return () => { cancelled = true; unsubscribe() }
  }, [isOnline, attempt])

  // Classes de l'enseignant connecté
  // Autre compte (ordinateur partagé : la session peut changer dans un autre
  // onglet) : rien du précédent ne reste, surtout pas son école préremplie
  useEffect(() => {
    setSchool(EMPTY_SCHOOL)
    setCompleting(null)
    setClasses([])
    setCreated(null)
    setOpenClassId(null)
  }, [teacher?.uid])

  useEffect(() => {
    if (status !== 'signedIn' || !ctx) return undefined
    let cancelled = false
    setClassesState('loading')
    listMyClasses(ctx)
      .then(list => {
        if (cancelled) return
        setClasses(list)
        setClassesState('ok')
        // Préremplit avec l'école de la classe la plus récente, sans écraser une saisie
        const connue = list.find(c => c.school)?.school
        if (connue) setSchool(s => (s.name ? s : { ...connue }))
      })
      .catch(e => { if (!cancelled) { setClassesState('error'); setMessage(describeCloudError(e)) } })
    return () => { cancelled = true }
  }, [status, ctx, created, attempt, teacher?.uid])

  // Lance une action Firebase ; l'erreur s'affiche en clair
  const run = async (action) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch (e) {
      setMessage(describeCloudError(e))
    } finally {
      setBusy(false)
    }
  }

  const handleSignIn = (e) => { e.preventDefault(); run(() => signInWithEmail(ctx, email, password)) }
  const handleCreateAccount = () => run(() => createEmailAccount(ctx, email, password))
  const handleGoogle = () => run(() => signInWithGoogle(ctx))
  const handleSignOut = () => run(async () => { await signOut(ctx); setClasses([]); setCreated(null); setSchool(EMPTY_SCHOOL); setCompleting(null) })

  const handleCreateClass = (e) => {
    e.preventDefault()
    run(async () => {
      const result = await createClass(ctx, { ...form, school })
      setCreated(result)
      setForm(f => ({ ...f, name: '', className: '' }))
    })
  }

  const handleCompleteSchool = (e) => {
    e.preventDefault()
    run(async () => {
      await setClassSchool(ctx, completing.id, completing.school)
      setCompleting(null)
      setAttempt(n => n + 1)
    })
  }

  const setField = (field, value) => setForm(f => ({
    ...f,
    [field]: value,
    // Niveau ou sous-système changé : la classe précise ne vaut plus
    ...(field === 'level' || field === 'subsystem' ? { className: '' } : {})
  }))

  return (
    <section className="teacher-cloud" aria-labelledby="teacher-cloud-title">
      <h2 id="teacher-cloud-title">{t('Ma classe en ligne', 'My class online')}</h2>

      {message && <p className="teacher-cloud__message" role="alert">{say(message)}</p>}

      {status === 'loading' && <p className="teacher-cloud__hint">{t('Chargement…', 'Loading…')}</p>}

      {status === 'error' && (
        <button className="teacher-cloud__btn" onClick={() => setAttempt(n => n + 1)}>
          {t('Réessayer', 'Try again')}
        </button>
      )}

      {status === 'signedOut' && (
        <form className="teacher-cloud__form" onSubmit={handleSignIn}>
          <p className="teacher-cloud__hint">
            {t('Connectez-vous pour créer vos classes et suivre vos élèves, quel que soit leur téléphone.',
              'Sign in to create your classes and follow your pupils, whatever phone they use.')}
          </p>
          <button type="button" className="teacher-cloud__btn teacher-cloud__btn--google" onClick={handleGoogle} disabled={busy}>
            {t('Se connecter avec Google', 'Sign in with Google')}
          </button>
          <label htmlFor="teacher-cloud-email">{t('Courriel', 'Email')}</label>
          <input id="teacher-cloud-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label htmlFor="teacher-cloud-password">{t('Mot de passe', 'Password')}</label>
          <input id="teacher-cloud-password" type="password" autoComplete="current-password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required />
          <div className="teacher-cloud__row">
            <button type="submit" className="teacher-cloud__btn" disabled={busy}>{t('Se connecter', 'Sign in')}</button>
            <button type="button" className="teacher-cloud__btn teacher-cloud__btn--secondary" onClick={handleCreateAccount} disabled={busy || !email || password.length < 6}>
              {t('Créer un compte', 'Create an account')}
            </button>
          </div>
        </form>
      )}

      {status === 'signedIn' && (
        <>
          <div className="teacher-cloud__row teacher-cloud__account">
            <span>{t('Connecté :', 'Signed in:')} <strong>{teacher?.email ?? teacher?.displayName}</strong></span>
            <button className="teacher-cloud__btn teacher-cloud__btn--secondary" onClick={handleSignOut} disabled={busy}>
              {t('Se déconnecter', 'Sign out')}
            </button>
          </div>

          {created && (
            <p className="teacher-cloud__created" role="status">
              {t('Classe créée. Code à donner aux élèves :', 'Class created. Code to give to pupils:')} <strong className="teacher-cloud__code">{created.code}</strong>
            </p>
          )}

          <h3>{t('Mes classes', 'My classes')}</h3>
          {classesState === 'loading' && <p className="teacher-cloud__hint">{t('Chargement des classes…', 'Loading classes…')}</p>}
          {classesState === 'error' && (
            <button className="teacher-cloud__btn" onClick={() => setAttempt(n => n + 1)}>
              {t('Réessayer', 'Try again')}
            </button>
          )}
          {classesState === 'ok' && (classes.length === 0
            ? <p className="teacher-cloud__hint">{t('Aucune classe pour le moment.', 'No class yet.')}</p>
            : (
              <ul className="teacher-cloud__classes">
                {classes.map(c => (
                  <li key={c.id} className="teacher-cloud__class">
                    <span className="teacher-cloud__class-name">{c.name}</span>
                    <span className="teacher-cloud__class-level">
                      {libelleNiveau(c.level, c.subsystem === 'en' ? 'en' : 'fr')}{c.className ? ` · ${c.className}` : ''}
                    </span>
                    <span className="teacher-cloud__code" aria-label={t(`Code de classe ${c.code}`, `Class code ${c.code}`)}>{c.code}</span>
                    <button className="teacher-cloud__btn teacher-cloud__btn--secondary" aria-expanded={openClassId === c.id} onClick={() => setOpenClassId(openClassId === c.id ? null : c.id)}>
                      {openClassId === c.id ? t('Masquer les élèves', 'Hide pupils') : t('Voir les élèves', 'View pupils')}
                    </button>
                    {c.school
                      ? <span className="teacher-cloud__school">{c.school.name} · {c.school.town}</span>
                      : completing?.id !== c.id && (
                        <button className="teacher-cloud__btn" onClick={() => setCompleting({ id: c.id, school: { ...school } })}>
                          {t('Compléter l’école', 'Add the school')}
                        </button>
                      )}
                    {!c.school && completing?.id === c.id && (
                      <form className="teacher-cloud__form teacher-cloud__school-form" onSubmit={handleCompleteSchool}>
                        <p className="teacher-cloud__hint">{t('Vérifiez bien : l’école ne pourra plus être modifiée ici.', 'Check carefully: the school cannot be changed here afterwards.')}</p>
                        <SchoolFields idPrefix={`ecole-${c.id}`} value={completing.school} onChange={value => setCompleting({ id: c.id, school: value })} />
                        <div className="teacher-cloud__row">
                          <button type="submit" className="teacher-cloud__btn" disabled={busy}>{t('Enregistrer l’école', 'Save the school')}</button>
                          <button type="button" className="teacher-cloud__btn teacher-cloud__btn--secondary" onClick={() => setCompleting(null)} disabled={busy}>{t('Annuler', 'Cancel')}</button>
                        </div>
                      </form>
                    )}
                    {openClassId === c.id && <ClassStudents ctx={ctx} classe={c} />}
                  </li>
                ))}
              </ul>
              ))}

          <form className="teacher-cloud__form" onSubmit={handleCreateClass}>
            <h3>{t('Créer une classe', 'Create a class')}</h3>
            <label htmlFor="teacher-cloud-class-name">{t('Nom de la classe', 'Class name')}</label>
            <input id="teacher-cloud-class-name" type="text" maxLength={40} value={form.name} onChange={e => setField('name', e.target.value)} required />
            <label htmlFor="teacher-cloud-level">{t('Niveau', 'Level')}</label>
            <select id="teacher-cloud-level" value={form.level} onChange={e => setField('level', e.target.value)}>
              {PROFILE_LEVELS.map(l => <option key={l} value={l}>{libelleNiveau(l, language)}</option>)}
            </select>
            <label htmlFor="teacher-cloud-subsystem">{t('Sous-système', 'Subsystem')}</label>
            <select id="teacher-cloud-subsystem" value={form.subsystem} onChange={e => setField('subsystem', e.target.value)}>
              <option value="fr">{t('Francophone', 'French-speaking')}</option>
              <option value="en">{t('Anglophone', 'English-speaking')}</option>
            </select>
            <label htmlFor="teacher-cloud-class">{t('Classe (facultatif)', 'Class (optional)')}</label>
            <select id="teacher-cloud-class" value={form.className} onChange={e => setField('className', e.target.value)}>
              <option value="">{t('Non précisée', 'Not specified')}</option>
              {classesOf(form.level, form.subsystem).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <SchoolFields idPrefix="teacher-cloud-school" value={school} onChange={setSchool} />
            <button type="submit" className="teacher-cloud__btn" disabled={busy}>{t('Créer la classe', 'Create the class')}</button>
            <p className="teacher-cloud__hint">
              {t('Donnez le code de classe aux élèves : ils l’entreront une seule fois.',
                'Give the class code to your pupils: they will type it only once.')}
            </p>
          </form>
        </>
      )}
    </section>
  )
}
