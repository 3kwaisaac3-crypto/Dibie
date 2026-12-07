import React from 'react'

// Navigation par onglets ou barre de menu.
// items : [{ id, label, icon }] ; active : id courant ; onSelect(id)
// layout : tabs (en ligne, défile sur petit écran) ou bar (barre du bas, icônes au-dessus)
export default function DibieNavigation({ items, active, onSelect, label = 'Navigation', layout = 'tabs', className = '' }) {
  return (
    <nav className={`dibie-nav dibie-nav--${layout} ${className}`.trim()} aria-label={label}>
      <ul className="dibie-nav__list">
        {items.map(item => {
          const current = item.id === active
          return (
            <li key={item.id}>
              <button
                type="button"
                className={`dibie-nav__item ${current ? 'is-active' : ''}`}
                aria-current={current ? 'page' : undefined}
                onClick={() => onSelect?.(item.id)}
              >
                {item.icon && <span className="dibie-nav__icon" aria-hidden="true">{item.icon}</span>}
                <span className="dibie-nav__label">{item.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
