import React from 'react'

// Message de retour : réussite, erreur, information, attention, encouragement.
// Toujours une icône et un texte en plus de la couleur (WCAG 1.4.1).
// Les erreurs sont annoncées aussitôt (role="alert"), les autres poliment.
const ICONS = { success: '✓', error: '!', info: 'i', warning: '⚠', creative: '★' }

export default function DibieFeedback({ tone = 'info', title, icon, className = '', children }) {
  return (
    <div className={`dibie-feedback dibie-tone-${tone} ${className}`.trim()} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="dibie-feedback__icon" aria-hidden="true">{icon ?? ICONS[tone] ?? 'i'}</span>
      <div className="dibie-feedback__text">
        {title && <strong className="dibie-feedback__title">{title}</strong>}
        {children && <div className="dibie-feedback__message">{children}</div>}
      </div>
    </div>
  )
}
