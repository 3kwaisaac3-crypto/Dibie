import React from 'react'
import { levelMeta } from './levels'

// Carte de niveau scolaire (SIL-CP, CE1-CE2, CM1-CM2) : numéro, symbole,
// couleur du niveau, libellé et indication. Bouton si onClick est fourni.
export default function DibieLevelCard({ level, label, language = 'fr', selected = false, onClick, className = '' }) {
  const meta = levelMeta(level)
  if (!meta) return null
  const text = meta[language] ?? meta.fr
  const content = (
    <>
      <span className="dibie-level-card__badge" aria-hidden="true">
        <span className="dibie-level-card__symbol">{meta.symbol}</span>
        <span className="dibie-level-card__number">{meta.number}</span>
      </span>
      <span className="dibie-level-card__body">
        <span className="dibie-level-card__title">{text.title}</span>
        <span className="dibie-level-card__label">{label ?? level}</span>
        <span className="dibie-level-card__hint">{text.hint}</span>
      </span>
    </>
  )
  const classes = `dibie-level-card dibie-tone-${meta.tone} ${selected ? 'is-selected' : ''} ${className}`.trim()
  if (!onClick) return <div className={classes}>{content}</div>
  return (
    <button type="button" className={classes} aria-pressed={selected} onClick={onClick}>
      {content}
    </button>
  )
}
