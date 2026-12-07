import React from 'react'

// État vide : rien à afficher encore (aucun score, aucune grille pour ce niveau…).
export default function DibieEmptyState({ icon = '🗂️', title, message, action, className = '' }) {
  return (
    <div className={`dibie-empty ${className}`.trim()}>
      <span className="dibie-empty__icon" aria-hidden="true">{icon}</span>
      {title && <h3 className="dibie-empty__title">{title}</h3>}
      {message && <p className="dibie-empty__message">{message}</p>}
      {action && <div className="dibie-empty__action">{action}</div>}
    </div>
  )
}
