import React, { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { listStudents, deleteStudent } from '../sync/classService'
import { describeCloudError } from '../sync/teacherService'
import { libelleJeu } from '../data/jeux'
import '../styles/ClassStudents.css'

const formatDate = (iso, language) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')
}

// Élèves d'une classe : points, parties, dernier jeu ; fiche avec le code enfant,
// le détail par jeu et la suppression (sauvegarde en ligne, lot 3). Une seule
// lecture par élève grâce au résumé `stats` ; les scores ne sont lus que pour
// supprimer. États : loading, ok, error.
export default function ClassStudents({ ctx, classe, readOnly = false }) {
  const { language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [status, setStatus] = useState('loading')
  const [students, setStudents] = useState([])
  const [message, setMessage] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setStatus('loading')
    setMessage(null)
    try {
      setStudents(await listStudents(ctx, classe.id))
      setStatus('ok')
    } catch (e) {
      setStatus('error')
      setMessage(describeCloudError(e))
    }
  }, [ctx, classe.id])

  useEffect(() => { load() }, [load])

  const selected = students.find(s => s.id === selectedId) ?? null

  const handleDelete = async () => {
    setBusy(true)
    setMessage(null)
    try {
      await deleteStudent(ctx, classe.id, selected)
      setSelectedId(null)
      setConfirming(false)
      await load()
    } catch (e) {
      setMessage(describeCloudError(e))
    } finally {
      setBusy(false)
    }
  }

  const select = (id) => { setSelectedId(id); setConfirming(false) }

  return (
    <div className="class-students">
      {message && <p className="class-students__message" role="alert">{say(message)}</p>}

      {status === 'loading' && <p className="class-students__hint">{t('Chargement des élèves…', 'Loading pupils…')}</p>}
      {status === 'error' && (
        <button className="class-students__btn" onClick={load}>{t('Réessayer', 'Try again')}</button>
      )}

      {status === 'ok' && students.length === 0 && (
        <p className="class-students__hint">
          {t('Aucun élève n’a encore rejoint cette classe. Code à donner :', 'No pupil has joined this class yet. Code to give:')} <strong>{classe.code}</strong>
        </p>
      )}

      {status === 'ok' && students.length > 0 && (
        <div className="class-students__scroll">
          <table className="class-students__table">
            <thead>
              <tr>
                <th>{t('Élève', 'Pupil')}</th>
                <th>{t('Points', 'Points')}</th>
                <th>{t('Parties', 'Games')}</th>
                <th>{t('Dernier jeu', 'Last game')}</th>
                <th><span className="class-students__sr">{t('Fiche', 'Details')}</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map(s => (
                <tr key={s.id} className={s.id === selectedId ? 'class-students__row--open' : ''}>
                  <td className="class-students__name">{s.pseudonym}</td>
                  <td data-label={t('Points', 'Points')}>{s.stats ? s.stats.points : '—'}</td>
                  <td data-label={t('Parties', 'Games')}>{s.stats ? s.stats.games : '—'}</td>
                  <td data-label={t('Dernier jeu', 'Last game')}>{s.stats?.lastGame ? libelleJeu(s.stats.lastGame, language) : '—'}</td>
                  <td>
                    <button className="class-students__btn class-students__btn--small" onClick={() => select(s.id === selectedId ? null : s.id)}>
                      {t('Fiche', 'Details')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <section className="class-students__card" aria-label={t(`Fiche de ${selected.pseudonym}`, `Details of ${selected.pseudonym}`)}>
          <h4>{selected.pseudonym}</h4>
          {!readOnly && (
            <>
              <p className="class-students__hint">{t('Code enfant, à donner aux parents :', 'Child code, to give to parents:')}</p>
              <p className="class-students__childcode">{selected.childCode}</p>
            </>
          )}

          {!selected.stats || selected.stats.games === 0
            ? <p className="class-students__hint">{t('Pas encore de partie envoyée.', 'No game sent yet.')}</p>
            : (
              <>
                <p className="class-students__hint">
                  {t('Dernière partie :', 'Last game:')} {libelleJeu(selected.stats.lastGame, language)} · {formatDate(selected.stats.lastDate, language)}
                </p>
                <ul className="class-students__games">
                  {Object.entries(selected.stats.byGame ?? {})
                    .sort((a, b) => b[1].points - a[1].points)
                    .map(([jeu, d]) => (
                      <li key={jeu}>
                        <strong>{libelleJeu(jeu, language)}</strong>
                        <span>{t(`${d.games} partie(s) · ${d.points} points · meilleur ${d.best}`, `${d.games} game(s) · ${d.points} points · best ${d.best}`)}</span>
                      </li>
                    ))}
                </ul>
              </>
            )}

          {!readOnly && (!confirming
            ? <button className="class-students__btn class-students__btn--danger" onClick={() => setConfirming(true)} disabled={busy}>
              {t('Supprimer cet élève', 'Delete this pupil')}
            </button>
            : (
              <div className="class-students__confirm" role="alert">
                <p>{t('Cela efface ses scores en ligne et son code enfant, pour de bon. Ses scores restent dans son téléphone.', 'This permanently deletes the online scores and the child code. The scores stay on the pupil’s phone.')}</p>
                <button className="class-students__btn class-students__btn--danger" onClick={handleDelete} disabled={busy}>
                  {busy ? t('Suppression…', 'Deleting…') : t('Supprimer pour de bon', 'Delete for good')}
                </button>
                <button className="class-students__btn class-students__btn--secondary" onClick={() => setConfirming(false)} disabled={busy}>
                  {t('Annuler', 'Cancel')}
                </button>
              </div>
            ))}
        </section>
      )}
    </div>
  )
}
