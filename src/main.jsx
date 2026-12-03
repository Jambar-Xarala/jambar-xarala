import { Fragment, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ArrowUpRight, BrainCircuit, Check, CheckCircle2, ChevronDown, Cloud, Code2, Globe2, Landmark, Menu, Network, PanelsTopLeft, Users, X } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import TeamPage, { PasswordRecoveryHandler, TeamAccessLink } from './TeamPage.jsx'
import { configured, request } from './supabase.js'
import { phoneHref, useSiteSettings } from './siteSettings.js'
import { Counter, SceneBoundary, sceneAllowed, useScrollStep, useSiteMotion } from './motion.jsx'
import './styles.css'

const languageKey = 'jambar-language'

const solutionStyles = [
  { number: '01', icon: Code2, accent: 'green' },
  { number: '02', icon: BrainCircuit, accent: 'yellow' },
  { number: '03', icon: Cloud, accent: 'red' },
]
const sectorIcons = [Landmark, Users, PanelsTopLeft, Network]
const metricValues = ['01', '04', '∞']

const BrandScene = lazy(() => import('./BrandScene.jsx'))
const MethodScene = lazy(() => import('./MethodScene.jsx'))
const AdminScene = lazy(() => import('./AdminScene.jsx'))

const translations = {
  fr: {
    office: 'Bureau d’innovation numérique',
    country: 'Sénégal',
    homeLabel: 'J@mbAR_Xarala, accueil',
    mainNav: 'Navigation principale',
    navExpertise: 'Nos expertises',
    navSolutions: 'Solutions',
    navProjects: 'Réalisations',
    navApproach: 'Notre approche',
    navAgency: 'L’agence',
    navAbout: 'À propos',
    contact: 'Contact',
    start: 'Démarrer un projet',
    openMenu: 'Ouvrir le menu',
    closeMenu: 'Fermer le menu',
    team: 'L’équipe',

    heroTitle: 'Le digital qui',
    heroAccent: 'fait avancer.',
    heroCopy: 'Nous accompagnons les organisations africaines dans leur transformation avec des solutions numériques utiles, ambitieuses et conçues au Sénégal.',
    discuss: 'Parler de votre projet',
    discover: 'Découvrir J@mbAR_Xarala',
    trust: 'Ils nous font confiance pour',
    impactIdeas: 'transformer leurs idées en impact',
    heroImageAlt: 'Identité visuelle de J@mbAR_Xarala',
    slogan: 'NOUS CODONS LE FUTUR DE DEMAIN.',

    strategic: 'vision stratégique|et exécution',
    expertise: 'expertises réunies|en une équipe',
    commitment: 'engagement pour|votre transformation',
    knowUs: 'Nous connaître',

    whoLabel: '01 / Qui sommes-nous',
    technology: 'La technologie',
    real: 'au service du réel.',
    intro: 'J@mbAR_Xarala est un bureau de solutions et d’innovation informatique basé à Dakar. Nous réunissons conseil, design et ingénierie pour créer des expériences digitales qui répondent à de vrais enjeux.',
    vision: 'Découvrir notre vision',
    understand: 'Comprendre',
    before: 'avant de construire.',
    highlight: 'Nous commençons par vos objectifs, vos équipes et vos utilisateurs. La bonne solution n’est pas la plus complexe : c’est celle qui produit des résultats.',

    expertiseLabel: '02 / Nos expertises',
    skills: 'Des compétences',
    difference: 'qui font la différence.',
    expertiseCopy: 'De la stratégie au déploiement, nous construisons avec vous les fondations d’une croissance numérique durable.',
    learnMore: 'En savoir plus :',
    solutions: [
      { title: 'Produits digitaux', text: 'Des applications et plateformes pensées pour accélérer votre activité, de la première idée au produit qui compte.', tags: ['Web apps', 'Mobile', 'E-commerce'] },
      { title: 'Intelligence augmentée', text: 'Nous transformons la donnée en décisions claires grâce à l’IA, l’automatisation et des usages qui restent humains.', tags: ['Data', 'IA générative', 'Automatisation'] },
      { title: 'Cloud & cybersécurité', text: 'Une infrastructure solide, souple et protégée pour faire grandir vos ambitions sans ralentir votre quotidien.', tags: ['Cloud', 'DevOps', 'Audit sécurité'] },
    ],

    methodLabel: '03 / Notre méthode',
    clear: 'Un cadre clair.',
    results: 'Des résultats concrets.',
    methodCopy: 'Une transformation réussie avance par étapes. Nous faisons équipe avec vos collaborateurs à chaque moment important.',
    steps: [
      ['Écouter', 'Vos enjeux, vos utilisateurs, votre terrain.'],
      ['Concevoir', 'Une expérience simple, désirable et viable.'],
      ['Développer', 'Avec une technologie fiable et évolutive.'],
      ['Transmettre', 'Pour que vos équipes restent autonomes.'],
    ],

    projectsLabel: '04 / Nos réalisations',
    projectsTitle: 'Des projets qui',
    projectsAccent: 'prennent vie.',
    projectsCopy: 'Chaque réalisation est une rencontre entre une ambition, un usage et une technologie bien choisie. Voici les projets que nous sommes fiers d’avoir fait avancer.',
    previewTitle: 'La confiance|en mouvement.',
    previewCopy: 'Une expérience digitale pensée pour connecter les bonnes personnes aux bonnes opportunités.',
    previewCountry: 'SÉNÉGAL',
    projectKind: 'Projet client · 01',
    projectType: 'Plateforme digitale',
    projectTitle: 'Tendo, une plateforme',
    projectAccent: 'qui rapproche.',
    projectCopy: 'Nous avons accompagné la conception d’une expérience digitale claire, rassurante et accessible. Tendo traduit une ambition simple : rendre les échanges plus fluides et la confiance plus visible, dans une interface pensée pour les usages d’aujourd’hui.',
    projectTags: ['UX / UI', 'Produit web', 'Développement'],
    viewProject: 'Voir le projet',
    comingSoon: 'Prochainement',
    comingCopy: 'D’autres projets réalisés par le bureau seront présentés ici.',

    whereLabel: '05 / Là où nous intervenons',
    solutionsFor: 'Des solutions pour',
    builders: 'ceux qui construisent.',
    sectorsCopy: 'Nous travaillons avec des entreprises, institutions et entrepreneurs qui veulent transformer leur façon de créer de la valeur.',
    sectors: ['Institutions|& territoires', 'Entreprises|en croissance', 'Startups|et projets innovants', 'Écosystèmes|africains'],

    engagementLabel: '06 / Notre engagement',
    future: 'Le futur africain',
    built: 'se construit ici.',
    futureCopy: 'La technologie n’est pas une destination. C’est un levier pour rendre les organisations plus fortes, plus agiles et plus proches de leurs communautés.',
    metrics: ['ancrage local|et regard global', 'métiers au service|d’une même vision', 'possibilités|à inventer'],

    talkLabel: '07 / Parlons-nous',
    project: 'Un projet qui',
    deserve: 'mérite d’avancer ?',
    contactCopy: 'Présentez-nous votre idée. Nous vous répondrons avec une première piste de réflexion sous 48 heures.',
    commercial: 'Numéro commercial',
    yourName: 'Votre nom',
    yourEmail: 'Votre adresse email',
    yourNeed: 'Votre besoin',
    namePlaceholder: 'Awa Diop',
    emailPlaceholder: 'awa@entreprise.com',
    needPlaceholder: 'Parlez-nous de votre projet...',
    send: 'Envoyer ma demande',
    sending: 'Envoi en cours…',
    thanks: 'Merci pour votre message.',
    reply: 'Notre équipe revient vers vous très vite.',
    sendError: 'L’envoi a échoué. Réessayez dans un instant ou écrivez-nous à {email}.',

    rights: '© {year} J@mbAR_Xarala · {city}, Sénégal',
    footerTagline: 'Nous codons aujourd’hui|le futur de demain.',
    exploreTitle: 'Explorer',
    contactTitle: 'Nous joindre',
    scanTitle: 'Sur mobile',
    scan: 'Scanner pour|découvrir JX',
    home: 'Accueil',
    back: 'Retour en haut ↑',

    aboutLabel: 'J@mbAR_Xarala / À propos',
    aboutTitle: 'Construire une',
    aboutAccent: 'Afrique numérique.',
    aboutCopy: 'Nous sommes un bureau sénégalais de solutions et d’innovation informatique. Une équipe qui transforme les idées en outils utiles, durables et accessibles.',
    aboutCta: 'Parler avec notre équipe',
    purposeLabel: 'Notre raison d’être',
    purposeTitle: 'La technologie n’est pas une fin.',
    purposeAccent: 'C’est un levier d’émancipation.',
    purposeCopy: [
      'J@mbAR_Xarala est né d’une conviction : le Sénégal possède les talents, les idées et l’énergie pour concevoir ses propres réponses numériques.',
      'Notre rôle est de rapprocher les ambitions des organisations et la puissance de la technologie, avec une exigence de qualité, de clarté et d’impact.',
    ],
    objectivesLabel: 'Nos objectifs',
    objectives: [
      ['Accélérer les organisations', 'Rendre les entreprises et institutions plus agiles grâce à des outils numériques adaptés à leurs réalités.'],
      ['Créer depuis le Sénégal', 'Faire émerger des produits, des savoir-faire et des emplois capables de rayonner au-delà de nos frontières.'],
      ['Rendre le digital utile', 'Concevoir des expériences simples, inclusives et orientées vers des résultats mesurables.'],
    ],
    workLabel: 'Notre travail',
    workTitle: 'De la vision',
    workAccent: 'à l’impact.',
    workCopy: 'Nous intervenons au croisement de la stratégie, du design et de l’ingénierie. Chaque mission est pensée comme une collaboration : comprendre, prioriser, construire, mesurer.',
    workItems: ['Stratégie et transformation digitale', 'Produits web, mobiles et plateformes', 'Data, intelligence artificielle et automatisation', 'Cloud, sécurité et accompagnement des équipes'],
    ambitionLabel: 'Notre ambition pour le Sénégal',
    ambitionTitle: 'Faire du numérique',
    ambitionAccent: 'un projet collectif.',
    ambitionCopy: 'Nous voulons contribuer à un écosystème où les solutions locales répondent aux besoins locaux, où les compétences circulent et où chaque organisation peut prendre part à la prochaine économie.',
    values: ['Innover avec|responsabilité', 'Partager les|compétences', 'Ouvrir les|opportunités'],
    partnersLabel: 'Partenariats & investissements',
    partnersTitle: 'Les grandes transformations',
    partnersAccent: 'se construisent à plusieurs.',
    partnersCopy: 'Nous sommes ouverts aux collaborations avec les entreprises, institutions, incubateurs, fonds d’investissement et partenaires techniques qui souhaitent soutenir des solutions numériques à fort potentiel au Sénégal et en Afrique.',
    partnersCta: 'Devenir partenaire',
  },
  en: {
    office: 'Digital innovation office',
    country: 'Senegal',
    homeLabel: 'J@mbAR_Xarala, home',
    mainNav: 'Main navigation',
    navExpertise: 'Expertise',
    navSolutions: 'Solutions',
    navProjects: 'Projects',
    navApproach: 'Our approach',
    navAgency: 'The agency',
    navAbout: 'About',
    contact: 'Contact',
    start: 'Start a project',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    team: 'The team',

    heroTitle: 'Digital that',
    heroAccent: 'moves forward.',
    heroCopy: 'We help African organizations transform with useful, ambitious digital solutions designed in Senegal.',
    discuss: 'Discuss your project',
    discover: 'Discover J@mbAR_Xarala',
    trust: 'They trust us to',
    impactIdeas: 'turn ideas into impact',
    heroImageAlt: 'J@mbAR_Xarala visual identity',
    slogan: 'WE CODE THE FUTURE OF TOMORROW.',

    strategic: 'strategic vision|and execution',
    expertise: 'areas of expertise|in one team',
    commitment: 'commitment|to your transformation',
    knowUs: 'Get to know us',

    whoLabel: '01 / Who we are',
    technology: 'Technology',
    real: 'serving real needs.',
    intro: 'J@mbAR_Xarala is a digital solutions and IT innovation office based in Dakar. We bring together consulting, design and engineering to create digital experiences that solve real challenges.',
    vision: 'Discover our vision',
    understand: 'Understand',
    before: 'before building.',
    highlight: 'We start with your goals, your teams and your users. The right solution is not the most complex one: it is the one that delivers results.',

    expertiseLabel: '02 / Our expertise',
    skills: 'Skills that',
    difference: 'make a difference.',
    expertiseCopy: 'From strategy to deployment, we build with you the foundations of sustainable digital growth.',
    learnMore: 'Learn more:',
    solutions: [
      { title: 'Digital products', text: 'Applications and platforms designed to accelerate your business, from the first idea to the product that matters.', tags: ['Web apps', 'Mobile', 'E-commerce'] },
      { title: 'Augmented intelligence', text: 'We turn data into clear decisions through AI, automation and human-centered uses.', tags: ['Data', 'Generative AI', 'Automation'] },
      { title: 'Cloud & cybersecurity', text: 'A secure, flexible infrastructure to grow your ambitions without slowing down your daily operations.', tags: ['Cloud', 'DevOps', 'Security audit'] },
    ],

    methodLabel: '03 / Our method',
    clear: 'A clear framework.',
    results: 'Concrete results.',
    methodCopy: 'Successful transformation moves in stages. We work with your teams at every important moment.',
    steps: [
      ['Listen', 'Your challenges, users and context.'],
      ['Design', 'A simple, desirable and viable experience.'],
      ['Build', 'With reliable and scalable technology.'],
      ['Enable', 'So your teams stay independent.'],
    ],

    projectsLabel: '04 / Our work',
    projectsTitle: 'Projects that',
    projectsAccent: 'come to life.',
    projectsCopy: 'Each project brings together an ambition, a real use and well-chosen technology. Here are the projects we are proud to have moved forward.',
    previewTitle: 'Trust|in motion.',
    previewCopy: 'A digital experience designed to connect the right people with the right opportunities.',
    previewCountry: 'SENEGAL',
    projectKind: 'Client project · 01',
    projectType: 'Digital platform',
    projectTitle: 'Tendo, a platform',
    projectAccent: 'that brings people together.',
    projectCopy: 'We supported the design of a clear, reassuring and accessible digital experience. Tendo reflects a simple ambition: make exchanges smoother and trust more visible, in an interface built for today’s uses.',
    projectTags: ['UX / UI', 'Web product', 'Development'],
    viewProject: 'View project',
    comingSoon: 'Coming soon',
    comingCopy: 'More projects delivered by the office will be showcased here.',

    whereLabel: '05 / Where we work',
    solutionsFor: 'Solutions for',
    builders: 'those who build.',
    sectorsCopy: 'We work with companies, institutions and entrepreneurs who want to transform how they create value.',
    sectors: ['Institutions|& territories', 'Growing|companies', 'Startups|and innovative projects', 'African|ecosystems'],

    engagementLabel: '06 / Our commitment',
    future: 'Africa’s future',
    built: 'is built here.',
    futureCopy: 'Technology is not a destination. It is a lever to make organizations stronger, more agile and closer to their communities.',
    metrics: ['local roots|global perspective', 'disciplines serving|one vision', 'possibilities|to invent'],

    talkLabel: '07 / Let’s talk',
    project: 'A project that',
    deserve: 'deserves to move forward?',
    contactCopy: 'Tell us about your idea. We will reply with an initial point of view within 48 hours.',
    commercial: 'Commercial line',
    yourName: 'Your name',
    yourEmail: 'Your email address',
    yourNeed: 'Your needs',
    namePlaceholder: 'Awa Diop',
    emailPlaceholder: 'awa@company.com',
    needPlaceholder: 'Tell us about your project...',
    send: 'Send my request',
    sending: 'Sending…',
    thanks: 'Thank you for your message.',
    reply: 'Our team will get back to you shortly.',
    sendError: 'Sending failed. Please try again in a moment or email us at {email}.',

    rights: '© {year} J@mbAR_Xarala · {city}, Senegal',
    footerTagline: 'Coding today|the future of tomorrow.',
    exploreTitle: 'Explore',
    contactTitle: 'Get in touch',
    scanTitle: 'On mobile',
    scan: 'Scan to|learn about JX',
    home: 'Home',
    back: 'Back to top ↑',

    aboutLabel: 'J@mbAR_Xarala / About',
    aboutTitle: 'Building a',
    aboutAccent: 'digital Africa.',
    aboutCopy: 'We are a Senegalese digital solutions and IT innovation office. A team turning ideas into useful, sustainable and accessible tools.',
    aboutCta: 'Talk to our team',
    purposeLabel: 'Our purpose',
    purposeTitle: 'Technology is not the end goal.',
    purposeAccent: 'It is a lever for empowerment.',
    purposeCopy: [
      'J@mbAR_Xarala was born from a conviction: Senegal has the talent, ideas and energy to design its own digital answers.',
      'Our role is to connect organizational ambitions with the power of technology, with a focus on quality, clarity and impact.',
    ],
    objectivesLabel: 'Our objectives',
    objectives: [
      ['Accelerate organizations', 'Make companies and institutions more agile with digital tools adapted to their realities.'],
      ['Create from Senegal', 'Bring forward products, expertise and jobs that can reach beyond our borders.'],
      ['Make digital useful', 'Design simple, inclusive experiences focused on measurable results.'],
    ],
    workLabel: 'Our work',
    workTitle: 'From vision',
    workAccent: 'to impact.',
    workCopy: 'We work at the intersection of strategy, design and engineering. Every mission is a collaboration: understand, prioritize, build, measure.',
    workItems: ['Digital strategy and transformation', 'Web, mobile and platform products', 'Data, artificial intelligence and automation', 'Cloud, security and team enablement'],
    ambitionLabel: 'Our ambition for Senegal',
    ambitionTitle: 'Make digital',
    ambitionAccent: 'a collective project.',
    ambitionCopy: 'We want to contribute to an ecosystem where local solutions meet local needs, skills circulate and every organization can take part in the next economy.',
    values: ['Innovate with|responsibility', 'Share|skills', 'Open|opportunities'],
    partnersLabel: 'Partnerships & investments',
    partnersTitle: 'Major transformations',
    partnersAccent: 'are built together.',
    partnersCopy: 'We welcome collaborations with companies, institutions, incubators, investment funds and technical partners who want to support high-potential digital solutions in Senegal and Africa.',
    partnersCta: 'Become a partner',
  },
}

