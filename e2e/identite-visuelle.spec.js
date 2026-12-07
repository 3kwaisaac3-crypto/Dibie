// Identité visuelle : logo officiel, écran de référence du design system,
// absence de l'ancienne couleur. Voir docs/DIBIE_DESIGN_SYSTEM.md.
import { test, expect } from '@playwright/test'
import { connecterEleve } from './outils.js'

async function pasDeDebordement(page) {
  const { large, ecran } = await page.evaluate(() => ({ large: document.documentElement.scrollWidth, ecran: innerWidth }))
  expect(large, `page de ${large} px pour un écran de ${ecran} px`).toBeLessThanOrEqual(ecran + 1)
}

// Ancien violet #667eea / #764ba2, en valeur calculée
const ANCIENNES_COULEURS = ['rgb(102, 126, 234)', 'rgb(118, 75, 162)']

async function sansAncienneCouleur(page) {
  const trouves = await page.evaluate(anciennes => [...document.querySelectorAll('body *')]
    .filter(e => {
      const s = getComputedStyle(e)
      return anciennes.some(c => [s.color, s.backgroundColor, s.borderTopColor, s.backgroundImage].some(v => v.includes(c)))
    })
    .map(e => e.tagName + '.' + e.className)
    .slice(0, 5), ANCIENNES_COULEURS)
  expect(trouves).toEqual([])
}

test('Accueil : le titre est le logo officiel, sans l\'ancienne couleur', async ({ page }) => {
  await page.goto('/')
  const logo = page.locator('.profiles__logo h1 img')
  await expect(page.getByRole('heading', { level: 1, name: 'Dibiè' })).toBeVisible()
  await expect(logo).toBeVisible()
  // Image réellement chargée et proportions du logo conservées (756 × 393)
  const { naturelle, rapport } = await logo.evaluate(img => ({ naturelle: img.naturalWidth, rapport: img.getBoundingClientRect().width / img.getBoundingClientRect().height }))
  expect(naturelle).toBeGreaterThan(0)
  expect(rapport).toBeCloseTo(756 / 393, 1)
  await sansAncienneCouleur(page)
})

test('Tableau de bord élève : logo et nouvelle identité', async ({ page }) => {
  await connecterEleve(page)
  await expect(page.locator('.student-dashboard__brand img')).toBeVisible()
  await expect(page.locator('.student-dashboard')).toHaveClass(/dibie-level--1/)
  await sansAncienneCouleur(page)
  await pasDeDebordement(page)
})

for (const adresse of ['/design-system', '/#design-system']) {
  test(`Écran de référence ouvert par ${adresse}`, async ({ page }) => {
    await page.goto(adresse)
    await expect(page.getByRole('heading', { name: 'Dibiè Design System' })).toBeVisible()
    for (const lettre of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
      await expect(page.locator('.ds-section__letter', { hasText: lettre })).toHaveCount(1)
    }
    await expect(page.locator('.dibie-level-card')).toHaveCount(3)
    await pasDeDebordement(page)
    await sansAncienneCouleur(page)
  })
}

test('Écran de référence : fenêtre modale au clavier, exemple de jeu jouable', async ({ page }) => {
  await page.goto('/design-system')
  const ouvrir = page.getByRole('button', { name: 'Ouvrir la fenêtre' })
  await ouvrir.click()
  const fenetre = page.getByRole('dialog', { name: 'Quitter la partie ?' })
  await expect(fenetre).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(fenetre).toBeHidden()
  await expect(ouvrir).toBeFocused()

  // Exemple de jeu : une bonne réponse donne un message de réussite et 1 point
  await page.getByRole('button', { name: /le veau/ }).click()
  await expect(page.locator('.ds-game').getByRole('status').filter({ hasText: 'Bravo' })).toBeVisible()
  await expect(page.locator('.ds-game .dibie-badge').first()).toHaveText(/1 pts/)
})

test('L\'écran de référence n\'est pas proposé aux élèves', async ({ page }) => {
  await connecterEleve(page)
  await expect(page.getByText('Design System')).toHaveCount(0)
})
