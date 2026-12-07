// Les sections en ligne s'affichent dans des pages au texte blanc (tableau de
// bord de l'élève) : chacune doit fixer sa propre couleur de texte, sinon son
// texte est blanc sur fond clair, donc invisible.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Bloc racine de chaque feuille. TeacherCloud et ClassStudents vivent dans la
// carte blanche de l'espace Enseignant, déjà au texte sombre.
const RACINES = {
  StudentClass: '.student-class',
  RestoreProfile: '.restore-profile',
  ParentCloud: '.parent-cloud',
  AdminCloud: '.admin-cloud',
  AdminStats: '.admin-stats'
}

function declarations(css, selecteur) {
  const debut = css.search(new RegExp('(^|\\n)' + selecteur.replace('.', '\\.') + '\\s*\\{'))
  if (debut < 0) return ''
  const ouvre = css.indexOf('{', debut)
  return css.slice(ouvre + 1, css.indexOf('}', ouvre))
}

for (const [nom, racine] of Object.entries(RACINES)) {
  test(`${nom}.css : le bloc ${racine} fixe une couleur de texte`, () => {
    const css = readFileSync(new URL(`./${nom}.css`, import.meta.url), 'utf8')
    const bloc = declarations(css, racine)
    assert.ok(bloc !== '', `bloc ${racine} introuvable`)
    assert.match(bloc, /(^|[;\s])color\s*:/, `${racine} sans color`)
  })
}