const pad = (value) => String(value).padStart(2, '0')
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match)
const lines = (value) => value.split('|').map((line, index) => <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>)

const qrTarget = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ? 'http://192.168.1.8:5175/a-propos'
  : `${window.location.origin}/a-propos`

function readLanguage() {
  try {
    return localStorage.getItem(languageKey) === 'en' ? 'en' : 'fr'
  } catch {
    return 'fr'
  }
}

function useLanguage() {
  const [language, setLanguage] = useState(readLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem(languageKey, language)
    } catch {
      // stockage indisponible (navigation privée) : la langue reste celle de la page
    }
  }, [language])
  return [language, setLanguage]
}

function Logo({ compact = false, label }) {
  return <a className={`brand ${compact ? 'brand-compact' : ''}`} href="#top" aria-label={label}><span className="brand-mark"><span>J</span><b>×</b></span><span className="brand-name">J@mbAR<span>_Xarala</span></span></a>
}

function UtilityBar({ t, language, setLanguage }) {
  return <div className="utility-bar">
    <span>J@mbAR_Xarala · {t.office}</span>
    <span>
      <Globe2 size={13} /> Dakar · {t.country}{' '}
      {['fr', 'en'].map((code) => <button key={code} type="button" className={language === code ? 'language-button active' : 'language-button'} aria-pressed={language === code} onClick={() => setLanguage(code)}>{code.toUpperCase()}</button>)}
    </span>
  </div>
}

