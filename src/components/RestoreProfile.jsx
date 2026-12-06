import React, { useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { loadFirebase } from '../sync/firebase'
import { describeCloudError, withTimeout, NETWORK_TIMEOUT_MS } from '../sync/teacherService'
import { restoreProfile } from '../sync/restoreService'
import '../styles/RestoreProfile.css'

// « J'ai déjà un profil sur un autre téléphone » (sauvegarde en ligne, lot 5) :
// le code enfant rend le profil, sa classe et ses scores. Chargé à part, depuis
// l'écran des profils, seulement si Firebase est configuré.
export default function RestoreProfile({ onRestored }) {
  const { language, isOnline } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [code, setCode] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage(null)
    if (!isOnline) {
      setMessage(describeCloudError({ code: 'unavailable' }))
      return
    }
    setBusy(true)
    try {
      const ctx = await withTimeout(loadFirebase(), NETWORK_TIMEOUT_MS)
      const { profile } = await restoreProfile(ctx, code)
      onRestored(profile)
    } catch (err) {
      setMessage(describeCloudError(err))
      setBusy(false)
    }
  }

  return (
    <form className="restore-profile" onSubmit={handleSubmit}>
      <p className="restore-profile__hint">{t('Tape ton code enfant (8 signes). Demande-le à ton enseignant ou à tes parents.', 'Type your child code (8 characters). Ask your teacher or your parents.')}</p>
      {message && <p className="restore-profile__message" role="alert">{say(message)}</p>}
      <label htmlFor="restore-profile-code">{t('Code enfant', 'Child code')}</label>
      <input id="restore-profile-code" type="text" autoComplete="off" autoCapitalize="characters" maxLength={12} value={code} onChange={e => setCode(e.target.value)} required />
      <button type="submit" className="restore-profile__btn" disabled={busy || !code.trim()}>
        {busy ? t('Recherche…', 'Searching…') : t('Retrouver mon profil', 'Get my profile back')}
      </button>
    </form>
  )
}
