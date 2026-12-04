import { Children, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'

const AUTOPLAY_DELAY = 5500
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const pad = (value) => String(value).padStart(2, '0')

// Carrousel horizontal à défilement aimanté : 3 fiches sur ordinateur, 2 sur tablette, 1 et un aperçu sur mobile.
export default function TeamCarousel({ label, children }) {
  const slides = Children.toArray(children)
  const count = slides.length
  const root = useRef(null)
  const track = useRef(null)
  const frame = useRef(0)
  const [view, setView] = useState({ index: 0, perView: 1, overflow: false, atEnd: false })
  const [hovered, setHovered] = useState(false)
  const [stopped, setStopped] = useState(() => reduceMotion())
  const [inView, setInView] = useState(false)
  const latest = useRef(view)
  latest.current = view

  const measure = useCallback(() => {
    const el = track.current
    const first = el?.children[0]
    if (!first) return
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0
    const step = first.getBoundingClientRect().width + gap
    const max = el.scrollWidth - el.clientWidth
    const perView = Math.max(1, Math.min(count, Math.round((el.clientWidth + gap) / step)))
    const atEnd = el.scrollLeft >= max - 4
    const index = atEnd ? Math.max(0, count - perView) : Math.min(count - 1, Math.round(el.scrollLeft / step))
    setView((current) => (current.index === index && current.perView === perView && current.overflow === max > 4 && current.atEnd === atEnd
      ? current
      : { index, perView, overflow: max > 4, atEnd }))
  }, [count])

  const goTo = useCallback((target) => {
    const el = track.current
    if (!el?.children.length) return
    const index = Math.max(0, Math.min(count - 1, target))
    const offset = el.children[index].offsetLeft - el.children[0].offsetLeft
    el.scrollTo({ left: offset, behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [count])

  useEffect(() => {
    const el = track.current
    if (!el) return undefined
    measure()
    const onScroll = () => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    el.addEventListener('scroll', onScroll, { passive: true })
    const visibility = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 })
    visibility.observe(root.current)
    return () => {
      cancelAnimationFrame(frame.current)
      resize.disconnect()
      visibility.disconnect()
      el.removeEventListener('scroll', onScroll)
    }
  }, [measure])

  // Défilement automatique : seulement visible à l'écran, sans survol ni focus, et relancé après chaque déplacement.
  useEffect(() => {
    if (stopped || hovered || !inView || !view.overflow) return undefined
    const timer = setInterval(() => {
      // Pas de défilement pendant qu'une fiche est dépliée (bio en cours de lecture).
      if (document.hidden || root.current?.querySelector('[aria-expanded="true"]')) return
      const { atEnd, index } = latest.current
      goTo(atEnd ? 0 : index + 1)
    }, AUTOPLAY_DELAY)
    return () => clearInterval(timer)
  }, [stopped, hovered, inView, view.overflow, view.index, goTo])

  function onKeyDown(event) {
    if (event.target !== track.current) return
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(view.index + 1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(view.index - 1) }
  }

  const last = Math.min(count, view.index + view.perView)
  const progress = count ? last / count : 0

  return <section
    ref={root}
    className={view.overflow ? 'team-carousel has-overflow' : 'team-carousel'}
    aria-roledescription="carrousel"
    aria-label={label}
    onPointerEnter={() => setHovered(true)}
    onPointerLeave={() => setHovered(false)}
    onFocus={() => setHovered(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false) }}
  >
    <div ref={track} className="team-carousel-track" tabIndex={view.overflow ? 0 : -1} onKeyDown={onKeyDown} aria-live={stopped ? 'polite' : 'off'}>
      {slides.map((slide, index) => <div key={slide.key ?? index} className="team-carousel-slide" role="group" aria-roledescription="diapositive" aria-label={`${index + 1} sur ${count}`}>
        {slide}
      </div>)}
    </div>

    {view.overflow && <div className="team-carousel-controls">
      <div className="team-carousel-progress" aria-hidden="true"><span style={{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }} /></div>
      <p className="team-carousel-count">
        <strong>{view.perView > 1 ? `${pad(view.index + 1)}-${pad(last)}` : pad(view.index + 1)}</strong> / {pad(count)}
      </p>
      <div className="team-carousel-buttons">
        <button type="button" className="team-carousel-button is-quiet" onClick={() => setStopped((value) => !value)} aria-label={stopped ? 'Relancer le défilement automatique' : 'Mettre en pause le défilement automatique'}>
          {stopped ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button type="button" className="team-carousel-button" onClick={() => goTo(view.index - 1)} disabled={view.index === 0} aria-label="Membre précédent"><ArrowLeft size={17} /></button>
        <button type="button" className="team-carousel-button" onClick={() => goTo(view.index + 1)} disabled={view.atEnd} aria-label="Membre suivant"><ArrowRight size={17} /></button>
      </div>
    </div>}
  </section>
}
