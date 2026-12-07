import React, { useState } from 'react'
import { useAppStore } from '../stores/appStore'
import { libelleNiveau } from '../data/niveaux'
import { PROFILE_LEVELS } from '../db/index'
import {
  DibieLogo, DibieButton, DibieCard, DibieHeader, DibieNavigation, DibieLevelCard,
  DibieGameCard, DibieProgress, DibieBadge, DibieModal, DibieFeedback, DibieLoader,
  DibieEmptyState
} from '../components/dibie'
import '../styles/DesignSystemShowcase.css'

// DIBIÈ DESIGN SYSTEM SHOWCASE — écran de référence de l'identité graphique.
// Ouvert par /design-system ou /#design-system (src/App.jsx), réservé à la
// démonstration et à la validation interne : jamais proposé aux élèves.
// Il n'utilise que les vrais composants de src/components/dibie/ : toute
// interface de l'application doit lui ressembler.

const PALETTE = [
  { name: 'Rouge Dibiè', token: '--dibie-red', hex: '#E73622', use: 'Logo, accents, grandes surfaces sans texte', dark: true },
  { name: 'Rouge profond', token: '--dibie-red-deep', hex: '#B9271B', use: 'Boutons, liens, fond de marque', dark: true },
  { name: 'Rouge clair', token: '--dibie-red-light', hex: '#FDE8E4', use: 'Fonds d’accent, sélection' },
  { name: 'Blanc', token: '--dibie-white', hex: '#FFFFFF', use: 'Cartes, texte sur rouge' },
  { name: 'Fond général', token: '--dibie-bg', hex: '#F5F6F8', use: 'Fond des écrans clairs' },
  { name: 'Gris clair', token: '--dibie-gray-light', hex: '#D9DDE3', use: 'Bordures (jamais du texte)' },
  { name: 'Gris foncé', token: '--dibie-gray-dark', hex: '#343A40', use: 'Texte principal', dark: true }
]

const FUNCTIONAL = [
  { name: 'Réussite', token: '--dibie-success', hex: '#20A464', text: '#16804D', dark: true },
  { name: 'Information', token: '--dibie-info', hex: '#3478C8', text: '#2A64A8', dark: true },
  { name: 'Attention', token: '--dibie-warning', hex: '#F5A623', text: '#8A5A00' },
  { name: 'Créativité', token: '--dibie-creative', hex: '#8655C7', text: '#6B3FAA', dark: true }
]

const SECTIONS = [
  { id: 'marque', label: 'Marque', icon: '🔴' },
  { id: 'typo', label: 'Typographie', icon: 'Aa' },
  { id: 'composants', label: 'Composants', icon: '🧩' },
  { id: 'niveaux', label: 'Niveaux', icon: '🌱' },
  { id: 'jeu', label: 'Jeu', icon: '🎮' },
  { id: 'navigation', label: 'Navigation', icon: '🧭' }
]

// Exemple de jeu : quiz du vocabulaire (données de démonstration, non pédagogiques)
const QUESTIONS = [
  { prompt: 'Le petit de la vache s’appelle…', options: ['le poulain', 'le veau', 'l’agneau'], answer: 1 },
  { prompt: 'Quel mot est un fruit ?', options: ['la mangue', 'la chaise', 'le crayon'], answer: 0 },
  { prompt: 'House se dit en français…', options: ['l’école', 'la route', 'la maison'], answer: 2 }
]

function Swatch({ name, token, hex, use, dark }) {
  return (
    <li className="ds-swatch">
      <span className="ds-swatch__color" style={{ background: `var(${token})` }}>
        <span className={dark ? 'ds-swatch__sample ds-swatch__sample--light' : 'ds-swatch__sample'}>Aa</span>
      </span>
      <span className="ds-swatch__name">{name}</span>
      <code className="ds-swatch__hex">{hex}</code>
      <code className="ds-swatch__token">{token}</code>
      {use && <span className="ds-swatch__use">{use}</span>}
    </li>
  )
}

