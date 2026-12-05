import React, { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { loadFirebase } from '../sync/firebase'
import { describeCloudError, withTimeout, NETWORK_TIMEOUT_MS } from '../sync/teacherService'
import { getChildren, linkChild, readChild, unlinkChild } from '../sync/parentService'
import { weeklyProgress } from '../sync/progression'
import { libelleJeu } from '../data/jeux'
import '../styles/ParentCloud.css'

const DERNIERES = 10

// Session propre au parent (voir loadFirebase)
const connecter = () => withTimeout(loadFirebase('parent'), NETWORK_TIMEOUT_MS)

const formatDate = (iso, language, options) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB', options)
}

// Progrès d'un enfant suivi, en lecture seule. États : loading, ok, error, removed.
function ChildCard({ child, onRemoved }) {
  const { language, isOnline } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [status, setStatus] = useState('loading')
  const [data, setData] = useState(null)
  const [message, setMessage] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setStatus('loading')
    setMessage(null)
    try {
      if (!isOnline) throw Object.assign(new Error('hors ligne'), { code: 'unavailable' })
      setData(await readChild(await connecter(), child))
      setStatus('ok')
    } catch (e) {
      setStatus(e?.code === 'child-removed' ? 'removed' : 'error')
      setMessage(describeCloudError(e))
    }
  }, [child, isOnline])

  useEffect(() => { load() }, [load])

  const handleRemove = async () => {
    setBusy(true)
    setMessage(null)
    try {
      await unlinkChild(await connecter(), child)
      onRemoved()
    } catch (e) {
      setMessage(describeCloudError(e))
      setBusy(false)
    }
  }

  const stats = data?.student?.stats
  const semaines = data ? weeklyProgress(data.scores) : []

  return (
    <article className="parent-cloud__child" aria-label={child.pseudonym}>
      <h3>{data?.student?.pseudonym ?? child.pseudonym}</h3>
      {message && <p className="parent-cloud__message" role="alert">{say(message)}</p>}
      {status === 'loading' && <p className="parent-cloud__hint">{t('Chargement…', 'Loading…')}</p>}

      {status === 'ok' && (
        <>
          <dl className="parent-cloud__totals">
            <div><dt>{t('Points', 'Points')}</dt><dd>{stats?.points ?? 0}</dd></div>
            <div><dt>{t('Parties', 'Games')}</dt><dd>{stats?.games ?? 0}</dd></div>
            <div><dt>{t('Dernière activité', 'Last activity')}</dt><dd>{stats?.lastDate ? formatDate(stats.lastDate, language) : '—'}</dd></div>
          </dl>

          {data.scores.length === 0
            ? <p className="parent-cloud__hint">{t('Pas encore de partie envoyée.', 'No game sent yet.')}</p>
            : (
              <>
                <h4>{t('Par jeu', 'By game')}</h4>
                <ul className="parent-cloud__list">
                  {Object.entries(stats?.byGame ?? {})
                    .sort((a, b) => (b[1]?.points ?? 0) - (a[1]?.points ?? 0))
                    .map(([jeu, d]) => (
                      <li key={jeu}>
                        <strong>{libelleJeu(jeu, language)}</strong>
                        <span>{t(`${d?.games ?? 0} partie(s) · ${d?.points ?? 0} points · meilleur ${d?.best ?? 0}`, `${d?.games ?? 0} game(s) · ${d?.points ?? 0} points · best ${d?.best ?? 0}`)}</span>
                      </li>
                    ))}
                </ul>

                <h4>{t('Les 4 dernières semaines', 'The last 4 weeks')}</h4>
                <ul className="parent-cloud__list">
                  {semaines.map(s => (
                    <li key={s.start}>
                      <strong>{t('Semaine du', 'Week of')} {formatDate(s.start, language, { day: 'numeric', month: 'short' })}</strong>
                      <span>{t(`${s.games} partie(s) · ${s.points} points`, `${s.games} game(s) · ${s.points} points`)}</span>
                    </li>
                  ))}
                </ul>

                <h4>{t('Dernières parties', 'Latest games')}</h4>
                <ul className="parent-cloud__list">
                  {data.scores.slice(0, DERNIERES).map((s, i) => (
                    <li key={`${s.date}-${i}`}>
                      <strong>{libelleJeu(s.gameType, language)}</strong>
                      <span>{s.score} points · {formatDate(s.date, language)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
        </>
      )}

      <div className="parent-cloud__row">
        {(status === 'ok' || status === 'error') && (
          <button className="parent-cloud__btn" onClick={load} disabled={busy}>
            {status === 'ok' ? t('Actualiser', 'Refresh') : t('Réessayer', 'Try again')}
          </button>
        )}
        {!confirming
          ? <button className="parent-cloud__btn parent-cloud__btn--secondary" onClick={() => setConfirming(true)}>{t('Retirer', 'Remove')}</button>
          : (
            <>
              <button className="parent-cloud__btn parent-cloud__btn--danger" onClick={handleRemove} disabled={busy}>{t('Confirmer le retrait', 'Confirm removal')}</button>
              <button className="parent-cloud__btn parent-cloud__btn--secondary" onClick={() => setConfirming(false)} disabled={busy}>{t('Annuler', 'Cancel')}</button>
            </>
          )}
      </div>
    </article>
  )
}

// Section « Mes enfants » de l'espace Parent (sauvegarde en ligne, lot 4).
// Affichée seulement si Firebase est configuré. Firebase n'est chargé que s'il
// y a un enfant à afficher ou à ajouter.
export default function ParentCloud() {
  const { language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [children, setChildren] = useState(getChildren)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  const handleAdd = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await linkChild(await connecter(), code)
      setCode('')
      setChildren(getChildren())
    } catch (err) {
      setMessage(describeCloudError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="parent-cloud" aria-labelledby="parent-cloud-title">
      <h2 id="parent-cloud-title">{t('Mes enfants', 'My children')}</h2>
      {children.map(c => <ChildCard key={`${c.classId}-${c.studentId}`} child={c} onRemoved={() => setChildren(getChildren())} />)}

      <form className="parent-cloud__form" onSubmit={handleAdd}>
        <p className="parent-cloud__hint">{t('Demandez le code enfant (8 signes) à l’enseignant.', 'Ask the teacher for the child code (8 characters).')}</p>
        {message && <p className="parent-cloud__message" role="alert">{say(message)}</p>}
        <label htmlFor="parent-cloud-code">{t('Code enfant', 'Child code')}</label>
        <input id="parent-cloud-code" type="text" autoComplete="off" autoCapitalize="characters" maxLength={12} value={code} onChange={e => setCode(e.target.value)} required />
        <button type="submit" className="parent-cloud__btn" disabled={busy || !code.trim()}>
          {busy ? t('Recherche…', 'Searching…') : t('Ajouter mon enfant', 'Add my child')}
        </button>
      </form>
    </section>
  )
}
