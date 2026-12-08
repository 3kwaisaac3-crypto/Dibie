import React, { useRef, useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { getVocabByLevel, saveScore, saveUserProgress } from '../db/index'
import {
  createAnagramGame,
  isValidSeed,
  newSeed,
  ANAGRAM_LEVELS,
  ANAGRAM_SETTINGS,
  POINTS_PER_WORD
} from '../utils/anagramGame'
import { libelleNiveau } from '../data/niveaux'
import AnagramBoard from '../components/AnagramBoard'
import {
  DibieBadge,
  DibieButton,
  DibieCard,
  DibieEmptyState,
  DibieGameCard,
  DibieHeader,
  DibieLevelCard,
  levelClass
} from '../components/dibie'
import '../styles/AnagramGame.css'

// Anagrammes (fiche L1 du catalogue v0.2 ; plan de migration §5.4).
// Interface : CHOIX PROVISOIRE, à valider par un enseignant. L'élève touche
// les tuiles dans l'ordre pour remplir les cases ; toucher une case remplie
// rend la lettre. Après une erreur : nombre de lettres bien placées, puis
// indice (première lettre), puis solution disponible après 3 essais (le mot
// n'est alors pas compté). Pas de chronomètre (D5).
//
// Accueil du module (lot 1 des anagrammes mystères, docs/anagrammes-mysteres.md
// §2) : famille A, anagrammes classiques (le jeu ci-dessous, inchangé) ;
// famille B, anagrammes mystères (src/pages/MysteryGame.jsx). Le plateau d'une
// anagramme (cases, tuiles, aides) est partagé : src/components/AnagramBoard.jsx.

export default function AnagramGame() {
  const { user, language, setCurrentPage } = useAppStore()
  const t = (fr, en) => (language === 'fr' ? fr : en)

  const [level, setLevel] = useState(ANAGRAM_LEVELS.includes(user?.level) ? user.level : ANAGRAM_LEVELS[0])
  const [seedInput, setSeedInput] = useState('')
  const [seedError, setSeedError] = useState(false)
  const [gameState, setGameState] = useState('home') // home | select | playing | finished | unavailable
  const [game, setGame] = useState(null)
  const [wordIndex, setWordIndex] = useState(0)
  const [results, setResults] = useState([]) // { item, answer|null } pour chaque mot terminé

  // Empêche un double clic de lancer deux parties (ou d'enregistrer deux fois)
  const busyRef = useRef(false)
  const [generating, setGenerating] = useState(false)

  const item = game?.items[wordIndex] ?? null
  // Langue des mots de la partie (fixée au lancement), affichée avec le numéro :
  // un même numéro donne une autre partie dans l'autre langue
  const gameLanguage = game?.language === 'en' ? t('anglais', 'English') : t('français', 'French')
  const score = results.filter(r => r.answer).length * POINTS_PER_WORD

  // Le plateau (AnagramBoard) repart à zéro à chaque mot (prop key)
  const loadWord = (index) => {
    setWordIndex(index)
  }

  const startGame = async (seed) => {
    if (busyRef.current) return
    busyRef.current = true
    setGenerating(true)
    try {
      const vocabulary = await getVocabByLevel(level)
      // Les mots suivent la langue de l'interface au lancement de la partie
      const g = createAnagramGame(vocabulary, level, seed, language)
      if (g.items.length === 0) {
        console.warn('Anagrammes : aucun mot utilisable', { level, seed, language })
        setGame(null)
        setGameState('unavailable')
        return
      }
      setGame(g)
      setResults([])
      loadWord(0)
      setGameState('playing')
    } catch (e) {
      console.error('Anagrammes : erreur de préparation', e)
      setGame(null)
      setGameState('unavailable')
    } finally {
      busyRef.current = false
      setGenerating(false)
    }
  }

  const handleStart = () => {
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

  const handleNewGame = () => {
    setSeedInput('')
    startGame(newSeed())
  }

  const handleBackToSelect = () => {
    setGameState('select')
    setGame(null)
  }

  // « Retour » qui quitte l'activité : retour au tableau de bord élève
  // (décision d'Isaac du 2026-11-01, Q2), comme les autres jeux
  const handleBackToDashboard = () => {
    setGameState('select')
    setGame(null)
    setCurrentPage('studentDashboard')
  }

  const handleFound = (answer) => {
    setResults([...results, { item, answer }])
    saveUserProgress(user?.id, answer.id, true, null, { gameType: 'anagram', itemId: item.id })
  }

  // Solution montrée : le mot n'est pas compté
  const handleShowSolution = () => {
    setResults([...results, { item, answer: null }])
    saveUserProgress(user?.id, item.id, false, null, { gameType: 'anagram', itemId: item.id })
  }

  const finishGame = async () => {
    if (busyRef.current) return
    busyRef.current = true
    try {
      await saveScore(user?.id, 'anagram', score, level, { seed: game.seed, language: game.language })
    } catch (e) {
      console.error('Erreur:', e)
    } finally {
      busyRef.current = false
    }
    setGameState('finished')
  }

  const handleNext = () => {
    if (wordIndex + 1 < game.items.length) loadWord(wordIndex + 1)
    else finishGame()
  }

  // Écrans refaits avec les composants Dibiè : la classe an-screen porte le
  // nouveau dessin (AnagramGame.css) ; les autres jeux qui partagent les
  // classes anagram-* gardent l'ancien jusqu'à leur propre passage
  const pageClass = (base) => `${base} an-screen ${levelClass(level)}`.trim()

  // Accueil du module : les deux familles
  if (gameState === 'home') {
    return (
      <div className={pageClass('anagram-select')}>
        <DibieCard as="main" padding="lg" className="anagram-select__container">
          <h1 className="anagram-select__title">{t('Anagrammes', 'Anagrams')}</h1>
          <p className="anagram-select__intro">
            {t('Choisis une famille de jeux.', 'Choose a family of games.')}
          </p>
          <div className="anagram-home__families">
            <DibieGameCard
              icon="🔤"
              className="anagram-home__family"
              name={t('Anagrammes classiques', 'Classic anagrams')}
              description={t('Remets les lettres dans l\'ordre pour écrire le mot de la définition.',
                'Put the letters in order to write the word of the definition.')}
              onClick={() => setGameState('select')}
            />
            <DibieGameCard
              icon="🕵️"
              tone="creative"
              className="anagram-home__family"
              name={t('Anagrammes mystères', 'Mystery anagrams')}
              description={t('Chaque anagramme résolue te donne un élément secret : assemble-les pour percer le mystère.',
                'Each anagram you solve gives you a secret clue: put them together to solve the mystery.')}
              onClick={() => setCurrentPage('mysteryGame')}
            />
          </div>
          <div className="anagram-select__actions">
            <DibieButton variant="ghost" icon="←" className="anagram-select__back" onClick={handleBackToDashboard}>
              {t('Retour', 'Back')}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'select') {
    return (
      <div className={pageClass('anagram-select')}>
        <DibieCard as="main" padding="lg" className="anagram-select__container">
          <h1 className="anagram-select__title">{t('Anagrammes', 'Anagrams')}</h1>
          <p className="anagram-select__intro">
            {t('Lis la définition, puis remets les lettres dans l\'ordre pour écrire le mot.',
              'Read the definition, then put the letters in the right order to write the word.')}
          </p>

          <section className="anagram-select__section" aria-labelledby="anagram-level-label">
            <h2 className="anagram-select__label" id="anagram-level-label">{t('Niveau', 'Level')}</h2>
            <div className="anagram-select__levels" role="group" aria-labelledby="anagram-level-label">
              {ANAGRAM_LEVELS.map(l => (
                <DibieLevelCard
                  key={l}
                  level={l}
                  language={language}
                  className="anagram-select__btn"
                  label={`${libelleNiveau(l, language)} · ${t(`${ANAGRAM_SETTINGS[l].minLength} à ${ANAGRAM_SETTINGS[l].maxLength} lettres`,
                    `${ANAGRAM_SETTINGS[l].minLength} to ${ANAGRAM_SETTINGS[l].maxLength} letters`)}`}
                  selected={level === l}
                  onClick={() => setLevel(l)}
                />
              ))}
            </div>
          </section>

          <section className="anagram-select__section">
            <label className="anagram-select__label" htmlFor="anagram-seed">
              {t('Numéro de partie (facultatif)', 'Game number (optional)')}
            </label>
            <input
              id="anagram-seed"
              className={`anagram-select__seed ${seedError ? 'is-invalid' : ''}`.trim()}
              aria-invalid={seedError}
              type="text"
              inputMode="numeric"
              value={seedInput}
              onChange={e => setSeedInput(e.target.value)}
              placeholder={t('Laisser vide pour une nouvelle partie', 'Leave empty for a new game')}
              aria-describedby="anagram-seed-hint"
            />
            <p id="anagram-seed-hint" className={`anagram-select__hint ${seedError ? 'is-error' : ''}`.trim()}>
              {seedError && <span aria-hidden="true">⚠ </span>}
              {seedError
                ? t('Numéro invalide : un nombre entier de 0 à 4294967295.', 'Invalid number: a whole number from 0 to 4294967295.')
                : t('Avec la même version de l\'application, le même numéro, le même niveau et la même langue donnent la même partie (toute la classe peut jouer la même).',
                  'With the same version of the app, the same number, level and language give the same game (the whole class can play the same one).')}
            </p>
          </section>

          <div className="anagram-select__actions">
            <DibieButton size="lg" fullWidth className="anagram-select__start" onClick={handleStart} disabled={generating}>
              {t('Commencer', 'Start')}
            </DibieButton>
            {/* Retour à l'accueil du module (les deux familles) */}
            <DibieButton variant="ghost" icon="←" className="anagram-select__back" onClick={() => setGameState('home')}>
              {t('Retour', 'Back')}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'unavailable') {
    return (
      <div className={pageClass('anagram-select')}>
        <DibieCard as="main" padding="lg" className="anagram-select__container">
          <h1 className="anagram-select__title">{t('Anagrammes', 'Anagrams')}</h1>
          <DibieEmptyState
            icon="🔤"
            message={
              <span className="anagram-select__intro" role="status">
                {t('Cette partie n\'est pas disponible pour le moment. Essaie une nouvelle partie.',
                  'This game is not available right now. Try a new game.')}
              </span>
            }
          />
          <div className="anagram-select__actions">
            <DibieButton size="lg" fullWidth className="anagram-select__start" onClick={handleNewGame}>
              {t('Nouvelle partie', 'New game')}
            </DibieButton>
            <DibieButton variant="ghost" icon="←" className="anagram-select__back" onClick={handleBackToSelect}>
              {t('Retour', 'Back')}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  if (gameState === 'finished' && game) {
    const found = results.filter(r => r.answer).length
    return (
      <div className={pageClass('anagram-finished')}>
        <DibieCard as="main" padding="lg" tone="success" className="anagram-finished__container">
          <h1 className="anagram-select__title"><span aria-hidden="true">🎉 </span>{t('Partie terminée !', 'Game over!')}</h1>
          <p className="anagram-finished__text">
            {t(`Tu as trouvé ${found} mot(s) sur ${game.items.length}.`,
              `You found ${found} word(s) out of ${game.items.length}.`)}
          </p>
          <p className="anagram-finished__points">
            <span className="anagram-finished__score">{score}</span>
            <span className="anagram-finished__unit">{t('points', 'points')}</span>
          </p>
          {/* Orthographe exacte (avec accents) de chaque mot ; trouvé ou montré
              se lit au symbole, pas seulement à la couleur */}
          <ul className="anagram-finished__words">
            {results.map(r => (
              <li key={r.item.id} className={r.answer ? 'anagram-finished__word--found' : 'anagram-finished__word--missed'}>
                <span aria-hidden="true">{r.answer ? '✓ ' : '👁 '}</span>
                {r.answer ? r.answer.display : r.item.display}
                <span className="anagram-sr-only">{r.answer ? t(' (trouvé)', ' (found)') : t(' (solution montrée)', ' (answer shown)')}</span>
              </li>
            ))}
          </ul>
          <p className="anagram-game__seed">
            {t('Partie n°', 'Game no.')} {game.seed} · {gameLanguage} · {libelleNiveau(level, language)}
          </p>
          <div className="anagram-select__actions">
            <DibieButton size="lg" fullWidth className="anagram-select__start" onClick={handleNewGame}>
              {t('Nouvelle partie', 'New game')}
            </DibieButton>
            <DibieButton variant="secondary" fullWidth className="anagram-select__back" onClick={handleBackToDashboard}>
              {t('Retour', 'Back')}
            </DibieButton>
          </div>
        </DibieCard>
      </div>
    )
  }

  if (gameState !== 'playing' || !item) return null

  const last = wordIndex + 1 === game.items.length

  return (
    <div className={pageClass('anagram-game')}>
      <DibieHeader
        variant="light"
        logoSize="sm"
        className="anagram-game__header"
        title={`${t('Anagrammes', 'Anagrams')} - ${libelleNiveau(level, language)}`}
        subtitle={<span className="anagram-game__seed">{t('Partie n°', 'Game no.')} {game.seed} · {gameLanguage}</span>}
        actions={
          <DibieBadge tone="neutral" icon="⭐" className="anagram-game__progress">
            {t('Mot', 'Word')} {wordIndex + 1} / {game.items.length} · {score} {t('points', 'points')}
          </DibieBadge>
        }
      />

      <DibieCard as="main" padding="md" className="anagram-game__card">
        <h2 className="anagram-game__clue-title">{t('Définition', 'Definition')}</h2>
        <p className="anagram-game__clue">{item.definition}</p>

        <AnagramBoard
          key={`${game.seed}-${wordIndex}`}
          item={item}
          seed={game.seed}
          wordIndex={wordIndex}
          language={language}
          onFound={handleFound}
          onShowSolution={handleShowSolution}
          nextLabel={last ? t('Terminer', 'Finish') : t('Mot suivant', 'Next word')}
          onNext={handleNext}
        />

        <div className="anagram-game__footer">
          <DibieButton variant="secondary" icon="↻" onClick={handleNewGame}>
            {t('Nouvelle partie', 'New game')}
          </DibieButton>
          <DibieButton variant="ghost" icon="←" className="anagram-game__back" onClick={handleBackToSelect}>
            {t('Retour', 'Back')}
          </DibieButton>
        </div>
      </DibieCard>
    </div>
  )
}