function GameExample() {
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState(null)
  const [score, setScore] = useState(0)
  const finished = index >= QUESTIONS.length
  const q = QUESTIONS[Math.min(index, QUESTIONS.length - 1)]
  const answered = choice !== null
  const correct = answered && choice === q.answer

  const pick = (i) => {
    if (answered) return
    setChoice(i)
    if (i === q.answer) setScore(s => s + 1)
  }
  const next = () => { setIndex(i => i + 1); setChoice(null) }
  const restart = () => { setIndex(0); setChoice(null); setScore(0) }

  return (
    <div className="ds-game">
      <DibieHeader
        title="Quiz des mots"
        subtitle="Niveau 2 · CE1-CE2"
        logoSize="sm"
        actions={<DibieBadge tone="warning" icon="⭐">{score} pts</DibieBadge>}
      />
      <DibieCard className="ds-game__board" padding="lg">
        <DibieProgress
          label="Progression"
          value={finished ? QUESTIONS.length : index}
          max={QUESTIONS.length}
          valueText={`Question ${Math.min(index + 1, QUESTIONS.length)} sur ${QUESTIONS.length}`}
          tone="success"
        />
        {!finished ? (
          <>
            <p className="ds-game__instruction"><span aria-hidden="true">👉</span> Consigne : touche la bonne réponse.</p>
            <h3 className="ds-game__question">{q.prompt}</h3>
            <div className="ds-game__options" role="group" aria-label="Réponses">
              {q.options.map((opt, i) => {
                const state = !answered ? '' : i === q.answer ? 'is-correct' : i === choice ? 'is-wrong' : 'is-dim'
                return (
                  <button key={opt} type="button" className={`ds-game__option ${state}`} onClick={() => pick(i)} disabled={answered && i !== choice && i !== q.answer}>
                    <span className="ds-game__option-mark" aria-hidden="true">{state === 'is-correct' ? '✓' : state === 'is-wrong' ? '✗' : String.fromCharCode(65 + i)}</span>
                    {opt}
                  </button>
                )
              })}
            </div>
            {answered && (
              <DibieFeedback tone={correct ? 'success' : 'error'} title={correct ? 'Bravo, c’est juste !' : 'Pas tout à fait…'}>
                {correct ? 'Tu gagnes 1 point.' : `La bonne réponse est « ${q.options[q.answer]} ».`}
              </DibieFeedback>
            )}
            <div className="ds-game__actions">
              <DibieButton variant="secondary" onClick={restart}>Recommencer</DibieButton>
              <DibieButton onClick={next} disabled={!answered} size="lg">Suivant →</DibieButton>
            </div>
          </>
        ) : (
          <div className="ds-game__result">
            <span className="ds-game__trophy" aria-hidden="true">🏆</span>
            <h3>Résultat : {score} / {QUESTIONS.length}</h3>
            <p className="ds-game__cheer">{score === QUESTIONS.length ? 'Parfait ! Tu es un champion des mots.' : 'Beau travail ! Continue, tu progresses.'}</p>
            <div className="ds-game__badges">
              <DibieBadge tone="success" icon="✓">{score} bonnes réponses</DibieBadge>
              <DibieBadge tone="creative" icon="🎖️">Badge Curieux</DibieBadge>
            </div>
            <DibieButton size="lg" onClick={restart}>Rejouer</DibieButton>
          </div>
        )}
      </DibieCard>
    </div>
  )
}

