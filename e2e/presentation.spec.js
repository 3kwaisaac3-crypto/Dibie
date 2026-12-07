// Présentation sur ordinateur, tablette et téléphone.
import { test, expect } from '@playwright/test'
import { connecterEleve, ouvrirEspaceAdulte, ouvrirMotsCroises, choisir } from './outils.js'

async function pasDeDefilementHorizontal(page) {
  // .app masque ce qui dépasse : la largeur de la page ne suffit pas, on regarde
  // aussi chaque élément. Le texte réservé aux lecteurs d'écran est exclu.
  const { large, ecran, depassent } = await page.evaluate(() => ({
    large: document.documentElement.scrollWidth,
    ecran: innerWidth,
    depassent: [...document.querySelectorAll('.app *')]
      .filter(e => !e.closest('.wordsearch-sr-only') && e.getBoundingClientRect().right > innerWidth + 1)
      .map(e => e.tagName + '.' + e.className)
      .slice(0, 5)
  }))
  expect(large, `page de ${large} px pour un écran de ${ecran} px`).toBeLessThanOrEqual(ecran + 1)
  expect(depassent, `éléments au-delà de ${ecran} px`).toEqual([])
}

// Anomalie A-02 (audit 2026-10-29), corrigée : sur téléphone et tablette, le
// sélecteur de langue recouvrait le contenu.
async function selecteurSansChevauchement(page, selecteurContenu) {
  const recouverts = await page.evaluate(contenu => {
    const s = document.querySelector('.global-language-toggle').getBoundingClientRect()
    return [...document.querySelectorAll(contenu)]
      .filter(e => {
        const r = e.getBoundingClientRect()
        return r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top
      })
      .map(e => e.textContent.trim().slice(0, 40))
  }, selecteurContenu)
  expect(recouverts).toEqual([])
}

test('Profils et tableau de bord : pas de débordement horizontal', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.profiles__demo-notice')).toContainText('Mode démonstration')
  await pasDeDefilementHorizontal(page)
  await page.screenshot({ path: test.info().outputPath('profils.png'), fullPage: true })
  await connecterEleve(page, { pseudo: 'Pseudonyme de vingt c' })
  await pasDeDefilementHorizontal(page)
  await page.screenshot({ path: test.info().outputPath('tableau-de-bord.png'), fullPage: true })
  // Écran des profils avec un pseudonyme long dans la liste
  await page.locator('.student-dashboard__back').click()
  await expect(page.locator('.profiles__card')).toBeVisible()
  await pasDeDefilementHorizontal(page)
})

// Revue de la phase 0 : un pseudonyme d'un seul mot long poussait « Profil » et
// ❌ hors de l'écran, et l'élève restait bloqué.
test('Pseudonyme de 20 lettres sans espace à 320 px : boutons visibles et cliquables, nom entier', async ({ page }) => {
  const pseudo = 'ABCDEFGHIJKLMNOPQRST'
  await page.setViewportSize({ width: 320, height: 640 })
  await connecterEleve(page, { pseudo })
  // Valeur réellement enregistrée, après maxLength et nettoyage
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dibieProfiles'))[0].name)).toBe(pseudo)
  await expect(page.locator('.student-dashboard__user h1')).toContainText(pseudo)
  await pasDeDefilementHorizontal(page)
  await expect(page.locator('.student-dashboard__back')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.student-dashboard__logout')).toBeInViewport({ ratio: 1 })

  await page.locator('.student-dashboard__back').click()
  await expect(page.locator('.profiles__card')).toContainText(pseudo)
  await pasDeDefilementHorizontal(page)

  await page.locator('.profiles__card').click()
  await page.getByRole('button', { name: 'Déconnexion' }).click()
  await expect(page.locator('.profiles')).toBeVisible()

  // Tableau enseignant : le nom ne pousse pas le tableau hors de l'écran
  await page.evaluate(id => {
    localStorage.setItem('dibieScores', JSON.stringify([{ userId: id, gameType: 'crossword', score: 10, niveau: 'SIL-CP', date: new Date().toISOString() }]))
  }, await page.evaluate(() => JSON.parse(localStorage.getItem('dibieProfiles'))[0].id))
  await ouvrirEspaceAdulte(page)
  await page.getByRole('button', { name: /Enseignant/ }).click()
  await expect(page.locator('.teacher-dashboard__table')).toContainText(pseudo)
  await pasDeDefilementHorizontal(page)
  await expect(page.locator('.teacher-dashboard__logout')).toBeInViewport({ ratio: 1 })
})

test('Liste de profils illisible : message à la création, contenu jamais écrasé', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('dibieProfiles', '{illisible'))
  await page.getByLabel('Pseudonyme').fill('Soleil')
  await page.getByRole('button', { name: 'Créer et jouer' }).click()
  await expect(page.locator('.profiles__error')).toContainText('Impossible d\'enregistrer le profil')
  expect(await page.evaluate(() => localStorage.getItem('dibieProfiles'))).toBe('{illisible')
})

// L'écran des profils est long sur téléphone : le tableau de bord doit s'ouvrir en haut
test('Changement d\'écran : retour en haut de page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.getByLabel('Pseudonyme').fill('Hauteur')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Créer et jouer' }).click()
  await expect(page.locator('.student-dashboard')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('Écran des profils : français et anglais', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /English/ }).click()
  await expect(page.locator('.profiles__demo-notice')).toContainText('Demo mode')
  await expect(page.getByLabel('Nickname')).toBeVisible()
  await page.getByRole('button', { name: /Français/ }).click()
  await expect(page.getByLabel('Pseudonyme')).toBeVisible()
})

