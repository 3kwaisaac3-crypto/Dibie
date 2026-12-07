import React, { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { describeCloudError } from '../sync/teacherService'
import { loadAdminStats, listLicenses, saveLicense, schoolsToCsv } from '../sync/adminService'
import { LICENSE_STATUSES, cleanLicense, cleanNewSchool, licenseId, licenseState, schoolsWithLicences } from '../sync/license'
import '../styles/AdminStats.css'

const TYPES = {
  francophone: ['Francophone', 'French-speaking'],
  anglophone: ['Anglophone', 'English-speaking'],
  bilingue: ['Bilingue', 'Bilingual']
}

const ETATS = {
  none: ['Non défini', 'Not set'],
  pilot: ['Pilote (gratuit)', 'Pilot (free)'],
  active: ['Actif', 'Active'],
  expiring: ['Expire bientôt', 'Expiring soon'],
  expired: ['Expiré', 'Expired'],
  suspended: ['Suspendu', 'Suspended']
}

const STATUTS = { pilote: ['Pilote (gratuit)', 'Pilot (free)'], actif: ['Actif (payant)', 'Active (paid)'], suspendu: ['Suspendu', 'Suspended'] }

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

// Statistiques et abonnements de l'espace Admin : écoles, classes, élèves actifs
// (7 jours), parties, et l'état de la licence de chaque école. Calculés sur
// demande : chaque calcul relit tous les élèves (quota gratuit). Suivi seulement :
// une école expirée ou suspendue continue de fonctionner.
// États : idle, loading, ok, error.
export default function AdminStats({ ctx }) {
  const { language } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const say = (m) => (language === 'fr' ? m.fr : m.en)

  const [status, setStatus] = useState('idle')
  const [stats, setStats] = useState(null)
  const [licences, setLicences] = useState({})
  const [message, setMessage] = useState(null)
  // Formulaire d'abonnement ouvert : { key, name, town, status, startDate, endDate, note }
  const [edition, setEdition] = useState(null)
  const [enregistrement, setEnregistrement] = useState(false)
  const formulaire = useRef(null)
  const ouverte = edition ? (edition.nouvelle ? 'nouvelle' : edition.key) : null

  // À l'ouverture du formulaire (ou pour une autre école), l'écran y descend et le focus y va
  useEffect(() => {
    if (!ouverte || !formulaire.current) return
    formulaire.current.scrollIntoView?.({ block: 'center' })
    formulaire.current.querySelector('input, select')?.focus({ preventScroll: true })
  }, [ouverte])

  const calculer = async () => {
    setStatus('loading')
    setMessage(null)
    setEdition(null)
    try {
      const [s, l] = await Promise.all([loadAdminStats(ctx), listLicenses(ctx)])
      setStats(s)
      setLicences(l)
      setStatus('ok')
    } catch (e) {
      setStatus('error')
      setMessage(describeCloudError(e))
    }
  }

  const ouvrir = (ecole) => {
    const l = licences[licenseId(ecole.key)]
    setMessage(null)
    setEdition({
      key: ecole.key, name: ecole.name, town: ecole.town,
      status: l?.status ?? 'pilote', startDate: l?.startDate ?? '', endDate: l?.endDate ?? '', note: l?.note ?? ''
    })
  }

  const ajouterEcole = () => {
    setMessage(null)
    setEdition({ nouvelle: true, key: null, name: '', town: '', status: 'pilote', startDate: '', endDate: '', note: '' })
  }

  const enregistrer = async (e) => {
    e.preventDefault()
    setEnregistrement(true)
    setMessage(null)
    let ecole = edition
    try {
      // École ajoutée à la main : nom et ville vérifiés, clé calculée comme pour les classes
      if (edition.nouvelle) ecole = { ...edition, ...cleanNewSchool(edition) }
      await saveLicense(ctx, ecole, edition)
    } catch (err) {
      setMessage(describeCloudError(err))
      setEnregistrement(false)
      return
    }
    // Enregistré : on met l'écran à jour tout de suite, puis on relit sans bloquer
    const { status: statut, startDate, endDate, note } = cleanLicense(edition)
    setLicences(l => ({ ...l, [licenseId(ecole.key)]: { status: statut, startDate, endDate, note, schoolName: ecole.name, town: ecole.town } }))
    setEdition(null)
    setEnregistrement(false)
    listLicenses(ctx).then(setLicences).catch(() => {})
  }

  const inconnu = t('Non renseignée', 'Not specified')
  const nomType = (type) => (type ? t(...(TYPES[type] ?? [type, type])) : inconnu)
  const etatDe = (ecole) => licenseState(licences[licenseId(ecole.key)] ?? null)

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

  const ecoles = stats ? schoolsWithLicences(stats.bySchool, licences) : []
  const comptes = stats ? Object.fromEntries(Object.keys(ETATS).map(k => [k, ecoles.filter(e => etatDe(e).state === k).length])) : {}

  return (
    <section className="admin-stats" aria-labelledby="admin-stats-title">
      <h3 id="admin-stats-title">{t('Statistiques et abonnements', 'Statistics and subscriptions')}</h3>
      <p className="admin-stats__hint">
        {t('Écoles, classes et élèves actifs (au moins une partie dans les 7 derniers jours). Chaque calcul relit tous les élèves : environ une lecture par élève, sur 50 000 par jour gratuits.',
          'Schools, classes and active pupils (at least one game in the last 7 days). Each calculation reads all pupils: about one read per pupil, out of 50,000 free reads a day.')}
      </p>
      {message && !edition && <p className="admin-stats__message" role="alert">{say(message)}</p>}

      <div className="admin-stats__row">
        <button className="admin-stats__btn" onClick={calculer} disabled={status === 'loading'}>
          {status === 'loading' ? t('Calcul…', 'Calculating…') : status === 'idle' ? t('Calculer les statistiques', 'Calculate statistics') : t('Actualiser', 'Refresh')}
        </button>
        {status === 'ok' && ecoles.length > 0 && (
          <button className="admin-stats__btn admin-stats__btn--secondary" onClick={() => telechargerCsv(`dibie-ecoles-${new Date().toISOString().slice(0, 10)}.csv`, schoolsToCsv(stats, licences))}>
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

          <h4>{t('Abonnements', 'Subscriptions')}</h4>
          <dl className="admin-stats__cards admin-stats__cards--licences">
            {Object.keys(ETATS).map(k => (
              <div key={k} className={`admin-stats__etat admin-stats__etat--${k}`}><dt>{t(...ETATS[k])}</dt><dd>{comptes[k]}</dd></div>
            ))}
          </dl>
          <p className="admin-stats__hint">{t('Suivi seulement : une école expirée ou suspendue continue de fonctionner. Choisissez « Abonnement » sur une école pour noter son statut, ses dates et une remarque (montant, contact…).', 'Tracking only: an expired or suspended school keeps working. Choose “Subscription” on a school to record its status, its dates and a note (amount, contact…).')}</p>

          {tableau(t('Par région', 'By region'), stats.byRegion, t('Région', 'Region'), n => n ?? inconnu)}
          {tableau(t('Par type d’école', 'By school type'), stats.byType, t('Type', 'Type'), nomType)}

          <section className="admin-stats__bloc">
            <h4>{t('Par école', 'By school')}</h4>
            <p className="admin-stats__hint">{t('Les écoles sont regroupées par nom et ville, sans tenir compte des accents ni des majuscules. Deux écritures très différentes comptent comme deux écoles.', 'Schools are grouped by name and town, ignoring accents and capitals. Two very different spellings count as two schools.')}</p>
            <p className="admin-stats__hint">{t('Une classe sans école n’apparaît pas ici : l’enseignant peut compléter l’école de sa classe. Pour noter l’abonnement d’une école qui n’a encore aucune classe en ligne, ajoutez-la.', 'A class without a school does not appear here: the teacher can complete the school of their class. To record the subscription of a school with no online class yet, add it.')}</p>
            <div className="admin-stats__row">
              <button className="admin-stats__btn admin-stats__btn--secondary" onClick={ajouterEcole} disabled={enregistrement}>
                {t('Ajouter une école', 'Add a school')}
              </button>
            </div>
            {ecoles.length === 0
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
                      <th>{t('Abonnement', 'Subscription')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ecoles.map(e => {
                      const { state, daysLeft } = etatDe(e)
                      const l = licences[licenseId(e.key)]
                      return (
                        <tr key={e.key}>
                          <td className="admin-stats__name">{e.name} · {e.town}<br /><span className="admin-stats__sub">{nomType(e.type)}</span></td>
                          <td data-label={t('Région', 'Region')}>{e.region ?? inconnu}</td>
                          <td data-label={t('Classes', 'Classes')}>{e.classes}</td>
                          <td data-label={t('Élèves', 'Pupils')}>{e.students}</td>
                          <td data-label={t('Actifs', 'Active')}>{e.activeStudents}</td>
                          <td data-label={t('Parties', 'Games')}>{e.games}</td>
                          <td data-label={t('Abonnement', 'Subscription')}>
                            <span className={`admin-stats__badge admin-stats__etat--${state}`}>{t(...ETATS[state])}</span>
                            {l?.endDate && <span className="admin-stats__sub"> {t('fin', 'ends')} {l.endDate}{state === 'expiring' ? ` (${daysLeft} ${t('j', 'd')})` : ''}</span>}
                            {l?.note && <span className="admin-stats__sub admin-stats__note"> {l.note}</span>}
                            <br />
                            <button className="admin-stats__btn admin-stats__btn--small admin-stats__btn--secondary" onClick={() => ouvrir(e)}>
                              {t('Abonnement', 'Subscription')}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
          </section>

          {edition && (
            <form ref={formulaire} className="admin-stats__form" onSubmit={enregistrer} aria-label={edition.nouvelle ? t('Ajouter une école', 'Add a school') : t(`Abonnement de ${edition.name}`, `Subscription of ${edition.name}`)}>
              <h4>{edition.nouvelle ? t('Ajouter une école', 'Add a school') : `${t('Abonnement', 'Subscription')} : ${edition.name} · ${edition.town}`}</h4>
              {message && <p className="admin-stats__message" role="alert">{say(message)}</p>}
              {edition.nouvelle && (
                <>
                  <label htmlFor="admin-stats-ecole">{t('Nom de l’école', 'School name')}</label>
                  <input id="admin-stats-ecole" type="text" maxLength={80} required value={edition.name} onChange={e => setEdition({ ...edition, name: e.target.value })} />
                  <label htmlFor="admin-stats-ville">{t('Ville', 'Town')}</label>
                  <input id="admin-stats-ville" type="text" maxLength={60} required value={edition.town} onChange={e => setEdition({ ...edition, town: e.target.value })} />
                  <p className="admin-stats__hint">{t('Écrivez le nom et la ville comme l’enseignant les saisira pour sa classe : l’école et ses classes seront alors regroupées.', 'Write the name and town as the teacher will enter them for their class: the school and its classes will then be grouped.')}</p>
                </>
              )}
              <label htmlFor="admin-stats-statut">{t('Statut', 'Status')}</label>
              <select id="admin-stats-statut" value={edition.status} onChange={e => setEdition({ ...edition, status: e.target.value })}>
                {LICENSE_STATUSES.map(s => <option key={s} value={s}>{t(...STATUTS[s])}</option>)}
              </select>
              <label htmlFor="admin-stats-debut">{t('Début', 'Start')}</label>
              <input id="admin-stats-debut" type="date" value={edition.startDate} onChange={e => setEdition({ ...edition, startDate: e.target.value })} />
              <label htmlFor="admin-stats-fin">{t('Fin', 'End')}</label>
              <input id="admin-stats-fin" type="date" value={edition.endDate} onChange={e => setEdition({ ...edition, endDate: e.target.value })} />
              <label htmlFor="admin-stats-note">{t('Remarque (200 signes au plus)', 'Note (200 characters at most)')}</label>
              <textarea id="admin-stats-note" rows={3} maxLength={200} value={edition.note} onChange={e => setEdition({ ...edition, note: e.target.value })} />
              <div className="admin-stats__row">
                <button type="submit" className="admin-stats__btn" disabled={enregistrement}>{enregistrement ? t('Enregistrement…', 'Saving…') : t('Enregistrer', 'Save')}</button>
                <button type="button" className="admin-stats__btn admin-stats__btn--secondary" onClick={() => setEdition(null)} disabled={enregistrement}>{t('Annuler', 'Cancel')}</button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  )
}
