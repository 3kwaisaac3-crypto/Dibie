// Page « Données personnelles » (sauvegarde en ligne, lot 0 ; spec
// docs/superpowers/specs/2026-11-30-sauvegarde-en-ligne-design.md §5.6) :
// accessible sans profil, depuis les profils et depuis l'espace adulte.
import { test, expect } from '@playwright/test'
import { suivreErreurs } from './outils.js'

test('Lien « Données personnelles » depuis les profils, en français puis en anglais', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Données personnelles' }).click()
  await expect(page.locator('h1')).toHaveText('Données personnelles')
  const texte = page.locator('.privacy')
  await expect(texte).toContainText('pseudonyme, niveau, classe et scores')
  await expect(texte).toContainText('école de la classe : nom, ville, région, département, arrondissement et type')
  await expect(texte).toContainText('À la création d’une classe')
  await expect(texte).toContainText('L’école de la classe n’est vue que par l’enseignant et Isaac')
  await expect(texte).toContainText('Le parent peut retirer l’enfant de son téléphone')
  await expect(texte).toContainText('Toute personne à qui ce code est confié peut suivre l’enfant')
  await expect(texte).toContainText('jusqu’à la fin de l’année scolaire 2026-2027')
  await expect(texte).toContainText('Isaac')
  await expect(texte).toContainText('juriste')
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.locator('.profiles')).toBeVisible()

  await page.getByRole('button', { name: /English/ }).click()
  await page.getByRole('button', { name: 'Personal data' }).click()
  await expect(page.locator('h1')).toHaveText('Personal data')
  await expect(page.locator('.privacy')).toContainText('end of the 2026-2027 school year')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('.profiles')).toBeVisible()
  expect(erreurs).toEqual([])
})

test('Lien « Données personnelles » depuis l\'espace adulte : retour à l\'espace adulte', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Espace adulte' }).click()
  await page.getByRole('button', { name: 'Données personnelles' }).click()
  await expect(page.locator('h1')).toHaveText('Données personnelles')
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.locator('.role-select__gate')).toBeVisible()
  expect(erreurs).toEqual([])
})
