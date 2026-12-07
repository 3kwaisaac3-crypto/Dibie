import React from 'react'

// Bouton du design system.
// variant : primary (rouge profond, texte blanc), secondary (contour), ghost,
//           onBrand (sur le fond rouge de marque), success, danger
// size : md (44 px minimum) ou lg (56 px, actions principales, SIL-CP)
export default function DibieButton({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  const classes = [
    'dibie-btn',
    `dibie-btn--${variant}`,
    `dibie-btn--${size}`,
    fullWidth ? 'dibie-btn--full' : '',
    className
  ].filter(Boolean).join(' ')
  return (
    <button type={type} className={classes} {...rest}>
      {icon && <span className="dibie-btn__icon" aria-hidden="true">{icon}</span>}
      {children != null && <span className="dibie-btn__label">{children}</span>}
    </button>
  )
}
