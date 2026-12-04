import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { KeyRound, X } from 'lucide-react'

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const focusableSelector = 'a[href], button:not([disabled]), input:not([hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])'

// Panneau latéral commun : glisse depuis la droite, se ferme avec Échap, le fond ou la croix,
// garde le focus à l'intérieur et le rend à l'élément d'origine à la fermeture.
// footer et children peuvent être des fonctions qui reçoivent close : close() ferme avec l'animation,
// close(true) ferme même pendant un envoi (après un enregistrement réussi, par exemple).
export default function Drawer({ eyebrow, title, lead, icon: Icon = KeyRound, wide = false, busy, onClose, footer, children }) {
  const titleId = useId()
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  const busyRef = useRef(busy)
  const [leaving, setLeaving] = useState(false)
  closeRef.current = onClose
  busyRef.current = busy

  const requestClose = useCallback((force) => {
    if (busyRef.current && force !== true) return
    setLeaving(true)
    window.setTimeout(() => closeRef.current(), reduceMotion() ? 0 : 280)
  }, [])

  useEffect(() => {
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const start = panelRef.current?.querySelector('input:not([hidden]):not([type=file])') || panelRef.current?.querySelector('.account-drawer-foot a, .account-drawer-close')
    start?.focus()
    return () => {
      document.body.style.overflow = overflow
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') requestClose()
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = [...panelRef.current.querySelectorAll(focusableSelector)]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose])

  return <div className={`account-drawer${leaving ? ' is-leaving' : ''}`}>
    <div className="account-drawer-backdrop" onMouseDown={() => requestClose()} aria-hidden="true" />
    <aside ref={panelRef} className={`account-drawer-panel${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="account-drawer-head">
        <div className="account-drawer-top">
          <span className="account-drawer-icon"><Icon size={19} /></span>
          <button className="account-drawer-close" type="button" onClick={() => requestClose()} disabled={busy} aria-label="Fermer"><X size={19} /></button>
        </div>
        <p className="account-drawer-kicker">{eyebrow}</p>
        <h2 id={titleId}>{title}</h2>
        {lead && <p className="account-drawer-lead">{lead}</p>}
      </header>
      <div className="account-drawer-body">{typeof children === 'function' ? children(requestClose) : children}</div>
      {footer && <footer className="account-drawer-foot">{typeof footer === 'function' ? footer(requestClose) : footer}</footer>}
    </aside>
  </div>
}

// Message d'erreur ramené dans la partie visible du panneau dès qu'il apparaît.
export function FormError({ message }) {
  const ref = useRef(null)
  useEffect(() => {
    if (message) ref.current?.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [message])
  if (!message) return null
  return <p ref={ref} className="admin-error" role="alert">{message}</p>
}
