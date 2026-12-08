import React, { useState, useEffect, useRef } from 'react'
import { useAppStore } from '../stores/appStore'
import { getVocabByLevel, getVocabByLevelAndSubject, getAllLevels, saveUserProgress, saveScore } from '../db/index'
import EclipseGrid from '../components/EclipseGrid'
import { crosswordSubjects, defaultCrosswordSubject, createCrosswordGame } from '../utils/crosswordLayout'
import { newSeed, isValidSeed } from '../utils/wordSearchGame'
import { MATIERES, MATIERE_TOUTES, filtrerParMatiere, libelleMatiere, libelleSujet, titreDeGrille } from '../data/sujets-matieres'
import { libelleNiveau } from '../data/niveaux'
import {
  DibieBadge,
  DibieButton,
  DibieCard,
  DibieEmptyState,
  DibieHeader,
  DibieModal,
  DibieProgress,
  levelClass,
  levelMeta
} from '../components/dibie'
import '../styles/CrosswordGame.css'

// Valeurs internes en français (moteur, scores enregistrés) ; seul l'affichage est traduit
const PUZZLE_TYPES = ['Bilingue', 'Français', 'Anglais']
const PUZZLE_TYPES_EN = { Bilingue: 'Bilingual', 'Français': 'French', Anglais: 'English' }

