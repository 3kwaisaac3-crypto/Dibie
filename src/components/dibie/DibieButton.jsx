import React, { forwardRef } from 'react'

// Bouton du design system.
// variant : primary (rouge profond, texte blanc), secondary (contour), ghost,
//           onBrand (sur le fond rouge de marque), success, danger
// size : md (44 px minimum) ou lg (56 px, actions principales, SIL-CP)
// ref : transmise au <button> (pour y placer le focus)
const DibieButton = forwardRef(function DibieButton({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon,
  type = 'button',
  className = '',
  children,
  ...rest
}, ref) {
  const classes = [
    'dibie-btn',
    `dibie-btn--${variant}`,
    `dibie-btn--${size}`,
    fullWidth ? 'dibie-btn--full' : '',
    className
  ].filter(Boolean).join(' ')
  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {icon && <span className="dibie-btn__icon" aria-hidden="true">{icon}</span>}
      {children != null && <span className="dibie-btn__label">{children}</span>}
    </button>
  )
})

export default DibieButton