export default function DesignSystemShowcase() {
  const { language } = useAppStore()
  const [section, setSection] = useState('marque')
  const [level, setLevel] = useState('CE1-CE2')
  const [modalOpen, setModalOpen] = useState(false)
  const [tab, setTab] = useState('jeux')

  const goTo = (id) => {
    setSection(id)
    document.getElementById(`ds-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="ds">
      <header className="ds-top">
        <div className="ds-top__inner">
          <DibieLogo size="md" />
          <div className="ds-top__text">
            <h1>Dibiè Design System</h1>
            <p>Écran de référence de l’identité graphique · usage interne</p>
          </div>
          <DibieButton variant="onBrand" onClick={() => { window.location.href = '/' }}>Retour à l’application</DibieButton>
        </div>
        <div className="ds-top__nav">
          <DibieNavigation items={SECTIONS} active={section} onSelect={goTo} label="Sections du design system" />
        </div>
      </header>

      <main className="ds-main">
        {/* A. Identité de marque */}
        <section id="ds-marque" className="ds-section" aria-labelledby="ds-marque-title">
          <h2 id="ds-marque-title" className="ds-section__title"><span className="ds-section__letter">A</span> Identité de marque</h2>
          <div className="ds-brand">
            <DibieCard className="ds-brand__hero" padding="lg">
              <DibieLogo size="lg" />
              <p className="ds-brand__tagline">Apprendre en jouant, en français et en anglais.</p>
            </DibieCard>
            <div className="ds-brand__variants">
              <DibieCard padding="md" className="ds-brand__variant ds-brand__variant--dark">
                <DibieLogo size="md" />
                <span>Sur fond de marque</span>
              </DibieCard>
              <DibieCard padding="md" className="ds-brand__variant">
                <DibieLogo size="sm" />
                <span>Petit format (en-têtes compacts)</span>
              </DibieCard>
              <DibieCard padding="md" className="ds-brand__variant">
                <span className="ds-brand__icons">
                  <img src="/icons/icon-192.png" alt="Icône d’application" width="64" height="64" />
                  <img src="/icons/icon-maskable-512.png" alt="Icône d’application adaptative (masque rond)" width="64" height="64" className="ds-brand__maskable" />
                  <img src="/assets/brand/favicon-32.png" alt="Favicon" width="32" height="32" />
                </span>
                <span>Icônes PWA et favicon</span>
              </DibieCard>
            </div>
          </div>
          <h3 className="ds-subtitle">Couleurs institutionnelles</h3>
          <ul className="ds-swatches">{PALETTE.map(c => <Swatch key={c.token} {...c} />)}</ul>
          <h3 className="ds-subtitle">Couleurs fonctionnelles</h3>
          <ul className="ds-swatches">{FUNCTIONAL.map(c => <Swatch key={c.token} {...c} use={`Texte : ${c.text}`} />)}</ul>
          <DibieFeedback tone="info" title="Règle de contraste">
            Le rouge Dibiè #E73622 n’atteint que 4,2:1 avec du texte blanc : pour un bouton ou un texte de taille normale, utiliser le rouge profond #B9271B (6,2:1).
          </DibieFeedback>
        </section>

        {/* B. Typographie */}
        <section id="ds-typo" className="ds-section" aria-labelledby="ds-typo-title">
          <h2 id="ds-typo-title" className="ds-section__title"><span className="ds-section__letter">B</span> Typographie</h2>
          <DibieCard padding="lg" className="ds-typo">
            <div className="ds-typo__row"><span className="ds-typo__meta">Titre principal · Nunito 800</span><p className="ds-typo__h1">Les mots de la maison</p></div>
            <div className="ds-typo__row"><span className="ds-typo__meta">Titre secondaire · Nunito 800</span><p className="ds-typo__h2">Choisis ton jeu</p></div>
            <div className="ds-typo__row"><span className="ds-typo__meta">Sous-titre · Nunito 700</span><p className="ds-typo__h3">Niveau 2 · CE1-CE2</p></div>
            <div className="ds-typo__row"><span className="ds-typo__meta">Texte courant · Inter 400, 16 px</span><p className="ds-typo__body">Retrouve les mots cachés dans la grille. Ils peuvent être écrits en ligne, en colonne ou en diagonale.</p></div>
            <div className="ds-typo__row"><span className="ds-typo__meta">Texte de bouton · Nunito 800</span><p><DibieButton>Commencer</DibieButton></p></div>
            <div className="ds-typo__row"><span className="ds-typo__meta">Information secondaire · Inter 400, 15 px</span><p className="ds-typo__muted">Dernière partie jouée il y a 2 jours · 12 mots trouvés</p></div>
          </DibieCard>
        </section>

        {/* C. Composants */}
        <section id="ds-composants" className="ds-section" aria-labelledby="ds-composants-title">
          <h2 id="ds-composants-title" className="ds-section__title"><span className="ds-section__letter">C</span> Composants</h2>
          <div className="ds-grid">
            <DibieCard padding="md">
              <h3 className="ds-card-title">Boutons</h3>
              <div className="ds-row">
                <DibieButton>Principal</DibieButton>
                <DibieButton variant="secondary">Secondaire</DibieButton>
                <DibieButton variant="ghost">Discret</DibieButton>
              </div>
              <div className="ds-row">
                <DibieButton variant="success" icon="✓">Valider</DibieButton>
                <DibieButton variant="danger">Supprimer</DibieButton>
                <DibieButton disabled>Indisponible</DibieButton>
              </div>
              <DibieButton size="lg" fullWidth icon="▶">Grand bouton (SIL-CP)</DibieButton>
            </DibieCard>

            <DibieCard padding="md" tone="brand">
              <h3 className="ds-card-title">Carte</h3>
              <p>Surface blanche, angles arrondis, ombre discrète. Le bord supérieur peut porter une couleur d’accent.</p>
              <div className="ds-row"><DibieBadge>Marque</DibieBadge><DibieBadge tone="neutral">Neutre</DibieBadge></div>
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">Badges</h3>
              <div className="ds-row ds-row--wrap">
                <DibieBadge tone="success" icon="✓">Réussi</DibieBadge>
                <DibieBadge tone="info" icon="i">Nouveau</DibieBadge>
                <DibieBadge tone="warning" icon="⭐">120 points</DibieBadge>
                <DibieBadge tone="creative" icon="🎖️">Explorateur</DibieBadge>
                <DibieBadge tone="brand" icon="🔥">Série de 5</DibieBadge>
              </div>
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">Progression</h3>
              <DibieProgress label="Mots trouvés" value={7} max={10} tone="success" />
              <div className="ds-gap" />
              <DibieProgress label="Objectif de la semaine" value={3} max={5} valueText="3 jours sur 5" />
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">Messages</h3>
              <div className="ds-stack">
                <DibieFeedback tone="success" title="Bravo !">Tu as trouvé tous les mots.</DibieFeedback>
                <DibieFeedback tone="error" title="Ce n’est pas le bon mot">Regarde bien la définition et réessaie.</DibieFeedback>
                <DibieFeedback tone="warning" title="Attention">Il reste 30 secondes.</DibieFeedback>
              </div>
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">Fenêtre modale</h3>
              <p>Focus piégé, touche Échap, retour du focus au bouton d’origine.</p>
              <DibieButton variant="secondary" onClick={() => setModalOpen(true)}>Ouvrir la fenêtre</DibieButton>
              <DibieModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Quitter la partie ?"
                actions={<>
                  <DibieButton variant="secondary" onClick={() => setModalOpen(false)}>Continuer à jouer</DibieButton>
                  <DibieButton onClick={() => setModalOpen(false)}>Quitter</DibieButton>
                </>}
              >
                <p>Ta progression de cette grille ne sera pas gardée.</p>
              </DibieModal>
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">Chargement</h3>
              <DibieLoader label="Préparation de la grille…" />
            </DibieCard>

            <DibieCard padding="md">
              <h3 className="ds-card-title">État vide</h3>
              <DibieEmptyState icon="📝" title="Pas encore de grille" message="Ton maître n’a pas encore ajouté de grille pour ton niveau." action={<DibieButton variant="secondary">Autres jeux</DibieButton>} />
            </DibieCard>
          </div>

          <h3 className="ds-subtitle">Icônes et cartes de jeu</h3>
          <div className="ds-games">
            <DibieGameCard icon="⬜" name="Mots croisés" description="Bilingue" />
            <DibieGameCard icon="🔍" name="Mots mêlés" tone="info" />
            <DibieGameCard icon="🔺" name="Pyramides" tone="success" />
            <DibieGameCard icon="🧮" name="Calcul mental" tone="warning" badge="Nouveau" />
            <DibieGameCard icon="🔤" name="Anagrammes" tone="creative" />
            <DibieGameCard icon="🔢" name="Nombres croisés" disabled description="Bientôt" />
          </div>
        </section>

        {/* D. Identité pédagogique */}
        <section id="ds-niveaux" className="ds-section" aria-labelledby="ds-niveaux-title">
          <h2 id="ds-niveaux-title" className="ds-section__title"><span className="ds-section__letter">D</span> Identité pédagogique : les trois niveaux</h2>
          <p className="ds-lead">Une seule identité, trois repères : un numéro, un symbole et une couleur par niveau. La couleur n’est jamais le seul indice.</p>
          <div className="ds-levels" role="group" aria-label="Choix du niveau">
            {PROFILE_LEVELS.map(l => (
              <DibieLevelCard key={l} level={l} label={libelleNiveau(l, language)} language={language} selected={level === l} onClick={() => setLevel(l)} />
            ))}
          </div>
          <div className="ds-levels__adapt">
            <DibieCard padding="md" tone="level-1"><h3 className="ds-card-title">SIL-CP</h3><ul><li>Cibles tactiles de 56 px</li><li>Consignes courtes, illustrées</li><li>Navigation très simple</li></ul></DibieCard>
            <DibieCard padding="md" tone="level-2"><h3 className="ds-card-title">CE1-CE2</h3><ul><li>Texte et illustration équilibrés</li><li>Progression visible</li><li>Activités structurées</li></ul></DibieCard>
            <DibieCard padding="md" tone="level-3"><h3 className="ds-card-title">CM1-CM2</h3><ul><li>Interfaces plus structurées</li><li>Autonomie renforcée</li><li>Résultats détaillés</li></ul></DibieCard>
          </div>
        </section>

        {/* E. Exemple de jeu */}
        <section id="ds-jeu" className="ds-section" aria-labelledby="ds-jeu-title">
          <h2 id="ds-jeu-title" className="ds-section__title"><span className="ds-section__letter">E</span> Exemple d’espace de jeu</h2>
          <GameExample />
        </section>

        {/* F. Navigation */}
        <section id="ds-navigation" className="ds-section" aria-labelledby="ds-navigation-title">
          <h2 id="ds-navigation-title" className="ds-section__title"><span className="ds-section__letter">F</span> Navigation</h2>
          <div className="ds-grid ds-grid--2">
            <DibieCard padding="md">
              <h3 className="ds-card-title">Onglets</h3>
              <DibieNavigation
                label="Exemple d’onglets"
                items={[{ id: 'jeux', label: 'Jeux', icon: '🎮' }, { id: 'progres', label: 'Mes progrès', icon: '📈' }, { id: 'badges', label: 'Badges', icon: '🎖️' }]}
                active={tab}
                onSelect={setTab}
              />
              <p className="ds-note">Onglet actif : contour rouge et fond blanc, annoncé par <code>aria-current</code>.</p>
            </DibieCard>
            <DibieCard padding="md">
              <h3 className="ds-card-title">Barre du bas (téléphone)</h3>
              <div className="ds-phone">
                <div className="ds-phone__screen">
                  <DibieHeader title="Bonjour, Awa 👋" subtitle="CE1-CE2" logoSize="sm" />
                </div>
                <DibieNavigation
                  layout="bar"
                  label="Exemple de barre de navigation"
                  items={[{ id: 'jeux', label: 'Jeux', icon: '🎮' }, { id: 'progres', label: 'Progrès', icon: '📈' }, { id: 'badges', label: 'Badges', icon: '🎖️' }, { id: 'profil', label: 'Profil', icon: '🙂' }]}
                  active={tab}
                  onSelect={setTab}
                />
              </div>
            </DibieCard>
          </div>
        </section>

        {/* G. Responsive */}
        <section className="ds-section" aria-labelledby="ds-responsive-title">
          <h2 id="ds-responsive-title" className="ds-section__title"><span className="ds-section__letter">G</span> Responsive</h2>
          <div className="ds-breakpoints">
            <DibieBadge tone="neutral" icon="📱">Téléphone : 320 à 599 px, une colonne</DibieBadge>
            <DibieBadge tone="neutral" icon="📲">Tablette : 600 à 1023 px, deux colonnes</DibieBadge>
            <DibieBadge tone="neutral" icon="💻">Ordinateur : 1024 px et plus, jusqu’à quatre colonnes</DibieBadge>
          </div>
          <p className="ds-note">Toutes les grilles de cet écran passent d’une à plusieurs colonnes selon la largeur ; aucun défilement horizontal de 320 à 1440 px.</p>
        </section>
      </main>
    </div>
  )
}
