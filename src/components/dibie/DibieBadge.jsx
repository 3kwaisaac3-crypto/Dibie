import React from 'react'

// Pastille : récompense, statut ou niveau. tone : brand, success, info, warning, creative, neutral, level-1…
export default function DibieBadge({ tone = 'brand', icon, className = '', children }) {
  return (
    <span className={`dibie-badge dibie-tone-${tone} ${className}`.trim()}>
      {icon && <span className="dibie-badge__icon" aria-hidden="true">{icon}</span>}
      {children}
    </span>
  )
}
