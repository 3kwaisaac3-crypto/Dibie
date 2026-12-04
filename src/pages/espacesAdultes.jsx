// Espaces adultes chargés à part (sauvegarde en ligne, lot 4) : un élève ne les
// télécharge pas au démarrage. Le service worker garde tous les fichiers du
// build, ils restent donc disponibles hors ligne.
import React, { lazy } from 'react'
import { useAppStore } from '../stores/appStore'

// Fichier introuvable (réseau coupé avant la mise en cache, nouvelle version) :
// un message et un bouton, jamais un écran blanc
function ChargementImpossible() {
  const { language } = useAppStore()
  return (
    <div style={{ padding: '30px', textAlign: 'center' }} role="alert">
      <p>{language === 'fr' ? 'Cette page n’a pas pu être chargée.' : 'This page could not be loaded.'}</p>
      <button style={{ minHeight: '44px', padding: '8px 16px' }} onClick={() => window.location.reload()}>
        {language === 'fr' ? 'Réessayer' : 'Try again'}
      </button>
    </div>
  )
}

const charger = (importer) => lazy(() => importer().catch(() => ({ default: ChargementImpossible })))

export const TeacherDashboard = charger(() => import('./TeacherDashboard'))
export const ParentDashboard = charger(() => import('./ParentDashboard'))
export const AdminDashboard = charger(() => import('./AdminDashboard'))
