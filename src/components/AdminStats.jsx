import React, { useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { describeCloudError } from '../sync/teacherService'
import { loadAdminStats, schoolsToCsv } from '../sync/adminService'
import '../styles/AdminStats.css'

const TYPES = {
  francophone: ['Francophone', 'French-speaking'],
  anglophone: ['Anglophone', 'English-speaking'],
  bilingue: ['Bilingue', 'Bilingual']
}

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

// Statistiques de l'espace Admin : écoles, classes, élèves actifs (7 jours) et
// parties, par région, type d'école et école. Calculées sur demande : chaque
// calcul relit tous les élèves (quota gratuit). États : idle, loading, ok, error.
export default function AdminStats({ ctx }) {
  const { language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [status, setStatus] = useState('idle')
  const [stats, setStats] = useState(null)
  const [message, setMessage] = useState(null)

  const calculer = async () => {
    setStatus('loading')
    setMessage(null)
    try {
      setStats(await loadAdminStats(ctx))
      setStatus('ok')
    } catch (e) {
      setStatus('error')
      setMessage(describeCloudError(e))
    }
  }

  const inconnu = t('Non renseignée', 'Not specified')
  const nomType = (type) => (type ? t(...(TYPES[type] ?? [type, type])) : inconnu)

  const tableau = (titre, lignes, premiereColonne, nom) => (
    <section className="admin-stats__bloc">
      <h4>{titre}</h4>
      {lignes.length === 0
        ? <p className="admin-stats__hint">—</p>
        : (
          <table className="admin-stats__table">
            <thead>
              <tr>
                <th>{premiereColonne}</th>
                <th>{t('Écoles', 'Schools')}</th>
                <th>{t('Classes', 'Classes')}</th>
                <th>{t('Élèves', 'Pupils')}</th>
                <th>{t('Actifs', 'Active')}</th>
                <th>{t('Parties', 'Games')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(l => (
                <tr key={l.name ?? 'inconnu'}>
                  <td className="admin-stats__name">{nom(l.name)}</td>
                  <td data-label={t('Écoles', 'Schools')}>{l.schools}</td>
                  <td data-label={t('Classes', 'Classes')}>{l.classes}</td>
                  <td data-label={t('Élèves', 'Pupils')}>{l.students}</td>
                  <td data-label={t('Actifs', 'Active')}>{l.activeStudents}</td>
                  <td data-label={t('Parties', 'Games')}>{l.games}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  )

  return (
    <section className="admin-stats" aria-labelledby="admin-stats-title">
      <h3 id="admin-stats-title">{t('Statistiques', 'Statistics')}</h3>
      <p className="admin-stats__hint">
        {t('Écoles, classes et élèves actifs (au moins une partie dans les 7 derniers jours). Chaque calcul relit tous les élèves : environ une lecture par élève, sur 50 000 par jour gratuits.',
          'Schools, classes and active pupils (at least one game in the last 7 days). Each calculation reads all pupils: about one read per pupil, out of 50,000 free reads a day.')}
      </p>
      {message && <p className="admin-stats__message" role="alert">{say(message)}</p>}

      <div className="admin-stats__row">
        <button className="admin-stats__btn" onClick={calculer} disabled={status === 'loading'}>
          {status === 'loading' ? t('Calcul…', 'Calculating…') : status === 'idle' ? t('Calculer les statistiques', 'Calculate statistics') : t('Actualiser', 'Refresh')}
        </button>
        {status === 'ok' && stats.bySchool.length > 0 && (
          <button className="admin-stats__btn admin-stats__btn--secondary" onClick={() => telechargerCsv(`dibie-ecoles-${new Date().toISOString().slice(0, 10)}.csv`, schoolsToCsv(stats))}>
            {t('Exporter le tableau par école (CSV)', 'Export the table by school (CSV)')}
          </button>
        )}
      </div>

      {status === 'ok' && (
        <>
          <dl className="admin-stats__cards">
            <div><dt>{t('Écoles', 'Schools')}</dt><dd>{stats.totals.schools}</dd></div>
            <div><dt>{t('Classes', 'Classes')}</dt><dd>{stats.totals.classes}</dd></div>
            <div><dt>{t('Élèves', 'Pupils')}</dt><dd>{stats.totals.students}</dd></div>
            <div><dt>{t('Élèves actifs', 'Active pupils')}</dt><dd>{stats.totals.activeStudents}</dd></div>
            <div><dt>{t('Parties', 'Games')}</dt><dd>{stats.totals.games}</dd></div>
          </dl>
          {stats.totals.classesWithoutSchool > 0 && (
            <p className="admin-stats__hint">
              {t(`${stats.totals.classesWithoutSchool} classe(s) sans école : comptées dans les classes et les élèves, mais pas dans les écoles.`,
                `${stats.totals.classesWithoutSchool} class(es) without a school: counted in classes and pupils, but not in schools.`)}
            </p>
          )}

          {tableau(t('Par région', 'By region'), stats.byRegion, t('Région', 'Region'), n => n ?? inconnu)}
          {tableau(t('Par type d’école', 'By school type'), stats.byType, t('Type', 'Type'), nomType)}

          <section className="admin-stats__bloc">
            <h4>{t('Par école', 'By school')}</h4>
            <p className="admin-stats__hint">{t('Les écoles sont regroupées par nom et ville, sans tenir compte des accents ni des majuscules. Deux écritures très différentes comptent comme deux écoles.', 'Schools are grouped by name and town, ignoring accents and capitals. Two very different spellings count as two schools.')}</p>
            {stats.bySchool.length === 0
              ? <p className="admin-stats__hint">—</p>
              : (
                <table className="admin-stats__table">
                  <thead>
                    <tr>
                      <th>{t('École', 'School')}</th>
                      <th>{t('Région', 'Region')}</th>
                      <th>{t('Classes', 'Classes')}</th>
                      <th>{t('Élèves', 'Pupils')}</th>
                      <th>{t('Actifs', 'Active')}</th>
                      <th>{t('Parties', 'Games')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.bySchool.map(e => (
                      <tr key={e.key}>
                        <td className="admin-stats__name">{e.name} · {e.town}<br /><span className="admin-stats__sub">{nomType(e.type)}</span></td>
                        <td data-label={t('Région', 'Region')}>{e.region}</td>
                        <td data-label={t('Classes', 'Classes')}>{e.classes}</td>
                        <td data-label={t('Élèves', 'Pupils')}>{e.students}</td>
                        <td data-label={t('Actifs', 'Active')}>{e.activeStudents}</td>
                        <td data-label={t('Parties', 'Games')}>{e.games}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
          </section>
        </>
      )}
    </section>
  )
}
