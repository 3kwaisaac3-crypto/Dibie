import React, { Suspense, lazy, useEffect, useState } from 'react'
import { useAppStore } from './stores/appStore'
import { getProfile, loadVocabulaire } from './db/index'
import vocabData from './data/vocabulaire.json'

// Pages
import Profiles from './pages/Profiles'
import PrivacyPage from './pages/PrivacyPage'
import RoleSelect from './pages/RoleSelect'
import StudentDashboard from './pages/StudentDashboard'
import { TeacherDashboard, ParentDashboard, AdminDashboard } from './pages/espacesAdultes'
import CrosswordGame from './pages/CrosswordGame'
import WordSearchGame from './pages/WordSearchGame'
import AnagramGame from './pages/AnagramGame'
import MysteryGame from './pages/MysteryGame'
import PyramidGame from './pages/PyramidGame'
import PairsGame from './pages/PairsGame'
import DefinitionGame from './pages/DefinitionGame'
import QuizGame from './pages/QuizGame'
import IntrusGame from './pages/IntrusGame'
import MemoryGame from './pages/MemoryGame'
import TablesMemoryGame from './pages/TablesMemoryGame'
import CrossNumberGame from './pages/CrossNumberGame'
import MentalMathGame from './pages/MentalMathGame'
import MasterGridGame from './pages/MasterGridGame'

import { DibieLoader } from './components/dibie'
import './App.css'

// Écran de référence du design system : chargé à part, ouvert seulement par
// l'adresse /design-system ou /#design-system, jamais par la navigation des élèves
const DesignSystemShowcase = lazy(() => import('./pages/DesignSystemShowcase'))
const isShowcaseUrl = () =>
  window.location.pathname.replace(/\/+$/, '') === '/design-system' || window.location.hash === '#design-system'

const STUDENT_PAGES = ['studentDashboard', 'crosswordGame', 'wordSearchGame', 'anagramGame', 'mysteryGame', 'pyramidGame', 'pairsGame', 'definitionGame', 'quizGame', 'intrusGame', 'memoryGame', 'tablesMemoryGame', 'crossNumberGame', 'mentalMathGame', 'masterGridGame']
const ADULT_PAGES = ['roleSelect', 'teacherDashboard', 'parentDashboard', 'adminDashboard']

export default function App() {
  const { currentPage, isAuthenticated, isOnline, language, setLanguage, user, logout } = useAppStore()
  const [vocabLoaded, setVocabLoaded] = useState(false)
  const [showcase, setShowcase] = useState(isShowcaseUrl)

  useEffect(() => {
    const onHashChange = () => setShowcase(isShowcaseUrl())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    // Charger vocabulaire au démarrage - IMPÉRATIF
    const initVocab = async () => {
      try {
        await loadVocabulaire(vocabData)
        setVocabLoaded(true)
        console.log('✅ Vocabulaire OK:', vocabData.length)
      } catch (e) {
        console.error('❌ Vocab error:', e)
      }
    }
    initVocab()
  }, [])

  // Une session restaurée dont le profil n'existe plus revient aux profils
  const sessionValid = isAuthenticated && (user?.isAdult === true || getProfile(user?.id) !== null)

  useEffect(() => {
    if (isAuthenticated && !sessionValid) logout()
  }, [isAuthenticated, sessionValid, logout])

  // Page réellement affichée : jamais de page vide, même si la page conservée
  // n'est pas accessible avec cette session
  let page = currentPage
  if (currentPage === 'privacy') {
    // Accessible à tous, avec ou sans profil
    page = 'privacy'
  } else if (!sessionValid) {
    page = currentPage === 'roleSelect' ? 'roleSelect' : 'profiles'
  } else if (!(user?.isAdult ? ADULT_PAGES : STUDENT_PAGES).includes(currentPage)) {
    page = user?.isAdult ? 'roleSelect' : 'studentDashboard'
  }

  // Changement d'écran : retour en haut. Sur téléphone, l'écran des profils est
  // long, et le tableau de bord s'ouvrait défilé, ses boutons hors de vue.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  if (showcase) {
    return (
      <Suspense fallback={<DibieLoader label="Chargement…" />}>
        <DesignSystemShowcase />
      </Suspense>
    )
  }

  if (!vocabLoaded && (page === 'crosswordGame' || page === 'wordSearchGame' || page === 'anagramGame' || page === 'mysteryGame' || page === 'pairsGame' || page === 'definitionGame' || page === 'quizGame' || page === 'memoryGame')) {
    return <DibieLoader onBrand label={language === 'fr' ? 'Chargement du jeu…' : 'Loading game…'} />
  }

  return (
    <div className="app">
      {!isOnline && (
        <div className="offline-banner">
          📡 {language === 'fr' ? 'Mode Hors-Ligne Activé' : 'Offline Mode Active'}
        </div>
      )}

      {page === 'privacy' && <PrivacyPage />}
      {page === 'profiles' && <Profiles />}
      {page === 'roleSelect' && <RoleSelect />}
      {page === 'studentDashboard' && <StudentDashboard />}
      <Suspense fallback={<DibieLoader onBrand label={language === 'fr' ? 'Chargement…' : 'Loading…'} />}>
        {page === 'teacherDashboard' && <TeacherDashboard />}
        {page === 'parentDashboard' && <ParentDashboard />}
        {page === 'adminDashboard' && <AdminDashboard />}
      </Suspense>
      {page === 'crosswordGame' && vocabLoaded && <CrosswordGame />}
      {page === 'wordSearchGame' && vocabLoaded && <WordSearchGame />}
      {page === 'anagramGame' && vocabLoaded && <AnagramGame />}
      {page === 'mysteryGame' && vocabLoaded && <MysteryGame />}
      {page === 'pairsGame' && vocabLoaded && <PairsGame />}
      {page === 'definitionGame' && vocabLoaded && <DefinitionGame />}
      {page === 'quizGame' && vocabLoaded && <QuizGame />}
      {page === 'intrusGame' && <IntrusGame />}
      {page === 'memoryGame' && vocabLoaded && <MemoryGame />}
      {/* Pyramides : nombres générés, sans vocabulaire à attendre */}
      {page === 'pyramidGame' && <PyramidGame />}
      {/* Mémoire des tables : opérations générées, sans vocabulaire à attendre */}
      {page === 'tablesMemoryGame' && <TablesMemoryGame />}
      {/* Nombres croisés : grilles générées, sans vocabulaire à attendre */}
      {page === 'crossNumberGame' && <CrossNumberGame />}
      {page === 'mentalMathGame' && <MentalMathGame />}
      {/* Grilles du maître : grilles fixes embarquées, sans vocabulaire à attendre */}
      {page === 'masterGridGame' && <MasterGridGame />}

      {/* Sélecteur de langue global ; l'écran des profils a le sien */}
      {page !== 'profiles' && (
        <div className="global-language-toggle">
          <button
            className={`global-lang-btn ${language === 'fr' ? 'active' : ''}`}
            onClick={() => setLanguage('fr')}
            aria-label="Français"
          >
            🇫🇷 FR
          </button>
          <button
            className={`global-lang-btn ${language === 'en' ? 'active' : ''}`}
            onClick={() => setLanguage('en')}
            aria-label="English"
          >
            🇬🇧 EN
          </button>
        </div>
      )}
    </div>
  )
}