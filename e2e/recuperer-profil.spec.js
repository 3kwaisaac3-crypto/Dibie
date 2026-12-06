// Récupération d'un profil (sauvegarde en ligne, lot 5). Les tests tournent sans
// Firebase (playwright.config.js force des variables VITE_FIREBASE_* vides) : le
// bouton est absent et l'écran des profils reste comme avant. Le parcours en
// ligne est vérifié sur l'émulateur (plan du lot 5, tâche 4).
import { test, expect } from '@playwright/test'
import { suivreErreurs } from './outils.js'

test('Sans configuration Firebase : écran des profils inchangé, aucune requête Firebase, aucune erreur', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  const requetesFirebase = []
  page.on('request', r => {
    const { hostname } = new URL(r.url())
    if (/firebase|googleapis|gstatic|google\.com/.test(hostname)) requetesFirebase.push(r.url())
  })
  await page.goto('/')
  await expect(page.locator('.profiles')).toBeVisible()
  await expect(page.getByRole('button', { name: /autre téléphone/ })).toHaveCount(0)
  expect(requetesFirebase).toEqual([])
  expect(erreurs).toEqual([])
})