function SiteFooter({ t, links, settings }) {
  const [taglineStart, taglineEnd] = t.footerTagline.split('|')
  return <footer className="site-footer">
    <div className="footer-top">
      <div className="footer-brand">
        <Logo label={t.homeLabel} />
        <p className="footer-tagline">{taglineStart}<br /><em>{taglineEnd}</em></p>
        <a className="footer-cta" href="/#contact">{t.start} <ArrowUpRight size={16} /></a>
      </div>
      <nav className="footer-col" aria-label={t.exploreTitle}>
        <p className="footer-heading">{t.exploreTitle}</p>
        {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
      </nav>
      <div className="footer-col">
        <p className="footer-heading">{t.contactTitle}</p>
        <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>
        <a href={phoneHref(settings.phone)}>{settings.phone}</a>
        <span>{settings.address}<br />{settings.city}</span>
      </div>
      <div className="footer-col footer-qr">
        <p className="footer-heading">{t.scanTitle}</p>
        <QRCodeCanvas value={qrTarget} size={92} bgColor="#f6f7f2" fgColor="#17201e" level="H" />
        <span>{lines(t.scan)}</span>
      </div>
    </div>
    <div className="footer-bottom">
      <span>{fill(t.rights, { year: new Date().getFullYear(), city: settings.city })}</span>
      <span>NINEA {settings.ninea} · RCCM {settings.rccm}</span>
      <a href="#top">{t.back}</a>
    </div>
  </footer>
}

// Halo qui suit le pointeur dans les bandeaux sombres.
function spotlight(event) {
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`)
}

function ContactForm({ t, language, email }) {
  const [fields, setFields] = useState({ name: '', email: '', message: '' })
  const [status, setStatus] = useState('idle')

  const update = (field) => (event) => setFields((current) => ({ ...current, [field]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setStatus('sending')
    try {
      if (!configured) throw new Error('VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY manquant')
      await request('/rest/v1/contact_requests', {
        method: 'POST',
        body: { name: fields.name.trim(), email: fields.email.trim(), message: fields.message.trim(), language },
        headers: { Prefer: 'return=minimal' },
      })
      setStatus('sent')
    } catch (error) {
      console.error('Envoi du formulaire de contact impossible :', error)
      setStatus('error')
    }
  }

  return <form className="contact-form" onSubmit={submit}>
    {status === 'sent'
      ? <div className="success-state" role="status"><div><Check size={24} /></div><h3>{t.thanks}</h3><p>{t.reply}</p></div>
      : <>
        <label>{t.yourName} <input required type="text" name="name" autoComplete="name" maxLength={120} placeholder={t.namePlaceholder} value={fields.name} onChange={update('name')} /></label>
        <label>{t.yourEmail} <input required type="email" name="email" autoComplete="email" maxLength={254} placeholder={t.emailPlaceholder} value={fields.email} onChange={update('email')} /></label>
        <label>{t.yourNeed} <textarea required name="message" rows="3" maxLength={4000} placeholder={t.needPlaceholder} value={fields.message} onChange={update('message')} /></label>
        {status === 'error' && <p className="contact-error" role="alert">{fill(t.sendError, { email })}</p>}
        <button className="button button-primary" type="submit" disabled={status === 'sending'}>{status === 'sending' ? t.sending : t.send} <ArrowUpRight size={18} /></button>
      </>}
  </form>
}

function App() {
  const [language, setLanguage] = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)
  const shell = useRef(null)
  const frame = useRef(null)
  const [has3d, setHas3d] = useState(false)
  const settings = useSiteSettings()
  const handleReady = useCallback(() => setHas3d(true), [])
  const approach = useRef(null)
  const activeStep = useScrollStep(approach, 4)
  const [methodReady, setMethodReady] = useState(false)
  const handleMethodReady = useCallback(() => setMethodReady(true), [])
  const t = translations[language]
  useSiteMotion(shell)
  const closeMenu = () => setMenuOpen(false)
  const navLinks = [['#expertise', t.navExpertise], ['#solutions', t.navSolutions], ['#projets', t.navProjects], ['#approche', t.navApproach], ['#agence', t.navAgency], ['#contact', t.contact]]

  return <>
    <div className="site-shell professional-site" id="top" ref={shell}>
      <UtilityBar t={t} language={language} setLanguage={setLanguage} />
      <header className="site-header">
        <Logo compact label={t.homeLabel} />
        <nav className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label={t.mainNav}>
          {navLinks.map(([href, label]) => <a key={href} href={href} onClick={closeMenu}>{label}</a>)}
        </nav>
        <a className="header-cta" href="#contact">{t.start} <ArrowUpRight size={16} /></a>
        <button className="menu-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? t.closeMenu : t.openMenu} aria-expanded={menuOpen}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </header>

      <main>
        <section className="hero-section pro-hero">
          <div className="hero-content">
            <h1>{t.heroTitle}<br /><em>{t.heroAccent}</em></h1>
            <p className="hero-copy">{t.heroCopy}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#contact">{t.discuss} <ArrowRight size={18} /></a>
              <a className="text-link" href="#expertise">{t.discover} <ChevronDown size={16} /></a>
            </div>
            <div className="hero-trust"><span>{t.trust}</span><b>{t.impactIdeas}</b></div>
          </div>
          <div className={has3d ? "hero-media is-3d" : "hero-media"}>
            <div className="media-frame" ref={frame}><img src="/jambar-logo.jpeg" alt={t.heroImageAlt} /><div className="media-slogan">{t.slogan}</div></div>
            <div className="media-caption"><span className="flag-stripe" /><span>J@mbAR_Xarala / Dakar</span></div>
            {sceneAllowed && <SceneBoundary><Suspense fallback={null}><BrandScene frameRef={frame} onReady={handleReady} /></Suspense></SceneBoundary>}
          </div>
        </section>

        <section className="proof-strip">
          <div><Counter value="01" /><span>{lines(t.strategic)}</span></div>
          <div><Counter value="04" /><span>{lines(t.expertise)}</span></div>
          <div><Counter value="100%" /><span>{lines(t.commitment)}</span></div>
          <a href="#contact">{t.knowUs} <ArrowUpRight size={17} /></a>
        </section>

        <section className="intro-section pro-intro" id="expertise">
          <div className="section-label">{t.whoLabel}</div>
          <div className="intro-layout">
            <div><h2>{t.technology}<br /><span>{t.real}</span></h2><div className="accent-rule" /></div>
            <div className="intro-body"><p className="lead">{t.intro}</p><a className="arrow-link" href="#agence">{t.vision} <span><ArrowUpRight size={16} /></span></a></div>
          </div>
          <div className="expertise-highlight" onPointerMove={spotlight}>
            <span className="highlight-index" aria-hidden="true">01</span>
            <h3>{t.understand}<br /><em>{t.before}</em></h3>
            <p>{t.highlight}</p>
            <a className="highlight-cta" href="#contact">{t.discuss} <span><ArrowUpRight size={18} /></span></a>
          </div>
        </section>

        <section className="solutions-section" id="solutions">
          <div className="section-heading">
            <div><div className="section-label">{t.expertiseLabel}</div><h2>{t.skills}<br /><span>{t.difference}</span></h2></div>
            <p>{t.expertiseCopy}</p>
          </div>
          <div className="solution-grid">
            {t.solutions.map(({ title, text, tags }, index) => {
              const { number, icon: Icon, accent } = solutionStyles[index]
              return <article className="solution-card" key={number}>
                <div className={`solution-top ${accent}`}><span>{number}</span><Icon size={25} strokeWidth={1.5} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
                <div className="tag-list">{tags.map((tag, index) => <span key={index}>{tag}</span>)}</div>
                <a href="#contact" className="card-link" aria-label={`${t.learnMore} ${title}`}><ArrowUpRight size={20} /></a>
              </article>
            })}
          </div>
        </section>

        <section className="approach-section pro-approach" id="approche" ref={approach}>
          <div className="approach-copy">
            <div className="section-label">{t.methodLabel}</div>
            <h2>{t.clear}<br /><span>{t.results}</span></h2>
            <p>{t.methodCopy}</p>
            <div className="method-list">
              {t.steps.map(([title, text], index) => <div key={index} className={index === activeStep ? 'is-active' : undefined}><b>{pad(index + 1)}</b><span><strong>{title}</strong><small>{text}</small></span><CheckCircle2 size={19} /></div>)}
            </div>
          </div>
          <div className={methodReady ? 'approach-visual pro-visual is-3d' : 'approach-visual pro-visual'}>
            <div className="visual-card"><span>JX</span><small>DESIGNING<br />AFRICAN<br />POSSIBILITIES</small><div className="visual-lines" /></div>
            <div className="visual-corner">Dakar<br />14°43′N</div>
            {sceneAllowed && <SceneBoundary><Suspense fallback={null}><MethodScene active={activeStep} labels={t.steps.map(([title]) => title)} onReady={handleMethodReady} /></Suspense></SceneBoundary>}
          </div>
        </section>

        <section className="projects-section" id="projets">
          <div className="section-label">{t.projectsLabel}</div>
          <div className="projects-heading">
            <div><h2>{t.projectsTitle}<br /><span>{t.projectsAccent}</span></h2></div>
            <p>{t.projectsCopy}</p>
          </div>
          <article className="featured-project">
            <div className="project-preview">
              <div className="preview-top"><span className="preview-dot red" /><span className="preview-dot yellow" /><span className="preview-dot green" /><small>tendo.sn</small></div>
              <div className="preview-body"><span className="preview-kicker">TENDO</span><strong>{lines(t.previewTitle)}</strong><span className="preview-line" /><small>{t.previewCopy}</small></div>
              <div className="preview-footer"><span>{t.previewCountry}</span><span>2026 / JX</span></div>
            </div>
            <div className="featured-project-copy">
              <div className="project-meta"><span>{t.projectKind}</span><span>{t.projectType}</span></div>
              <h3>{t.projectTitle}<br /><em>{t.projectAccent}</em></h3>
              <p>{t.projectCopy}</p>
              <div className="project-tags">{t.projectTags.map((tag, index) => <span key={index}>{tag}</span>)}</div>
              <a className="project-link" href="https://tendo.sn/" target="_blank" rel="noreferrer">{t.viewProject} <ArrowUpRight size={17} /></a>
            </div>
          </article>
          <div className="projects-coming"><span>{t.comingSoon}</span><p>{t.comingCopy}</p><a href="#contact">{t.discuss} <ArrowUpRight size={16} /></a></div>
        </section>

        <section className="sectors-section" id="agence">
          <div className="section-label">{t.whereLabel}</div>
          <div className="sectors-heading"><h2>{t.solutionsFor}<br /><span>{t.builders}</span></h2><p>{t.sectorsCopy}</p></div>
          <div className="sector-grid">
            {t.sectors.map((label, index) => {
              const Icon = sectorIcons[index]
              const [first, second] = label.split('|')
              return <div key={index}><Icon size={22} /><span>{first}<br /><b>{second}</b></span></div>
            })}
          </div>
        </section>

        <section className="impact-section pro-impact" id="impact">
          <div className="section-label">{t.engagementLabel}</div>
          <div className="impact-heading"><h2>{t.future}<br /><span>{t.built}</span></h2><p>{t.futureCopy}</p></div>
          <div className="metrics">{t.metrics.map((label, index) => <div key={index}><Counter value={metricValues[index]} /><span>{lines(label)}</span></div>)}</div>
        </section>

        <section className="contact-section pro-contact" id="contact">
          <div className="contact-intro">
            <div className="section-label">{t.talkLabel}</div>
            <h2>{t.project}<br /><span>{t.deserve}</span></h2>
            <p>{t.contactCopy}</p>
            <div className="contact-detail"><a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a><a href={phoneHref(settings.phone)}>{settings.phone} · {t.commercial}</a><span>{settings.address} · {settings.city}</span></div>
          </div>
          <ContactForm t={t} language={language} email={settings.contact_email} />
        </section>
      </main>

      <SiteFooter t={t} links={[['#expertise', t.navExpertise], ['#solutions', t.navSolutions], ['#projets', t.navProjects], ['#approche', t.navApproach], ['/a-propos', t.navAbout], ['/equipe', t.team]]} settings={settings} />
    </div>
    <TeamAccessLink label={t.team} />
  </>
}

function AboutPage() {
  const [language, setLanguage] = useLanguage()
  const settings = useSiteSettings()
  const [monogramReady, setMonogramReady] = useState(false)
  const handleMonogramReady = useCallback(() => setMonogramReady(true), [])
  const [menuOpen, setMenuOpen] = useState(false)
  const shell = useRef(null)
  const t = translations[language]
  useSiteMotion(shell)
  const navLinks = [['/#expertise', t.navExpertise], ['/#solutions', t.navSolutions], ['/#approche', t.navApproach], ['/a-propos', t.navAbout], ['/#contact', t.contact]]

  return <>
    <div className="about-page professional-site" id="top" ref={shell}>
      <UtilityBar t={t} language={language} setLanguage={setLanguage} />
      <header className="site-header">
        <Logo compact label={t.homeLabel} />
        <nav className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label={t.mainNav}>{navLinks.map(([href, label]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>
        <a className="header-cta" href="/#contact">{t.start} <ArrowUpRight size={16} /></a>
        <button className="menu-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? t.closeMenu : t.openMenu} aria-expanded={menuOpen}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </header>

      <main>
        <section className="about-hero">
          <div className="section-label">{t.aboutLabel}</div>
          <h1>{t.aboutTitle}<br /><span>{t.aboutAccent}</span></h1>
          <p>{t.aboutCopy}</p>
          <a className="button button-primary" href="/#contact">{t.aboutCta} <ArrowRight size={18} /></a>
        </section>

        <section className="about-statement">
          <div className="section-label">{t.purposeLabel}</div>
          <div className="about-two-columns">
            <h2>{t.purposeTitle}<br /><span>{t.purposeAccent}</span></h2>
            <div>{t.purposeCopy.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
          </div>
        </section>

        <section className="about-objectives">
          <div className="section-label">{t.objectivesLabel}</div>
          <div className="objective-grid">
            {t.objectives.map(([title, text], index) => <article key={index}><span>{pad(index + 1)}</span><h3>{title}</h3><p>{text}</p></article>)}
          </div>
        </section>

        <section className="about-work">
          <div className={monogramReady ? 'about-work-visual is-3d' : 'about-work-visual'}><div><span>JX</span><small>LOCAL ROOTS<br />GLOBAL REACH</small>{sceneAllowed && <SceneBoundary><Suspense fallback={null}><AdminScene distance={11.5} compactDistance={12} lift={0.2} onReady={handleMonogramReady} /></Suspense></SceneBoundary>}</div></div>
          <div className="about-work-copy">
            <div className="section-label">{t.workLabel}</div>
            <h2>{t.workTitle}<br /><span>{t.workAccent}</span></h2>
            <p>{t.workCopy}</p>
            <ul>{t.workItems.map((item, index) => <li key={index}><CheckCircle2 size={18} /> {item}</li>)}</ul>
          </div>
        </section>

        <section className="about-senegal">
          <div className="section-label">{t.ambitionLabel}</div>
          <h2>{t.ambitionTitle}<br /><span>{t.ambitionAccent}</span></h2>
          <p>{t.ambitionCopy}</p>
          <div className="about-values">{t.values.map((value, index) => <div key={index}><strong>{pad(index + 1)}</strong><span>{lines(value)}</span></div>)}</div>
        </section>

        <section className="about-partners">
          <div className="section-label">{t.partnersLabel}</div>
          <h2>{t.partnersTitle}<br /><span>{t.partnersAccent}</span></h2>
          <p>{t.partnersCopy}</p>
          <a className="button button-primary" href="/#contact">{t.partnersCta} <ArrowRight size={18} /></a>
        </section>
      </main>

      <SiteFooter t={t} links={[['/', t.home], ['/#solutions', t.navSolutions], ['/#projets', t.navProjects], ['/a-propos', t.navAbout], ['/equipe', t.team]]} settings={settings} />
    </div>
    <TeamAccessLink label={t.team} />
  </>
}

const AdminPage = () => <TeamPage mode="admin" />
const pages = { '/equipe': TeamPage, '/jx-admin': AdminPage, '/a-propos': AboutPage }
const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'
const Page = pages[currentPath] || App

createRoot(document.getElementById('root')).render(<><Page /><PasswordRecoveryHandler /></>)
