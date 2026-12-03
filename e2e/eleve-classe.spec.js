// Section « Ma classe » du tableau de bord élève (sauvegarde en ligne, lot 2).
// Les tests tournent sans Firebase (playwright.config.js force des variables
// VITE_FIREBASE_* vides) : la section est absente et rien ne part en ligne. Le
// parcours en ligne est vérifié sur l'émulateur (plan du lot 2, tâche 5, étape 5).
import { test, expect } from '@playwright/test'
import { suivreErreurs, connecterEleve } from './outils.js'

test('Sans configuration Firebase : tableau de bord élève inchangé, pas de « Ma classe », aucune requête Firebase', async ({ page }) => {
  const erreurs = suivreErreurs(page)
  const requetesFirebase = []
  page.on('request', r => {
    const { hostname } = new URL(r.url())
    if (/firebase|googleapis|gstatic|google\.com/.test(hostname)) requetesFirebase.push(r.url())
  })
  await connecterEleve(page, { pseudo: 'Awa', niveau: 'CE1-CE2' })
  await expect(page.locator('.student-dashboard')).toBeVisible()
  await expect(page.locator('.student-class')).toHaveCount(0)
  expect(requetesFirebase).toEqual([])
  expect(erreurs).toEqual([])
})
