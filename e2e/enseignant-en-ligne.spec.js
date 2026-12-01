// Section « Ma classe en ligne » de l'espace Enseignant (sauvegarde en ligne,
// lot 1). Les tests tournent sans Firebase (playwright.config.js force des
// variables VITE_FIREBASE_* vides) : la section est absente et l'espace
// Enseignant reste comme avant. Le parcours en ligne est vérifié sur
// l'émulateur Firebase (docs/superpowers/plans/2026-11-30-...-lots-0-1.md,
// tâche 5, étape 4).
import { test, expect } from '@playwright/test'
import { suivreErreurs, ouvrirEspaceAdulte } from './outils.js'

test('Sans configuration Firebase : espace Enseignant inchangé, aucune section en ligne, aucune erreur', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  const requetesFirebase = []
  // Requêtes vers les serveurs de Firebase ou de Google (pas nos propres
  // fichiers src/sync/firebase*.js, servis par Vite en développement)
  page.on('request', r => {
    const { hostname } = new URL(r.url())
    if (/firebase|googleapis|gstatic|google\.com/.test(hostname)) requetesFirebase.push(r.url())
  })
  await page.goto('/')
  await ouvrirEspaceAdulte(page)
  await page.locator('.role-select__card', { hasText: 'Enseignant' }).click()
  await expect(page.locator('.teacher-dashboard')).toBeVisible()
  await expect(page.locator('.teacher-dashboard h2', { hasText: 'Progression des élèves' })).toBeVisible()
  await expect(page.locator('.teacher-cloud')).toHaveCount(0)
  expect(requetesFirebase).toEqual([])
  expect(erreurs).toEqual([])
})
