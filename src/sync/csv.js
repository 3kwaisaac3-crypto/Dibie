// Export CSV (sauvegarde en ligne, lot 3). Un pseudonyme choisi par un enfant
// ne doit jamais s'exécuter comme une formule dans un tableur : toute cellule
// texte qui commence par =, +, -, @, tabulation ou retour chariot reçoit une
// apostrophe.
const DEBUT_DANGEREUX = /^[=+\-@\t\r]/

export function neutralizeCell(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return String(value)
  const texte = String(value)
  return DEBUT_DANGEREUX.test(texte) ? `'${texte}` : texte
}

// UTF-8 avec BOM (accents dans Excel), séparateur « ; » (Excel français),
// champs entre guillemets, fins de ligne \r\n
export function toCsv(headers, rows) {
  const champ = (v) => `"${neutralizeCell(v).replaceAll('"', '""')}"`
  const ligne = (cellules) => cellules.map(champ).join(';')
  return '\uFEFF' + [headers, ...rows].map(ligne).join('\r\n')
}
