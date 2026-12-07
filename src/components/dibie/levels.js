// Repères visuels des trois niveaux scolaires du design system.
// La valeur interne du niveau reste le nom francophone (src/db/index.js,
// PROFILE_LEVELS) ; l'affichage passe par libelleNiveau (src/data/niveaux.js).
// Chaque niveau a un numéro, un symbole et une couleur : la couleur n'est
// jamais le seul repère (WCAG 1.4.1).
export const LEVEL_META = {
  'SIL-CP': {
    number: 1,
    symbol: '🌱',
    tone: 'level-1',
    fr: { title: 'Niveau 1', hint: 'Je découvre : grands boutons, consignes courtes' },
    en: { title: 'Level 1', hint: 'I discover: big buttons, short instructions' }
  },
  'CE1-CE2': {
    number: 2,
    symbol: '🌿',
    tone: 'level-2',
    fr: { title: 'Niveau 2', hint: 'Je progresse : textes et images, progression visible' },
    en: { title: 'Level 2', hint: 'I progress: text and pictures, visible progress' }
  },
  'CM1-CM2': {
    number: 3,
    symbol: '🌳',
    tone: 'level-3',
    fr: { title: 'Niveau 3', hint: 'Je maîtrise : activités complexes, résultats détaillés' },
    en: { title: 'Level 3', hint: 'I master: complex activities, detailed results' }
  }
}

export const levelMeta = (level) => LEVEL_META[level] ?? null

// Classe CSS de niveau à poser sur un écran d'élève (cibles agrandies en SIL-CP)
export const levelClass = (level) => {
  const meta = levelMeta(level)
  return meta ? `dibie-level dibie-level--${meta.number}` : ''
}
