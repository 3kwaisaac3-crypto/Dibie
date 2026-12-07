import React from 'react'
import DibieLogo from './DibieLogo'

// En-tête d'écran : logo, titre, sous-titre et actions.
// variant : brand (bandeau rouge profond) ou light (fond blanc)
export default function DibieHeader({ title, subtitle, actions, variant = 'brand', showLogo = true, logoSize = 'md', className = '' }) {
  return (
    <header className={`dibie-header dibie-header--${variant} ${className}`.trim()}>
      {showLogo && <DibieLogo size={logoSize} className="dibie-header__logo" />}
      {(title || subtitle) && (
        <div className="dibie-header__text">
          {title && <h1 className="dibie-header__title">{title}</h1>}
          {subtitle && <p className="dibie-header__subtitle">{subtitle}</p>}
        </div>
      )}
      {actions && <div className="dibie-header__actions">{actions}</div>}
    </header>
  )
}
