import React, { useEffect, useId, useRef } from 'react'

// Fenêtre modale sur l'élément natif <dialog> : focus piégé, touche Échap,
// retour du focus à l'élément d'origine à la fermeture (gérés par le navigateur).
// role="alertdialog" pour une confirmation qui attend une réponse.
export default function DibieModal({ open, onClose, title, children, actions, closeLabel = 'Fermer', role, className = '' }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`dibie-modal ${className}`.trim()}
      role={role}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose?.() }}
      onClick={(e) => { if (e.target === ref.current) onClose?.() }}
    >
      <div className="dibie-modal__panel">
        <div className="dibie-modal__head">
          <h2 id={titleId} className="dibie-modal__title">{title}</h2>
          <button type="button" className="dibie-modal__close" aria-label={closeLabel} onClick={() => onClose?.()}>✕</button>
        </div>
        <div className="dibie-modal__body">{children}</div>
        {actions && <div className="dibie-modal__actions">{actions}</div>}
      </div>
    </dialog>
  )
}
