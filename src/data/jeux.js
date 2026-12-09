// Noms des jeux, comme sur le tableau de bord de l'élève, pour le tableau de
// bord de l'enseignant (sauvegarde en ligne, lot 3). Clé : le type de jeu
// enregistré avec chaque score (`gameType`).
const NOMS = {
  crossword: ['Mots Croisés', 'Crossword'],
  wordsearch: ['Mots Mêlés', 'Word Search'],
  anagram: ['Anagrammes', 'Anagrams'],
  anagramMystery: ['Anagrammes mystères', 'Mystery anagrams'],
  pyramid: ['Pyramides', 'Pyramids'],
  pairsTranslation: ['Associations FR ↔ EN', 'Matching FR ↔ EN'],
  pairsDefinition: ['Mot ↔ définition', 'Word ↔ definition'],
  quizDefinition: ['Quiz des définitions', 'Definition quiz'],
  intrus: ['L\'intrus', 'Odd one out'],
  pairsMemory: ['Mémoire FR ↔ EN', 'Memory FR ↔ EN'],
  pairsMultiplication: ['Mémoire des tables', 'Times tables memory'],
  crossNumber: ['Nombres croisés', 'Number crossword'],
  mentalMath: ['Calcul mental', 'Mental maths'],
  masterGrid: ['Grilles du maître', 'Master Crosswords']
}

// Type inconnu : renvoyé tel quel ; absent : un tiret
export function libelleJeu(gameType, language) {
  if (!gameType) return '—'
  const noms = NOMS[gameType]
  return noms ? noms[language === 'fr' ? 0 : 1] : gameType
}
