import React, { useMemo, useRef, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { saveScore, saveUserProgress } from '../db/index'
import EclipseGrid from '../components/EclipseGrid'
import collection from '../data/grilles-maitre.json'
import {
  GAME_TYPE_MASTER_GRID,
  POINTS_PER_WORD,
  masterGridsForLevel,
  matieresOf,
  libelleMatiereGrille,
  libelleLangueGrille,
  toEclipseGame,
  masterGridScore,
  canFinish
} from '../utils/grillesMaitrePlay'
import { libelleNiveau } from '../data/niveaux'
import {
  DibieBadge,
  DibieButton,
  DibieCard,
  DibieEmptyState,
  DibieFeedback,
  DibieGameCard,
  DibieHeader,
  DibieProgress,
  levelClass,
  levelMeta
} from '../components/dibie'
import '../styles/CrosswordGame.css'
import '../styles/MasterGridGame.css'

// Grilles du maître — Préparation aux examens (fiche L16, phase 6, lot B).
// Grilles fixes d'Isaac (src/data/grilles-maitre.json, lot A), affichées par la
// grille des mots croisés (EclipseGrid) rendue de taille variable (P7 a).
// Décisions d'Isaac du 2026-11-09 (cadrage de la phase 6) :
// - carte du tableau de bord élève, élèves seuls (P9 a, D11) ;
// - titre sans nommer d'examen (P11 a) ;
// - comme les mots croisés : mot signalé dès qu'il est juste, 10 points par
//   mot (P10 a) ;
// - `gameType` propre (masterGrid), progression par mot, identifiant = grille
//   + numéro + sens (ex. G017-2V), aucun nouveau badge (P12 a).
// Choix provisoires du developer : docs/grilles-du-maitre.md §8.

const MATIERE_TOUTES = '__toutes__'

export default function MasterGridGame() {
  const { user, language, setCurrentPage } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)
  const level = user?.level || ''

  const grids = useMemo(() => masterGridsForLevel(collection, level, language), [level, language])
  const matieres = matieresOf(grids)
  const [matiere, setMatiere] = useState(MATIERE_TOUTES)
  const shown = matiere === MATIERE_TOUTES ? grids : grids.filter(g => g.matiere === matiere)

  const [gameState, setGameState] = useState('select') // select | playing | finished
  const [masterGrid, setMasterGrid] = useState(null)
  const [game, setGame] = useState(null)
  const [answered, setAnswered] = useState([])
  // Mots déjà comptés, lus et mis à jour immédiatement : une lettre de
  // croisement peut compléter deux mots dans le même événement
  const answeredRef = useRef(new Set())
  // Partie dont le score est enregistré : un seul saveScore par partie
  const savedForRef = useRef(null)
  const [saved, setSaved] = useState(false)

  const title = t('Grilles du maître — Préparation aux examens', 'Master Crosswords — Exam preparation')
  const wordCount = game?.placements.length || 0
  const score = masterGridScore(answered.length)

  const startGrid = (g) => {
    const eg = toEclipseGame(g)
    if (!eg) return
    answeredRef.current = new Set()
    savedForRef.current = null
    setSaved(false)
    setAnswered([])
    setMasterGrid(g)
    setGame(eg)
    setGameState('playing')
  }

  // Score enregistré une seule fois par partie : au dernier mot trouvé, ou à
  // « Terminer » (leçon du lot A de la phase 4 : « Retour » après la fin ne
  // fait pas perdre le score)
  const saveFinalScore = (foundIds) => {
    if (!game || savedForRef.current === game) return
    savedForRef.current = game
    setSaved(true)
    saveScore(user?.id, GAME_TYPE_MASTER_GRID, masterGridScore(foundIds.length), masterGrid.niveau, {
      gridId: masterGrid.id,
      gridTitle: masterGrid.titre,
      matiere: masterGrid.matiere,
      langue: masterGrid.langue,
      statut: masterGrid.statut,
      wordCount,
      wordsFound: foundIds.length
    }).catch(e => console.error('Erreur:', e))
  }

  const handleAnswerCorrect = (wordId) => {
    if (savedForRef.current === game) return
    if (answeredRef.current.has(wordId)) return
    answeredRef.current.add(wordId)
    const found = [...answeredRef.current]
    setAnswered(found)
    saveUserProgress(user?.id, null, true, null, { gameType: GAME_TYPE_MASTER_GRID, itemId: wordId })
      .catch(e => console.error('Erreur:', e))
    if (found.length === wordCount) saveFinalScore(found)
  }

  // Lettre effacée ou remplacée dans un mot trouvé : le mot n'est plus compté
  // (comme les mots croisés), sauf si le score est déjà enregistré.
  // Limite (comme les mots croisés) : la ligne de progression déjà écrite reste.
  const handleAnswerRemoved = (wordId) => {
    if (savedForRef.current === game) return
    if (!answeredRef.current.has(wordId)) return
    answeredRef.current.delete(wordId)
    setAnswered([...answeredRef.current])
  }

  const handleFinish = () => {
    saveFinalScore([...answeredRef.current])
    setGameState('finished')
  }

  const backToList = () => {
    setGameState('select')
    setGame(null)
    setMasterGrid(null)
  }

  const backToDashboard = () => {
    backToList()
    setCurrentPage('studentDashboard')
  }

  const gridLine = (g) => [
    libelleMatiereGrille(g.matiere, language),
    t(`${g.mots.length} mots`, `${g.mots.length} words`),
    libelleLangueGrille(g.langue, language)
  ].join(' · ')

  const meta = levelMeta(level)
  const levelBadge = (lvl) => {
    const m = levelMeta(lvl)
    return (
      <DibieBadge tone={m?.tone ?? 'neutral'} icon={m?.symbol}>
        {libelleNiveau(lvl, language)}
      </DibieBadge>
    )
  }
  const pageClass = `master-grid-page ${levelClass(level)}`.trim()

  if (gameState === 'select') {
    return (
      <div className={pageClass}>
        <DibieCard as="main" padding="lg" className="master-grid-select">
          <h1 className="master-grid-select__title">{title}</h1>
          <p className="master-grid-select__level">
            {t('Niveau', 'Level')} : {levelBadge(level)}
          </p>

          {grids.length === 0 ? (
            <DibieEmptyState
              icon={meta?.symbol ?? '🗂️'}
              message={<span role="status">{t('Pas encore de grille pour ton niveau.', 'No grids for your level yet.')}</span>}
            />
          ) : (
            <>
              <section className="master-grid-select__section" aria-labelledby="master-grid-matiere-label">
                <h2 id="master-grid-matiere-label" className="master-grid-select__label">{t('Matière', 'Subject area')}</h2>
                <div className="master-grid-select__matieres" role="group" aria-labelledby="master-grid-matiere-label">
                  {[MATIERE_TOUTES, ...matieres].map(m => (
                    <DibieButton
                      key={m}
                      variant={matiere === m ? 'primary' : 'secondary'}
                      onClick={() => setMatiere(m)}
                      aria-pressed={matiere === m}
                    >
                      {m === MATIERE_TOUTES ? t('Toutes', 'All') : libelleMatiereGrille(m, language)}
                    </DibieButton>
                  ))}
                </div>
              </section>

              <section className="master-grid-select__section" aria-labelledby="master-grid-list-label">
                <h2 id="master-grid-list-label" className="master-grid-select__label">{t('Grilles', 'Grids')}</h2>
                <ul className="master-grid-list" aria-labelledby="master-grid-list-label">
                  {shown.map(g => (
                    <li key={g.id}>
                      <DibieGameCard
                        className="master-grid-list__item"
                        data-grid={g.id}
                        icon="✏️"
                        name={<span className="master-grid-list__title" lang={g.langue}>{g.titre}</span>}
                        description={<span className="master-grid-list__meta">{gridLine(g)}</span>}
                        onClick={() => startGrid(g)}
                      />
                    </li>
                  ))}
                </ul>
                {grids.some(g => g.langue !== (language === 'fr' ? 'fr' : 'en')) && (
                  <p className="master-grid-select__hint">
                    {t('Chaque grille reste dans la langue où son auteur l\'a écrite.',
                      'Each grid stays in the language its author wrote it in.')}
                  </p>
                )}
              </section>
            </>
          )}

          <DibieButton variant="ghost" icon="←" onClick={backToDashboard}>
            {t('Retour', 'Back')}
          </DibieButton>
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'finished') {
    return (
      <div className={pageClass}>
        <DibieCard as="main" padding="lg" tone="success" className="master-grid-finished">
          <h1 className="master-grid-finished__title"><span aria-hidden="true">🎉 </span>{t('Bravo !', 'Great!')}</h1>
          <p className="master-grid-finished__score">
            <span className="crossword-finished__score-value">{score}</span>
            <span className="master-grid-finished__unit">{t('points', 'points')}</span>
          </p>
          <p className="master-grid-finished__grid" lang={masterGrid?.langue}>{masterGrid?.titre}</p>
          <p className="master-grid-finished__count">
            {t(`${answered.length} mots trouvés sur ${wordCount}`, `${answered.length} of ${wordCount} words found`)}
          </p>
          <div className="master-grid-finished__actions">
            <DibieButton size="lg" fullWidth onClick={backToList}>
              {t('Autre grille', 'Another grid')}
            </DibieButton>
            <DibieButton variant="secondary" fullWidth onClick={backToDashboard}>
              {t('Retour', 'Back')}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  // gameState === 'playing'
  // La grille garde la mise en page des mots croisés (crossword-game__container) :
  // la taille des cases en dépend (EclipseGrid.css, test des 320 px).
  return (
    <div className={`crossword-game master-grid-game ${levelClass(level)}`.trim()}>
      <DibieHeader
        className="master-grid-game__header"
        variant="light"
        logoSize="sm"
        title={title}
        subtitle={[libelleNiveau(masterGrid.niveau, language), libelleMatiereGrille(masterGrid.matiere, language)].join(' · ')}
        actions={
          <DibieBadge tone="neutral" icon="⭐" className="master-grid-game__score">
            {t('Points', 'Points')} : <strong data-testid="mg-score">{score}</strong>
          </DibieBadge>
        }
      />
      <div className="crossword-game__container">
        <EclipseGrid
          game={game}
          language={language}
          onAnswerCorrect={handleAnswerCorrect}
          onAnswerRemoved={handleAnswerRemoved}
          onBack={backToList}
          title={<span lang={masterGrid.langue}>{masterGrid.titre}</span>}
        />
        <DibieCard tone="brand" className="master-grid-game__progress">
          <DibieProgress
            value={answered.length}
            max={wordCount}
            label={t('Mots trouvés', 'Words found')}
            valueText={`${answered.length} / ${wordCount} ${t('mots', 'words')}`}
          />
          {saved && (
            <DibieFeedback tone="success">
              <span className="master-grid-game__done">
                {t(`Grille terminée ! ${score} points enregistrés.`, `Grid complete! ${score} points saved.`)}
              </span>
            </DibieFeedback>
          )}
          {canFinish(answered.length, wordCount) && (
            <DibieButton size="lg" onClick={handleFinish}>
              {t('Terminer', 'Finish')}
            </DibieButton>
          )}
          <p className="master-grid-game__hint">
            {t(`${POINTS_PER_WORD} points par mot trouvé.`, `${POINTS_PER_WORD} points per word found.`)}
          </p>
        </DibieCard>
      </div>
    </div>
  )
}
