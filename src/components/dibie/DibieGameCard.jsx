import React from 'react'

// Carte d'accès à un jeu : icône, nom, description courte, badge facultatif.
// tone : couleur d'accent (brand par défaut, ou success, info, warning, creative)
export default function DibieGameCard({ icon, name, description, badge, tone = 'brand', disabled = false, onClick, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`dibie-game-card dibie-tone-${tone} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled}
      {...rest}
    >
      <span className="dibie-game-card__icon" aria-hidden="true">{icon}</span>
      <span className="dibie-game-card__name">{name}</span>
      {description && <span className="dibie-game-card__desc">{description}</span>}
      {badge && <span className="dibie-game-card__badge">{badge}</span>}
    </button>
  )
}
