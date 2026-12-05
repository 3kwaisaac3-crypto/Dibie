// Espace Parent en ligne (sauvegarde en ligne, lot 4). Les tests tournent sans
// Firebase (playwright.config.js force des variables VITE_FIREBASE_* vides) : la
// section est absente et l'espace Parent reste comme avant. Le parcours en ligne
// est vérifié sur l'émulateur (plan du lot 4, tâche 5).
import { test, expect } from '@playwright/test'
import { suivreErreurs, ouvrirEspaceAdulte } from './outils.js'

test('Sans configuration Firebase : espace Parent inchangé, aucune section en ligne, aucune requête Firebase, aucune erreur', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  const requetesFirebase = []
  page.on('request', r => {
    const { hostname } = new URL(r.url())
    if (/firebase|googleapis|gstatic|google\.com/.test(hostname)) requetesFirebase.push(r.url())
  })
  await page.goto('/')
  await ouvrirEspaceAdulte(page)
  await page.locator('.role-select__card', { hasText: 'Parent' }).click()
  await expect(page.getByRole('heading', { name: 'Conseils' })).toBeVisible()
  await expect(page.locator('.parent-cloud')).toHaveCount(0)
  expect(requetesFirebase).toEqual([])
  expect(erreurs).toEqual([])
})
