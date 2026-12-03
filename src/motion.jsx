import { Component, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const sceneAllowed = !reducedMotion()

// Si WebGL est indisponible ou si le module 3D ne charge pas, la page reste utilisable sans la scène.
export class SceneBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const inner = 'main > section:not(.pro-hero):not(.about-hero)'
const revealTargets = [
  `${inner} .section-label`,
  '.intro-body', '.expertise-highlight > *', '.section-heading > p', '.solution-card',
  '.approach-copy > p', '.method-list > div',
  '.projects-heading > p', '.featured-project', '.projects-coming',
  '.sectors-heading > p', '.sector-grid > div',
  '.impact-heading > p', '.metrics > div',
  '.contact-intro > p', '.contact-detail', '.contact-form',
  '.about-two-columns > div', '.objective-grid > article',
  '.about-work-copy > p', '.about-work-copy li',
  '.about-senegal > p', '.about-values > div', '.about-partners > p', '.about-partners > .button',
  '.footer-top > *',
].join(', ')

export function useSiteMotion(scope) {
  useGSAP(() => {
    const find = gsap.utils.selector(scope)
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
      const heroItems = find('.pro-hero h1, .pro-hero .hero-copy, .pro-hero .hero-actions, .pro-hero .hero-trust, .about-hero > *')
      if (heroItems.length) intro.from(heroItems, { y: 44, autoAlpha: 0, duration: 1, stagger: 0.12 })

      const frame = find('.pro-hero .media-frame')
      if (frame.length) {
        intro
          .from(frame, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power4.inOut' }, 0.15)
          .from(find('.pro-hero .media-caption'), { y: 12, autoAlpha: 0, duration: 0.6 }, '-=0.45')
        gsap.to(find('.pro-hero .media-frame img'), {
          scale: 1.08, yPercent: 4, ease: 'none',
          scrollTrigger: { trigger: find('.pro-hero')[0], start: 'top top', end: 'bottom top', scrub: true },
        })
      }

      const targets = find(revealTargets)
      if (targets.length) {
        gsap.set(targets, { y: 36, autoAlpha: 0 })
        const reveal = (batch) => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.85, stagger: 0.08, ease: 'power3.out', overwrite: true })
        ScrollTrigger.batch(targets, { start: 'top 90%', once: true, onEnter: reveal, onEnterBack: reveal })
      }

      // Grands titres : le titre se dévoile de bas en haut, puis la ligne en couleur le rejoint.
      // Seuls des styles sont animés : React garde la main sur le texte (changement de langue).
      find(`${inner} h2`).forEach((heading) => {
        const reveal = gsap.timeline({ scrollTrigger: { trigger: heading, start: 'top 88%', once: true } })
        reveal.fromTo(heading,
          { yPercent: 30, autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)' },
          { yPercent: 0, autoAlpha: 1, clipPath: 'inset(0% 0% -20% 0%)', duration: 1.05, ease: 'power4.out', clearProps: 'clipPath,transform' })
        const accent = heading.querySelector(':scope > span')
        if (accent) reveal.from(accent, { yPercent: 70, autoAlpha: 0, duration: 0.9, ease: 'power4.out', clearProps: 'transform' }, 0.2)
      })

      find('.accent-rule').forEach((rule) => {
        gsap.from(rule, {
          scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'power3.inOut', delay: 0.25,
          scrollTrigger: { trigger: rule, start: 'top 92%', once: true },
        })
      })

      // Le bandeau s'ouvre sur toute la largeur et son liseré se trace pendant le défilement.
      find('.expertise-highlight').forEach((band) => {
        gsap.fromTo(band, { clipPath: 'inset(0% 7% 0% 7%)', '--line': 0 }, {
          clipPath: 'inset(0% 0% 0% 0%)', '--line': 1, ease: 'none',
          scrollTrigger: { trigger: band, start: 'top 98%', end: 'top 55%', scrub: 0.6 },
        })
      })

      find('.visual-card, .about-work-visual > div').forEach((card) => {
        gsap.fromTo(card, { yPercent: 8, rotate: 2 }, {
          yPercent: -8, rotate: -2, ease: 'none',
          scrollTrigger: { trigger: card.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
        })
      })
    })

    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    return () => media.revert()
  }, { scope })
}

// Étape mise en avant selon la progression du défilement dans la section.
export function useScrollStep(sectionRef, count) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!sectionRef.current) return undefined
    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top 45%',
      end: 'bottom 75%',
      onUpdate: (self) => setStep(Math.min(count - 1, Math.floor(self.progress * count))),
    })
    return () => trigger.kill()
  }, [sectionRef, count])
  return step
}

export function Counter({ value }) {
  const ref = useRef(null)
  const [display, setDisplay] = useState(value)

  useGSAP(() => {
    const match = value.match(/^(\d+)(%?)$/)
    if (!match || reducedMotion()) return
    const [, digits, suffix] = match
    const width = digits.startsWith('0') ? digits.length : 1
    const state = { n: 0 }
    const render = () => setDisplay(String(Math.round(state.n)).padStart(width, '0') + suffix)
    render()
    gsap.to(state, {
      n: Number(digits), duration: 1.6, ease: 'power2.out', onUpdate: render,
      scrollTrigger: { trigger: ref.current, start: 'top 92%', once: true },
    })
  }, { dependencies: [value] })

  return <strong ref={ref}>{display}</strong>
}
