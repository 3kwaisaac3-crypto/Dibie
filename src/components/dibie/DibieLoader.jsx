import React from 'react'

// Indicateur de chargement : ovale qui pulse (forme du logo) et texte lisible.
// L'animation s'arrête si l'utilisateur a demandé moins de mouvement.
export default function DibieLoader({ label = 'Chargement…', onBrand = false, className = '' }) {
  return (
    <div className={`dibie-loader ${onBrand ? 'dibie-loader--on-brand' : ''} ${className}`.trim()} role="status">
      <span className="dibie-loader__oval" aria-hidden="true" />
      <span className="dibie-loader__label">{label}</span>
    </div>
  )
}