test('Espace adulte : question sans valeur de sécurité, sélecteur sans chevauchement', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Espace adulte' }).click()
  await expect(page.locator('.role-select__notice')).toContainText('pas une sécurité réelle')
  await page.locator('#role-select-answer').fill('1')
  await page.getByRole('button', { name: 'Entrer' }).click()
  await expect(page.locator('.role-select__error')).toBeVisible()
  await expect(page.locator('.role-select__grid')).toHaveCount(0)
  await pasDeDefilementHorizontal(page)
  await selecteurSansChevauchement(page, '.role-select__gate button, .role-select__gate input, .role-select__back')
})

test('Service worker absent sur le serveur de développement', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.profiles')).toBeVisible()
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
})

test('Écran de choix des mots croisés : pas de débordement horizontal', async ({ page }) => {
  await ouvrirMotsCroises(page)
  await pasDeDefilementHorizontal(page)
  await page.screenshot({ path: test.info().outputPath('choix.png'), fullPage: true })
})

// Anomalie A-01 (audit 2026-10-29), corrigée : sur téléphone, la grille
// dépassait la largeur de l'écran. 320 px : plus petit téléphone courant.
test('Grille de mots croisés entièrement visible en largeur', async ({ page }) => {
  await grilleVisibleEnLargeur(page)
})

test('Grille entièrement visible en largeur sur un petit téléphone (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await grilleVisibleEnLargeur(page)
})

test('Sélecteur de langue : ne recouvre pas le contenu sur petit écran', async ({ page }, info) => {
  test.skip(info.project.name === 'ordinateur', 'sélecteur fixé dans le coin sur ordinateur, voulu')
  await ouvrirMotsCroises(page)
  await selecteurSansChevauchement(page, '.crossword-select button, .crossword-select input, .crossword-select label')
  await choisir(page, { type: 'Français', niveau: 'CM1-CM2', sujet: 'Digestion' })
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.locator('.eclipse-board')).toBeVisible()
  await selecteurSansChevauchement(page, '.eclipse-board, .clues-col h3, .clue, .eclipse-back-btn')
})

test('Mots mêlés : pas de débordement horizontal', async ({ page }) => {
  await connecterEleve(page)
  await page.getByRole('button', { name: /Mots Mêlés/ }).click()
  await page.locator('.wordsearch-select__start').click()
  await expect(page.locator('.wordsearch-game')).toBeVisible()
  await pasDeDefilementHorizontal(page)
})

test('Hors ligne : le sélecteur de langue reste utilisable', async ({ page, context }) => {
  await connecterEleve(page)
  await context.setOffline(true)
  await expect(page.locator('.offline-banner')).toBeVisible()
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.locator('.global-lang-btn.active')).toContainText('EN')
  await context.setOffline(false)
})

// Anomalie A-03 (audit 2026-10-29), corrigée : le bouton était très loin sous
// la liste des sujets.
test('Bouton Commencer visible sans défiler sur petit écran', async ({ page }, info) => {
  test.skip(info.project.name === 'ordinateur', 'bouton sous la liste sur ordinateur, voulu')
  await ouvrirMotsCroises(page)
  const choix = page.locator('.crossword-select')
  await choix.getByRole('button', { name: 'CM1-CM2', exact: true }).click()
  await expect(page.locator('.crossword-select__grid button').first()).toBeVisible()
  const bouton = page.getByRole('button', { name: 'Commencer' })
  await expect(bouton).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => window.scrollTo(0, 400))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect(bouton).toBeInViewport({ ratio: 1 })
})

// Anomalie A-04 (audit 2026-10-29), corrigée : pas d'icône, /favicon.ico en 404.
// Nouvelle identité (2026-12-07) : plusieurs icônes déclarées (PNG 32 et 48 px,
// SVG) ; chacune doit exister et avoir le type annoncé.
test('Icône du site déclarée et disponible', async ({ page, request }) => {
  await page.goto('/')
  const icones = await page.locator('link[rel="icon"]').evaluateAll(liens =>
    liens.map(l => ({ adresse: l.getAttribute('href'), type: l.getAttribute('type') })))
  expect(icones.length).toBeGreaterThan(0)
  expect(icones.map(i => i.type)).toContain('image/svg+xml')
  for (const { adresse, type } of icones) {
    const reponse = await request.get(adresse)
    expect(reponse.status(), adresse).toBe(200)
    // Le serveur de développement répond 200 même pour un fichier absent,
    // mais en HTML : le type prouve que le fichier existe
    expect(reponse.headers()['content-type'], adresse).toContain(type)
    if (type === 'image/svg+xml') expect(await reponse.text()).toContain('<svg')
  }
})

async function grilleVisibleEnLargeur(page) {
  await ouvrirMotsCroises(page)
  await choisir(page, { type: 'Français', niveau: 'CM1-CM2', sujet: 'Digestion' })
  await page.getByRole('button', { name: 'Commencer' }).click()
  const grille = page.locator('.eclipse-board')
  await expect(grille).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('grille.png'), fullPage: true })
  const { gauche, droite, ecran } = await grille.evaluate(el => {
    const r = el.getBoundingClientRect()
    return { gauche: r.left, droite: r.right, ecran: innerWidth }
  })
  expect(gauche).toBeGreaterThanOrEqual(0)
  expect(droite, `grille jusqu'à ${Math.round(droite)} px pour ${ecran} px`).toBeLessThanOrEqual(ecran)
  await pasDeDefilementHorizontal(page)
}
