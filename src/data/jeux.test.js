// Noms des jeux pour le tableau de bord de l'enseignant (sauvegarde en ligne, lot 3).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { libelleJeu } from './jeux.js'

// Tous les types de jeu réellement enregistrés par l'application : constantes
// GAME_TYPE* et types écrits en toutes lettres dans saveScore(...)
function typesDeJeu(dossier = fileURLToPath(new URL('../', import.meta.url))) {
  const trouves = new Set()
  const parcourir = (d) => {
    for (const nom of readdirSync(d)) {
      const chemin = join(d, nom)
      if (statSync(chemin).isDirectory()) { parcourir(chemin); continue }
      if (!/\.(js|jsx)$/.test(nom) || /\.test\./.test(nom)) continue
      const texte = readFileSync(chemin, 'utf8')
      for (const m of texte.matchAll(/const GAME_TYPE\w* = '([^']+)'/g)) trouves.add(m[1])
      for (const m of texte.matchAll(/saveScore\(\s*[^,]+,\s*'([^']+)'/g)) trouves.add(m[1])
    }
  }
  parcourir(dossier)
  return [...trouves]
}

test('libelleJeu : chaque type de jeu enregistré par l\'application a un nom en français et en anglais', () => {
  const types = typesDeJeu()
  assert.ok(types.length >= 14, `types trouvés : ${types.join(', ')}`)
  for (const type of types) {
    for (const langue of ['fr', 'en']) {
      const nom = libelleJeu(type, langue)
      assert.ok(nom && nom !== type, `${type} (${langue}) sans nom`)
    }
  }
})

test('libelleJeu : type inconnu → renvoyé tel quel ; absent → tiret', () => {
  assert.equal(libelleJeu('jeuInconnu', 'fr'), 'jeuInconnu')
  assert.equal(libelleJeu(null, 'fr'), '—')
  assert.equal(libelleJeu(undefined, 'en'), '—')
})
