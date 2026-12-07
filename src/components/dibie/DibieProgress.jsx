import React from 'react'

// Barre de progression accessible (role="progressbar"), avec texte visible :
// la progression n'est jamais donnée par la couleur seule.
export default function DibieProgress({ value, max = 100, label, valueText, tone = 'brand', className = '' }) {
  const safeMax = max > 0 ? max : 1
  const clamped = Math.min(Math.max(value, 0), safeMax)
  const percent = Math.round((clamped / safeMax) * 100)
  const text = valueText ?? `${clamped} / ${safeMax}`
  return (
    <div className={`dibie-progress dibie-tone-${tone} ${className}`.trim()}>
      {label && (
        <div className="dibie-progress__head">
          <span className="dibie-progress__label">{label}</span>
          <span className="dibie-progress__value">{text}</span>
        </div>
      )}
      <div
        className="dibie-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={text}
      >
        <div className="dibie-progress__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
