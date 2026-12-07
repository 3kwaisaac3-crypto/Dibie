import React from 'react'

// Logo officiel de Dibiè (ovale rouge). Seul point d'affichage du logo dans
// l'application : ne jamais recréer le logo en texte ou avec une autre police.
// Fichiers : public/assets/brand/ (voir docs/DIBIE_DESIGN_SYSTEM.md, « Logo »).
// Les proportions sont toujours conservées : seule la hauteur est fixée.
const SOURCES = {
  lg: { webp: '/assets/brand/dibie-logo.webp', png: '/assets/brand/dibie-logo.png' },
  md: { webp: '/assets/brand/dibie-logo-header.webp', png: '/assets/brand/dibie-logo-header.png' },
  sm: { webp: '/assets/brand/dibie-logo-small.webp', png: '/assets/brand/dibie-logo-small.png' }
}
// Rapport largeur / hauteur du logo rogné (756 × 393 px)
export const LOGO_RATIO = 756 / 393
const HEIGHTS = { sm: 32, md: 56, lg: 120 }

export default function DibieLogo({ size = 'md', height, alt = 'Dibiè', className = '' }) {
  const src = SOURCES[size] ?? SOURCES.md
  const h = height ?? HEIGHTS[size] ?? HEIGHTS.md
  return (
    <picture className={`dibie-logo dibie-logo--${size} ${className}`.trim()}>
      <source srcSet={src.webp} type="image/webp" />
      <img src={src.png} alt={alt} height={h} width={Math.round(h * LOGO_RATIO)} decoding="async" />
    </picture>
  )
}
