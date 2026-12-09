import React, { useState, useEffect } from 'react'
import { useAppStore } from '../stores/appStore'
import { getUserStats } from '../db/index'
import { libelleMatiere } from '../data/sujets-matieres'
import { libelleNiveau } from '../data/niveaux'
import StudentClass from '../components/StudentClass'
import { isCloudConfigured } from '../sync/firebaseConfig'
import { DibieLogo, levelClass } from '../components/dibie'
import '../styles/StudentDashboard.css'

export default function StudentDashboard() {
  const { user, language, setCurrentPage, openCrossword, logout } = useAppStore()
  const [stats, setStats] = useState({
    score: 0,
    games: 0,
    streak: 0,
    badges: []
  })

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const s = await getUserStats(user?.id)
      if (!cancelled) setStats(s)
    }
    load()
    return () => { cancelled = true }
  }, [user?.id])

  const games = [
    { id: 'crossword', tone: 'brand', name: language === 'fr' ? 'Mots Croisés' : 'Crossword', icon: '⬜', available: true },
    { id: 'wordsearch', tone: 'info', name: language === 'fr' ? 'Mots Mêlés' : 'Word Search', icon: '🔍', available: true, page: 'wordSearchGame' },
    { id: 'anagram', tone: 'creative', name: language === 'fr' ? 'Anagrammes' : 'Anagrams', icon: '🔤', available: true, page: 'anagramGame' },
    { id: 'pyramid', tone: 'success', name: language === 'fr' ? 'Pyramides' : 'Pyramids', icon: '🔺', available: true, page: 'pyramidGame' },
    { id: 'pairs', tone: 'brand', name: language === 'fr' ? 'Associations FR ↔ EN' : 'Matching FR ↔ EN', icon: '🔗', available: true, page: 'pairsGame' },
    // Lot C de la phase 4 : carte visible à tous les niveaux ; en SIL-CP, la page
    // s'ouvre en CE1-CE2 avec un message (pas de L4 en SIL-CP, P3 b), CHOIX PROVISOIRE
    { id: 'pairsDefinition', tone: 'info', name: language === 'fr' ? 'Mot ↔ définition' : 'Word ↔ definition', icon: '📖', available: true, page: 'definitionGame' },
    // Phase 7, lot A : quiz définition → mot (moteur D, docs/quiz.md) ; nom validé par Isaac le 2026-11-17 (C7)
    { id: 'quizDefinition', tone: 'creative', name: language === 'fr' ? 'Quiz des définitions' : 'Definition quiz', icon: '❓', available: true, page: 'quizGame' },
    // Phase 7, lot C : l'intrus (moteur D, docs/intrus.md) ; nom à valider (I9).
    // Carte visible à tous les niveaux ; la page dit s'il n'y a pas encore d'item validé
    { id: 'intrus', tone: 'brand', name: language === 'fr' ? 'L\'intrus' : 'Odd one out', icon: '🧐', available: true, page: 'intrusGame' },
    // Lot B de la phase 4 : deux cartes séparées (langue / maths), CHOIX PROVISOIRE (docs/paires.md)
    { id: 'memory', tone: 'info', name: language === 'fr' ? 'Mémoire FR ↔ EN' : 'Memory FR ↔ EN', icon: '🃏', available: true, page: 'memoryGame' },
    { id: 'tablesMemory', tone: 'success', name: language === 'fr' ? 'Mémoire des tables' : 'Times tables memory', icon: '✖️', available: true, page: 'tablesMemoryGame' },
    // Phase 5, lot B : carte visible à tous les niveaux ; la page dit si la classe
    // du profil joue (CP-CE2, Class 2-4), attend le lot C (CM, Class 5-6) ou n'a
    // pas ce jeu (SIL, Class 1, P2 a). Nom anglais : CHOIX PROVISOIRE
    { id: 'crossNumber', tone: 'warning', name: language === 'fr' ? 'Nombres croisés' : 'Number crossword', icon: '🔢', available: true, page: 'crossNumberGame' },
    // Phase 7, lot B : calcul mental (M6, docs/calcul-mental.md), toutes les
    // classes ; nom à valider (M10)
    { id: 'mentalMath', tone: 'warning', name: language === 'fr' ? 'Calcul mental' : 'Mental maths', icon: '🧮', available: true, page: 'mentalMathGame' },
    // Phase 6, lot B : Grilles du maître (L16), élèves seuls (P9 a, D11) ; carte
    // visible à tous les niveaux, la page dit s'il n'y a pas encore de grille
    // pour le niveau du profil (SIL-CP). Nom anglais : CHOIX PROVISOIRE
    { id: 'masterGrid', tone: 'creative', name: language === 'fr' ? 'Grilles du maître' : 'Master Crosswords', icon: '📝', available: true, page: 'masterGridGame' },
  ]

  return (
    <div className={`student-dashboard ${levelClass(user?.level)}`.trim()}>
      {/* Header */}
      <div className="student-dashboard__header">
        <DibieLogo size="sm" className="student-dashboard__brand" />
        <div className="student-dashboard__user">
          <h1>{language === 'fr' ? 'Bonjour' : 'Hello'}, {user?.name || 'Élève'} 👋</h1>
          <p className="student-dashboard__level">
            {[libelleNiveau(user?.level, language), user?.class].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="student-dashboard__actions">
          <button className="student-dashboard__back" onClick={logout} title={language === 'fr' ? 'Changer de profil' : 'Switch profile'}>
            {language === 'fr' ? 'Profil' : 'Profile'}
          </button>
          <button className="student-dashboard__logout" onClick={logout} title={language === 'fr' ? 'Déconnexion' : 'Log out'} aria-label={language === 'fr' ? 'Déconnexion' : 'Log out'}>
            ❌
          </button>
        </div>
      </div>

      {isCloudConfigured() && <StudentClass />}

      {/* Stats */}
      <div className="student-dashboard__stats">
        <div className="stat-card">
          <div className="stat-card__value">{stats.score}</div>
          <div className="stat-card__label">
            {language === 'fr' ? 'Points' : 'Points'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card__value">{stats.games}</div>
          <div className="stat-card__label">
            {language === 'fr' ? 'Jeux' : 'Games'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card__value">🔥{stats.streak}</div>
          <div className="stat-card__label">
            {language === 'fr' ? 'Série' : 'Streak'}
          </div>
        </div>
      </div>

      {/* Badges */}
      {stats.badges.length > 0 && (
        <div className="student-dashboard__badges">
          <h2>{language === 'fr' ? 'Badges' : 'Badges'}</h2>
          <div className="badges-grid">
            {stats.badges.map((badge, i) => (
              <div key={i} className="badge">{badge}</div>
            ))}
          </div>
        </div>
      )}

      {/* Accès par matière : ouvre les mots croisés avec le filtre déjà réglé */}
      <div className="student-dashboard__games student-dashboard__matieres">
        <h2>{language === 'fr' ? 'Mots croisés par matière' : 'Crossword by subject area'}</h2>
        <div className="matieres-grid">
          {['maths', 'sciences', 'tic'].map(matiere => (
            <button key={matiere} className="matiere-btn" onClick={() => openCrossword(matiere)}>
              {libelleMatiere(matiere, language)}
            </button>
          ))}
        </div>
      </div>

      {/* Games */}
      <div className="student-dashboard__games">
        <h2>{language === 'fr' ? 'Jeux disponibles' : 'Available Games'}</h2>
        <div className="games-grid">
          {games.map(game => (
            <button
              key={game.id}
              className={`game-card dibie-tone-${game.tone} ${!game.available ? 'game-card--disabled' : ''}`}
              onClick={() => {
                if (!game.available) return
                if (game.page) setCurrentPage(game.page)
                else openCrossword()
              }}
              disabled={!game.available}
              title={!game.available ? (language === 'fr' ? 'Bientôt disponible' : 'Coming soon') : ''}
            >
              <div className="game-card__icon" aria-hidden="true">{game.icon}</div>
              <div className="game-card__name">{game.name}</div>
              {!game.available && (
                <div className="game-card__soon">
                  {language === 'fr' ? 'Bientôt' : 'Soon'}
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
