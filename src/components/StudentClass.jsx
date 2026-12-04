import React, { useEffect, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { getProfile, ensureScoreIds, setProfileCloud } from '../db/index'
import { loadFirebase } from '../sync/firebase'
import { describeCloudError } from '../sync/teacherService'
import { joinClass } from '../sync/studentService'
import { pendingCount, REMOVED_KEY } from '../sync/scoreSync'
import { runSyncOnce } from '../sync/syncScheduler'
import '../styles/StudentClass.css'

// Dernier rattachement commencé et pas terminé (réponse perdue, stockage
// plein…) : au nouvel essai, on reprend le même élève au lieu d'en créer un autre
const JOIN_KEY = 'dibieJoinPending'
const lireReprise = (profileId) => {
  try {
    const r = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null')
    return r?.profileId === profileId ? r : null
  } catch { return null }
}
const noterReprise = (profileId, r) => { try { localStorage.setItem(JOIN_KEY, JSON.stringify({ profileId, ...r })) } catch { /* sans effet */ } }
const effacerReprise = () => { try { localStorage.removeItem(JOIN_KEY) } catch { /* sans effet */ } }

// Section « Ma classe » du tableau de bord élève (sauvegarde en ligne, lot 2).
// Affichée seulement si Firebase est configuré. Les jeux ne l'attendent jamais.
export default function StudentClass() {
  const { user, language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [cloud, setCloud] = useState(() => getProfile(user?.id)?.cloud ?? null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  // Élève retiré de sa classe par l'enseignant : expliqué une seule fois (la clé
  // est effacée après l'affichage, pas pendant le rendu)
  const [message, setMessage] = useState(() => {
    try { return localStorage.getItem(REMOVED_KEY) === user?.id ? describeCloudError({ code: 'student-removed' }) : null } catch { return null }
  })
  useEffect(() => {
    try { if (localStorage.getItem(REMOVED_KEY) === user?.id) localStorage.removeItem(REMOVED_KEY) } catch { /* sans effet */ }
  }, [user?.id])
  const [pending, setPending] = useState(() => (cloud ? pendingCount({ ...user, cloud }) : 0))

  const refresh = (c = cloud) => setPending(c ? pendingCount({ ...user, cloud: c }) : 0)

  // L'envoi en arrière-plan prévient l'écran : compteur à jour après chaque envoi,
  // et retour au formulaire si l'enseignant a supprimé l'élève
  useEffect(() => {
    const auRetrait = (e) => {
      // Deux profils sur un téléphone : seul le profil retiré affiche le message
      if (e.detail?.profileId !== user?.id) return
      const c = getProfile(user?.id)?.cloud ?? null
      setCloud(c)
      if (c) return
      setPending(0)
      setMessage(describeCloudError({ code: 'student-removed' }))
      try { localStorage.removeItem(REMOVED_KEY) } catch { /* sans effet */ }
    }
    const auEnvoi = () => {
      const c = getProfile(user?.id)?.cloud ?? null
      setPending(c ? pendingCount({ ...user, cloud: c }) : 0)
    }
    window.addEventListener('dibie:profile-detached', auRetrait)
    window.addEventListener('dibie:sync-done', auEnvoi)
    return () => {
      window.removeEventListener('dibie:profile-detached', auRetrait)
      window.removeEventListener('dibie:sync-done', auEnvoi)
    }
  }, [user])

  const handleJoin = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const ctx = await loadFirebase()
      const profile = getProfile(user.id) ?? user
      const result = await joinClass(ctx, profile, code, { resume: lireReprise(user.id), onAttempt: r => noterReprise(user.id, r) })
      ensureScoreIds()
      const nouveau = { classId: result.classId, studentId: result.studentId, childCode: result.childCode, classCode: result.classCode }
      // Enregistrement local impossible (stockage plein) : on le dit, sans
      // effacer la reprise, pour que le prochain essai retrouve le même élève
      if (!setProfileCloud(user.id, nouveau)) throw Object.assign(new Error('stockage'), { code: 'storage-full' })
      effacerReprise()
      setCloud(nouveau)
      refresh(nouveau)
      // Deux passages : un envoi déjà en cours a pu être calculé avant le rattachement
      await runSyncOnce()
      if (pendingCount({ ...user, cloud: nouveau }) > 0) await runSyncOnce()
      refresh(nouveau)
    } catch (err) {
      setMessage(describeCloudError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleSendNow = async () => {
    setBusy(true)
    setMessage(null)
    const r = await runSyncOnce()
    if (r.error) setMessage(describeCloudError({ code: r.error }))
    refresh()
    setBusy(false)
  }

  return (
    <section className="student-class" aria-labelledby="student-class-title">
      <h2 id="student-class-title">{t('Ma classe', 'My class')}</h2>
      {message && <p className="student-class__message" role="alert">{say(message)}</p>}

      {!cloud && (
        <form className="student-class__form" onSubmit={handleJoin}>
          <label htmlFor="student-class-code">{t('Code de classe', 'Class code')}</label>
          <input
            id="student-class-code" type="text" autoComplete="off" autoCapitalize="characters"
            maxLength={12} value={code} onChange={e => setCode(e.target.value)} required
          />
          <button type="submit" className="student-class__btn" disabled={busy || !code.trim()}>
            {busy ? t('Envoi…', 'Sending…') : t('Rejoindre ma classe', 'Join my class')}
          </button>
        </form>
      )}

      {cloud && (
        <div className="student-class__joined">
          <p><strong>{t('Classe', 'Class')} {cloud.classCode}</strong></p>
          <p className="student-class__status" role="status">
            {pending === 0
              ? t('Tous tes scores sont envoyés.', 'All your scores are sent.')
              : t(`${pending} score(s) en attente de réseau.`, `${pending} score(s) waiting for a connection.`)}
          </p>
          {pending > 0 && (
            <button type="button" className="student-class__btn" onClick={handleSendNow} disabled={busy}>
              {busy ? t('Envoi…', 'Sending…') : t('Envoyer maintenant', 'Send now')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