export default function CrosswordGame() {
  const { user, language, setCurrentPage, crosswordMatiere } = useAppStore()
  const typeLabel = (type) => (language === 'fr' ? type : PUZZLE_TYPES_EN[type])
  // Matière du filtre : ne change que les sujets affichés et le sujet par défaut.
  // Valeur de départ lue une fois : réglée par le raccourci du tableau de bord.
  const [matiere, setMatiere] = useState(crosswordMatiere || MATIERE_TOUTES)
  // Lue après le calcul asynchrone de la liste : toujours la matière courante
  const matiereRef = useRef(matiere)
  matiereRef.current = matiere
  const [levels, setLevels] = useState([])
  const [level, setLevel] = useState(user?.level || '')
  const [subject, setSubject] = useState('')
  const [puzzleType, setPuzzleType] = useState('Bilingue')
  const [gameState, setGameState] = useState('select')
  const [vocabulary, setVocabulary] = useState([])
  // Niveau et sujet auxquels vocabulary correspond (chargement asynchrone)
  const [vocabularyKey, setVocabularyKey] = useState('')
  // Grille en cours (createCrosswordGame) et numéro de grille saisi
  const [game, setGame] = useState(null)
  // Au moins une lettre saisie dans la grille (fourni par EclipseGrid)
  const [hasLetters, setHasLetters] = useState(false)
  // Petite boîte de confirmation avant d'abandonner une partie commencée
  const [confirmNewGrid, setConfirmNewGrid] = useState(false)
  const cancelNewGridRef = useRef(null)
  const [seedInput, setSeedInput] = useState('')
  const [seedError, setSeedError] = useState(false)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState([])
  // Mots réellement placés dans la grille (au plus 10), fournis par EclipseGrid
  const [placedCount, setPlacedCount] = useState(0)
  // Mots déjà comptés, lus et mis à jour immédiatement : une lettre de
  // croisement peut compléter deux mots dans le même événement
  const answeredRef = useRef(new Set())
  // Sujets du niveau choisi : [{ subject, playable }] (playable = au moins
  // 2 mots placés pour le type choisi) ; null tant que le calcul n'est pas fait
  const [subjectList, setSubjectList] = useState(null)
  // Niveau pour lequel subjectList a été calculée
  const [subjectListLevel, setSubjectListLevel] = useState(null)
  // Niveau pour lequel le sujet par défaut a déjà été choisi
  const subjectLevelRef = useRef(null)

  // Charger les niveaux disponibles depuis les données
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const lvls = await getAllLevels()
      if (cancelled) return
      setLevels(lvls)
      // Niveau du profil s'il existe dans les données, sinon le premier
      setLevel(prev => (lvls.includes(prev) ? prev : lvls[0] || ''))
    }
    load()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (gameState !== 'select') return
    if (!level) return
    if (!subject) {
      setVocabulary([])
      setVocabularyKey('')
      return
    }
    // Un chargement dépassé (choix changé entre-temps) n'écrase pas le suivant
    let cancelled = false
    const loadVocab = async () => {
      let words = []
      try {
        const data = await getVocabByLevelAndSubject(level, subject)
        // Toutes les entrées du sujet : les mots de la grille sont tirés au hasard
        words = (data && data.length > 0) ? data : []
      } catch (err) {
        console.error('Erreur:', err)
      }
      if (cancelled) return
      setVocabulary(words)
      setVocabularyKey(`${level}|${subject}`)
    }
    loadVocab()
    return () => { cancelled = true }
  }, [level, subject, gameState])

  // Sujets du niveau, grisés s'ils sont injouables (voir isPlayableCrossword)
  useEffect(() => {
    if (gameState !== 'select') return
    if (!level) return
    let cancelled = false
    const check = async () => {
      let list = []
      try {
        list = crosswordSubjects(await getVocabByLevel(level), puzzleType)
      } catch (err) {
        console.error('Erreur:', err)
      }
      if (cancelled) return
      setSubjectList(list)
      setSubjectListLevel(level)
      // Premier affichage ou changement de niveau : sujet jouable par défaut parmi
      // ceux de la matière (changement de matière : voir chooseMatiere).
      // Changement de type seul : le choix est gardé, même s'il devient grisé.
      if (subjectLevelRef.current !== level) {
        subjectLevelRef.current = level
        setSubject(prev => defaultCrosswordSubject(filtrerParMatiere(list, matiereRef.current), prev))
      }
    }
    check()
    return () => { cancelled = true }
  }, [level, puzzleType, gameState])

  // Matière et sujet changent ensemble : aucun affichage intermédiaire
  const chooseMatiere = (id) => {
    setMatiere(id)
    setSubject(prev => defaultCrosswordSubject(filtrerParMatiere(subjectList || [], id), prev))
  }

  // Sujets de la matière choisie. En anglais, triés selon le nom affiché :
  // l'ordre ne sert ici qu'à l'affichage, le sujet par défaut ne change pas.
  const subjectsOfMatiere = subjectList === null ? null : filtrerParMatiere(subjectList, matiere)
  const displayedSubjects = (subjectsOfMatiere || []).slice()
  if (language !== 'fr') {
    displayedSubjects.sort((a, b) => libelleSujet(a.subject, language).localeCompare(libelleSujet(b.subject, language), 'en'))
  }
  // Pas de message tant que la liste ou le vocabulaire ne correspondent pas au
  // choix courant : il serait faux pendant le calcul
  const listReady = subjectsOfMatiere !== null && subjectListLevel === level
  const vocabularyReady = vocabularyKey === `${level}|${subject}`
  const emptyMatiere = listReady && subjectsOfMatiere.length === 0 && matiere !== MATIERE_TOUTES
  const noPlayableSubject = listReady && !emptyMatiere && !subjectsOfMatiere.some(s => s.playable)
  const subjectUnavailable = listReady && subject !== '' &&
    !subjectsOfMatiere.some(s => s.subject === subject && s.playable)
  const canStart = listReady && vocabularyReady && vocabulary.length > 0 && subject !== '' && !subjectUnavailable

  // Lance la grille de cette graine ; indisponible (rare) si aucun tirage
  // ne place au moins 2 mots
  const startGame = (seed) => {
    const g = createCrosswordGame(vocabulary, puzzleType, seed)
    setScore(0)
    setAnswered([])
    setPlacedCount(0)
    answeredRef.current = new Set()
    setHasLetters(false)
    setConfirmNewGrid(false)
    setGame(g)
    setGameState(g ? 'playing' : 'unavailable')
  }

  const handleStartGame = () => {
    if (!canStart) return
    const text = seedInput.trim()
    if (text === '') {
      setSeedError(false)
      startGame(newSeed())
      return
    }
    const seed = /^\d+$/.test(text) ? Number(text) : NaN
    if (!isValidSeed(seed)) {
      setSeedError(true)
      return
    }
    setSeedError(false)
    startGame(seed)
  }

  const startNewGrid = () => {
    setSeedInput('')
    setSeedError(false)
    startGame(newSeed())
  }

  // En cours de partie, avec au moins une lettre saisie ou un mot trouvé :
  // demander confirmation ; partie vide, terminée ou indisponible : directement
  const handleNewGrid = () => {
    if (gameState === 'playing' && (hasLetters || answered.length > 0)) {
      setConfirmNewGrid(true)
      return
    }
    startNewGrid()
  }

  // Focus sur « Non, continuer » à l'ouverture de la boîte (choix le plus sûr)
  useEffect(() => {
    if (confirmNewGrid) cancelNewGridRef.current?.focus()
  }, [confirmNewGrid])

  const handleAnswerCorrect = async (wordId) => {
    if (answeredRef.current.has(wordId)) return
    answeredRef.current.add(wordId)
    setScore(prev => prev + 10)
    setAnswered(prev => [...prev, wordId])
    try {
      await saveUserProgress(user?.id, wordId, true, 30)
    } catch (e) {
      console.error('Erreur:', e)
    }
  }

  // Lettre effacée ou remplacée dans un mot trouvé : le mot n'est plus compté.
  // Limite : l'enregistrement déjà fait par saveUserProgress n'est pas supprimé.
  const handleAnswerRemoved = (wordId) => {
    if (!answeredRef.current.has(wordId)) return
    answeredRef.current.delete(wordId)
    setScore(prev => prev - 10)
    setAnswered(prev => prev.filter(id => id !== wordId))
  }

  const handleFinishGame = async () => {
    try {
      await saveScore(user?.id, 'crossword', score, level, {
        subject,
        puzzleType,
        seed: game?.seed,
        requestedSeed: game?.requestedSeed
      })
    } catch (e) {
      console.error('Erreur:', e)
    }
    setGameState('finished')
  }

  // « Retour » qui quitte l'activité : retour au tableau de bord élève
  // (décision d'Isaac du 2026-11-01, Q2, qui remplace celle du 2026-10-09).
  // Les retours internes (grille -> écran de choix) ne changent pas.
  const handleBackToDashboard = () => {
    setGameState('select')
    setCurrentPage('studentDashboard')
  }

  const fr = language === 'fr'
  const pageClass = (base) => `${base} ${levelClass(level)}`.trim()

  if (gameState === 'select') {
    return (
      <div className={pageClass('crossword-select')}>
        <DibieCard as="main" padding="lg" className="crossword-select__container">
          <h1 className="crossword-select__title">{fr ? 'Mots croisés' : 'Crossword'}</h1>

          <section className="crossword-select__section" aria-labelledby="crossword-type-label">
            <h2 id="crossword-type-label" className="crossword-select__label">{fr ? 'Type de Puzzle' : 'Puzzle Type'}</h2>
            <div className="crossword-select__options" role="group" aria-labelledby="crossword-type-label">
              {PUZZLE_TYPES.map(t => (
                <DibieButton
                  key={t}
                  variant={puzzleType === t ? 'primary' : 'secondary'}
                  className={`crossword-select__btn ${puzzleType === t ? 'active' : ''}`.trim()}
                  onClick={() => setPuzzleType(t)}
                  aria-pressed={puzzleType === t}
                >
                  {typeLabel(t)}
                </DibieButton>
              ))}
            </div>
          </section>

          <section className="crossword-select__section" aria-labelledby="crossword-level-label">
            <h2 id="crossword-level-label" className="crossword-select__label">{fr ? 'Niveau' : 'Level'}</h2>
            <div className="crossword-select__options" role="group" aria-labelledby="crossword-level-label">
              {levels.map(l => {
                const meta = levelMeta(l)
                return (
                  <DibieButton
                    key={l}
                    variant={level === l ? 'primary' : 'secondary'}
                    icon={meta?.symbol}
                    className={`crossword-select__btn ${level === l ? 'active' : ''}`.trim()}
                    onClick={() => setLevel(l)}
                    aria-pressed={level === l}
                  >
                    {libelleNiveau(l, language)}
                  </DibieButton>
                )
              })}
            </div>
          </section>

          <section className="crossword-select__section" aria-labelledby="crossword-matiere-label">
            <h2 id="crossword-matiere-label" className="crossword-select__label">{fr ? 'Matière' : 'Subject area'}</h2>
            <div className="crossword-select__options crossword-select__matieres" role="group" aria-labelledby="crossword-matiere-label">
              {MATIERES.map(m => (
                <DibieButton
                  key={m.id}
                  variant={matiere === m.id ? 'primary' : 'secondary'}
                  className={`crossword-select__btn ${matiere === m.id ? 'active' : ''}`.trim()}
                  onClick={() => chooseMatiere(m.id)}
                  aria-pressed={matiere === m.id}
                >
                  {libelleMatiere(m.id, language)}
                </DibieButton>
              ))}
            </div>
          </section>

          <section className="crossword-select__section" aria-labelledby="crossword-sujet-label">
            <h2 id="crossword-sujet-label" className="crossword-select__label">{fr ? 'Sujet' : 'Topic'}</h2>
            {emptyMatiere && (
              <p className="crossword-select__empty" role="status">
                <span aria-hidden="true">🗂️ </span>
                {fr
                  ? `Aucun sujet en ${libelleMatiere(matiere, language)} pour le niveau ${level}. Choisis une autre matière ou un autre niveau.`
                  : `No topics in ${libelleMatiere(matiere, language)} for ${libelleNiveau(level, language)}. Choose another subject area or level.`}
              </p>
            )}
            <div className="crossword-select__grid">
              {displayedSubjects.map(({ subject: s, playable }) => (
                <button
                  key={s}
                  type="button"
                  className={`crossword-select__subject ${subject === s ? 'active' : ''}`.trim()}
                  onClick={() => setSubject(s)}
                  disabled={!playable}
                  aria-pressed={subject === s}
                >
                  {libelleSujet(s, language)}
                  {!playable && (
                    <span className="crossword-select__soon">
                      {fr ? 'bientôt disponible' : 'coming soon'}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>

          <section className="crossword-select__section">
            <label className="crossword-select__label" htmlFor="crossword-seed">
              {fr ? 'Numéro de grille (facultatif)' : 'Grid number (optional)'}
            </label>
            <input
              id="crossword-seed"
              className={`crossword-select__seed ${seedError ? 'is-invalid' : ''}`.trim()}
              type="text"
              inputMode="numeric"
              value={seedInput}
              onChange={e => setSeedInput(e.target.value)}
              placeholder={fr ? 'Laisser vide pour une nouvelle grille' : 'Leave empty for a new grid'}
              aria-describedby="crossword-seed-hint"
              aria-invalid={seedError}
            />
            <p id="crossword-seed-hint" className={`crossword-select__seed-hint ${seedError ? 'is-error' : ''}`.trim()}>
              {seedError && <span aria-hidden="true">⚠ </span>}
              {seedError
                ? (fr ? 'Numéro invalide : un nombre entier de 0 à 4294967295.' : 'Invalid number: a whole number from 0 to 4294967295.')
                : (fr
                    ? 'Avec la même version de l\'application, le même numéro, le même niveau, le même type et le même sujet donnent la même grille.'
                    : 'With the same version of the app, the same number, level, type and topic give the same grid.')}
            </p>
          </section>

          <DibieButton size="lg" fullWidth className="crossword-select__start" onClick={handleStartGame} disabled={!canStart}>
            {fr ? 'Commencer' : 'Start'}
          </DibieButton>
          <DibieButton variant="ghost" icon="←" className="crossword-select__back" onClick={handleBackToDashboard}>
            {fr ? 'Retour' : 'Back'}
          </DibieButton>
          {noPlayableSubject && (
            <p className="crossword-select__hint">
              {fr
                ? 'Aucun sujet ne permet encore une grille pour ce niveau et ce type.'
                : 'No topic can make a grid yet for this level and type.'}
            </p>
          )}
          {!noPlayableSubject && subjectUnavailable && (
            <p className="crossword-select__hint">
              {fr
                ? 'Pas assez de mots pour une grille sur ce sujet : choisis un autre sujet.'
                : 'Not enough words for a grid on this topic: choose another topic.'}
            </p>
          )}
          {/* Filet de sécurité */}
          {subject !== '' && listReady && vocabularyReady && !subjectUnavailable && vocabulary.length === 0 && (
            <p className="crossword-select__hint">
              {fr ? 'Aucun mot disponible pour ce niveau/sujet.' : 'No words available for this level/topic.'}
            </p>
          )}
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'unavailable') {
    return (
      <div className={pageClass('crossword-finished')}>
        <DibieCard as="main" padding="lg" className="crossword-finished__container">
          <h1 className="crossword-select__title">{fr ? 'Mots croisés' : 'Crossword'}</h1>
          <DibieEmptyState
            icon="🧩"
            message={
              <span role="status">
                {fr
                  ? 'Cette grille n\'est pas disponible pour le moment. Essaie une nouvelle grille.'
                  : 'This grid is not available right now. Try a new grid.'}
              </span>
            }
          />
          <div className="crossword-finished__actions">
            <DibieButton size="lg" fullWidth className="crossword-finished__button" onClick={handleNewGrid}>
              {fr ? 'Nouvelle grille' : 'New grid'}
            </DibieButton>
            <DibieButton variant="secondary" fullWidth className="crossword-finished__button" onClick={() => setGameState('select')}>
              {fr ? 'Retour' : 'Back'}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'playing') {
    return (
      <div className={pageClass('crossword-game')}>
        <DibieHeader
          variant="light"
          logoSize="sm"
          className="crossword-game__header"
          title={`${libelleNiveau(level, language)} (${typeLabel(puzzleType)})`}
          subtitle={<span className="crossword-game__seed">{fr ? 'Grille n°' : 'Grid no.'} {game?.seed}</span>}
          actions={
            <DibieBadge tone="neutral" icon="⭐" className="crossword-game__score">
              Score : <strong>{score}</strong>
            </DibieBadge>
          }
        />
        <div className="crossword-game__container">
          {game ? (
            <>
              <EclipseGrid
                game={game}
                language={language}
                onAnswerCorrect={handleAnswerCorrect}
                onAnswerRemoved={handleAnswerRemoved}
                onBack={() => setGameState('select')}
                onWordsPlaced={setPlacedCount}
                onLettersChange={setHasLetters}
                subject={titreDeGrille(game, subject, language)}
              />
              <DibieCard tone="brand" className="crossword-game__progress">
                <DibieProgress
                  value={answered.length}
                  max={placedCount}
                  label={fr ? 'Mots trouvés' : 'Words found'}
                  valueText={`${answered.length} / ${placedCount} ${fr ? 'mots' : 'words'}`}
                />
                <div className="crossword-game__actions">
                  {placedCount > 0 && answered.length >= Math.floor(placedCount * 0.7) && (
                    <DibieButton variant="success" className="crossword-game__finish" onClick={handleFinishGame}>
                      {fr ? 'Terminer' : 'Finish'}
                    </DibieButton>
                  )}
                  <DibieButton variant="secondary" className="crossword-game__new" onClick={handleNewGrid}>
                    {fr ? 'Nouvelle grille' : 'New grid'}
                  </DibieButton>
                </div>
              </DibieCard>
              {confirmNewGrid && (
                <DibieModal
                  open
                  role="alertdialog"
                  className="crossword-confirm"
                  title={fr ? 'Nouvelle grille ?' : 'New grid?'}
                  closeLabel={fr ? 'Fermer' : 'Close'}
                  onClose={() => setConfirmNewGrid(false)}
                  actions={
                    <>
                      <DibieButton ref={cancelNewGridRef} variant="secondary" className="crossword-confirm__cancel" onClick={() => setConfirmNewGrid(false)}>
                        {fr ? 'Non, continuer' : 'No, keep playing'}
                      </DibieButton>
                      <DibieButton className="crossword-confirm__ok" onClick={startNewGrid}>
                        {fr ? 'Oui, nouvelle grille' : 'Yes, new grid'}
                      </DibieButton>
                    </>
                  }
                >
                  <p id="crossword-confirm-text">
                    {fr
                      ? 'Abandonner cette grille et en commencer une nouvelle ? Les mots trouvés ne seront pas comptés.'
                      : 'Leave this grid and start a new one? The words you found will not be counted.'}
                  </p>
                </DibieModal>
              )}
            </>
          ) : (
            <DibieEmptyState className="crossword-game__loading" icon="🧩" message={fr ? 'Aucun mot' : 'No words'} />
          )}
        </div>
      </div>
    )
  }

  if (gameState === 'finished') {
    return (
      <div className={pageClass('crossword-finished')}>
        <DibieCard as="main" padding="lg" tone="success" className="crossword-finished__container">
          <h1 className="crossword-select__title"><span aria-hidden="true">🎉 </span>{fr ? 'Bravo !' : 'Great!'}</h1>
          <p className="crossword-finished__score">
            <span className="crossword-finished__score-value">{score}</span>
            <span className="crossword-finished__unit">{fr ? 'points' : 'points'}</span>
          </p>
          <p className="crossword-finished__seed">
            {fr ? 'Grille n°' : 'Grid no.'} {game?.seed} · {libelleSujet(subject, language)}
          </p>
          <div className="crossword-finished__actions">
            <DibieButton size="lg" fullWidth className="crossword-finished__button" onClick={handleNewGrid}>
              {fr ? 'Nouvelle grille' : 'New grid'}
            </DibieButton>
            <DibieButton variant="secondary" fullWidth className="crossword-finished__button" onClick={handleBackToDashboard}>
              {fr ? 'Retour' : 'Back'}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }
}
