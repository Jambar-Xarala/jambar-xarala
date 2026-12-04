import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Camera, Globe2, KeyRound, Link2, LogOut, Pencil, Plus, Trash2, Upload, UserPen, UserPlus, Users } from 'lucide-react'
import { configured, request, supabaseUrl } from './supabase.js'
import AdminLogin from './AdminLogin.jsx'
import SiteSettingsEditor from './SiteSettingsEditor.jsx'
import TeamCarousel from './TeamCarousel.jsx'
import Drawer, { FormError } from './Drawer.jsx'
import { PasswordChangeDrawer } from './PasswordDrawers.jsx'

const mediaBucket = 'team-media'
const sessionStorageKey = 'jambar-team-session'
const bioMaxLength = 1500

const emptyProfile = () => ({
  first_name: '',
  last_name: '',
  position: '',
  bio: '',
  linkedin_url: '',
  portfolio_url: '',
  avatar_path: '',
  sort_order: 0,
})

function publicImage(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const encodedPath = path.split('/').map(encodeURIComponent).join('/')
  return `${supabaseUrl}/storage/v1/object/public/${mediaBucket}/${encodedPath}`
}

// Garde dans l'onglet la session renvoyée par Supabase (connexion, rafraîchissement, nouveau mot de passe).
function storeSession(result) {
  const next = {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + result.expires_in,
    user: result.user,
  }
  sessionStorage.setItem(sessionStorageKey, JSON.stringify(next))
  return next
}

async function refreshSession(session) {
  if (!configured || !session?.refresh_token) return null
  const refreshed = await request('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: session.refresh_token },
  })
  return storeSession(refreshed)
}

function safeUrl(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

// Un lien collé sans protocole (« www.linkedin.com/in/nom ») est complété en https://.
function completeUrl(value) {
  const link = (value || '').trim()
  if (!link || /^[a-z][a-z\d+.-]*:/i.test(link)) return link
  return `https://${link.replace(/^\/+/, '')}`
}

const initials = (profile) => `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase()

// Ajout et modification d'un membre, dans le même panneau latéral que le mot de passe.
function ProfileEditor({ profile, onSave, onDelete, onClose, busy, error }) {
  const formId = useId()
  const [draft, setDraft] = useState(profile)
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(profile.avatar_path ? publicImage(profile.avatar_path) : '')
  const [validationError, setValidationError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deleteButtonRef = useRef(null)
  const keepButtonRef = useRef(null)
  const askedDelete = useRef(false)
  const isNew = !profile.id
  const fullName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim()

  useEffect(() => {
    if (!photo) return undefined
    const objectUrl = URL.createObjectURL(photo)
    setPhotoPreview(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [photo])

  // Au clavier, le focus suit la confirmation de suppression puis revient sur « Supprimer ».
  useEffect(() => {
    if (confirmDelete) keepButtonRef.current?.focus()
    else if (askedDelete.current) deleteButtonRef.current?.focus()
    askedDelete.current = confirmDelete
  }, [confirmDelete])

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  async function submit(event, close) {
    event.preventDefault()
    if (!draft.first_name.trim() || !draft.last_name.trim() || !draft.position.trim()) {
      setValidationError('Renseignez le prénom, le nom et le poste.')
      return
    }
    const ready = { ...draft, linkedin_url: completeUrl(draft.linkedin_url), portfolio_url: completeUrl(draft.portfolio_url) }
    setDraft(ready)
    if (!safeUrl(ready.linkedin_url) || !safeUrl(ready.portfolio_url)) {
      setValidationError('Un des liens n’est pas valide. Exemple : www.linkedin.com/in/votre-nom')
      return
    }
    if (photo && (!photo.type.startsWith('image/') || photo.size > 5 * 1024 * 1024)) {
      setValidationError('Choisissez une image de 5 Mo maximum.')
      return
    }
    setValidationError('')
    if (await onSave(ready, photo)) close(true)
  }

  async function remove(close) {
    if (await onDelete(profile)) close(true)
  }

  return <Drawer
    wide
    icon={isNew ? UserPlus : UserPen}
    eyebrow="Gestion de l’équipe"
    title={isNew ? 'Ajouter un membre' : 'Modifier le profil'}
    lead={isNew ? 'Sa fiche apparaîtra sur la page Équipe dès l’enregistrement.' : fullName}
    busy={busy}
    onClose={onClose}
    footer={(close) => confirmDelete
      ? <>
        <p className="member-delete-question">Supprimer définitivement le profil de {fullName} ?</p>
        <button ref={keepButtonRef} className="admin-link account-drawer-cancel" type="button" onClick={() => setConfirmDelete(false)} disabled={busy}>Non, garder</button>
        <button className="admin-submit account-drawer-submit is-danger" type="button" onClick={() => remove(close)} disabled={busy}>{busy ? 'Suppression…' : 'Oui, supprimer'} <Trash2 size={16} /></button>
      </>
      : <>
        {!isNew && <button ref={deleteButtonRef} className="member-delete" type="button" onClick={() => setConfirmDelete(true)} disabled={busy}><Trash2 size={15} />Supprimer</button>}
        <button className="admin-link account-drawer-cancel" type="button" onClick={close} disabled={busy}>Annuler</button>
        <button className="admin-submit account-drawer-submit" type="submit" form={formId} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'} <ArrowRight size={17} /></button>
      </>}
  >
    {(close) => <form id={formId} className="admin-form account-drawer-form member-form" onSubmit={(event) => submit(event, close)}>
      <label className="member-photo">
        <span className="member-photo-preview">{photoPreview ? <img src={photoPreview} alt="" /> : initials(draft) || <Camera size={24} />}</span>
        <span className="member-photo-text"><strong>Photo de profil</strong><small>JPG, PNG ou WebP · 5 Mo maximum</small></span>
        <span className="member-photo-button"><Upload size={15} />{photoPreview ? 'Changer' : 'Choisir'}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => setPhoto(event.target.files?.[0] || null)} />
      </label>

      <p className="member-section">Identité</p>
      <div className="team-field-grid">
        <label>Prénom<input required maxLength={80} autoComplete="off" value={draft.first_name} onChange={(event) => update('first_name', event.target.value)} /></label>
        <label>Nom<input required maxLength={80} autoComplete="off" value={draft.last_name} onChange={(event) => update('last_name', event.target.value)} /></label>
      </div>
      <label>Poste au sein de l’entreprise<input required maxLength={140} placeholder="Ex. Directrice artistique" value={draft.position} onChange={(event) => update('position', event.target.value)} /></label>

      <p className="member-section">Présentation</p>
      <label>À propos<textarea rows="7" maxLength={bioMaxLength} placeholder="Quelques mots sur son parcours et son expertise…" value={draft.bio || ''} onChange={(event) => update('bio', event.target.value)} /><small className="team-field-count">{(draft.bio || '').length} / {bioMaxLength} caractères</small></label>

      <p className="member-section">Liens</p>
      <label>LinkedIn<input type="text" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="www.linkedin.com/in/…" value={draft.linkedin_url || ''} onChange={(event) => update('linkedin_url', event.target.value)} onBlur={(event) => update('linkedin_url', completeUrl(event.target.value))} /></label>
      <label>Portfolio ou site<input type="text" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="www.exemple.com" value={draft.portfolio_url || ''} onChange={(event) => update('portfolio_url', event.target.value)} onBlur={(event) => update('portfolio_url', completeUrl(event.target.value))} /></label>

      <FormError message={validationError || error} />
    </form>}
  </Drawer>
}

// La fiche s'incline vers le pointeur ; au doigt, c'est l'oscillation CSS qui montre le relief.
function ProfileCard({ profile, index, isAdmin, onEdit, onMove, canMoveUp, canMoveDown }) {
  const [open, setOpen] = useState(false)
  const [clamped, setClamped] = useState(false)
  const [visible, setVisible] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const bio = useRef(null)
  const card = useRef(null)
  const fullName = `${profile.first_name} ${profile.last_name}`.trim()

  // « Lire la suite » seulement si la bio dépasse vraiment les 3 lignes à la largeur affichée.
  useEffect(() => {
    const el = bio.current
    if (!el) return undefined
    const check = () => { if (!el.classList.contains('is-open')) setClamped(el.scrollHeight > el.clientHeight + 1) }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [profile.bio])

  // La fiche apparaît quand elle entre à l'écran (au défilement de la page ou du carrousel).
  useEffect(() => {
    const el = card.current
    if (!el || visible) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
      observer.disconnect()
    }, { threshold: 0.3 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  const number = String(index + 1).padStart(2, '0')

  // Bio dépliée : un fondu en bas signale la suite, il disparaît une fois en bas du texte.
  function markBioEnd(event) {
    const el = event.currentTarget
    el.classList.toggle('is-end', el.scrollTop + el.clientHeight >= el.scrollHeight - 4)
  }

  // La carte arrive de dos (logo J@mbAR_Xarala) et fait un tour pour montrer le membre.
  return <article ref={card} className={visible ? 'team-card is-visible' : 'team-card'} style={{ '--card-delay': `${(index % 4) * 120}ms` }}>
    <div className="team-card-inner">
      <div className="team-card-front">
        <div className="team-card-photo">
          <div className="team-card-avatar">
            <div className="team-card-avatar-clip">
              {profile.avatar_path
                ? <img src={publicImage(profile.avatar_path)} alt={`Portrait de ${fullName}`} loading="lazy" />
                : <span className="team-card-initials" aria-hidden="true">{initials(profile)}</span>}
            </div>
          </div>
          <span className="team-card-index" aria-hidden="true">JX / {number}</span>
          <span className="team-card-stripe" aria-hidden="true" />
          {isAdmin && <div className="team-card-admin">
            <button className="team-icon-button" type="button" onClick={() => onMove(profile, -1)} disabled={!canMoveUp} aria-label={`Monter ${fullName}`}><ArrowUp size={16} /></button>
            <button className="team-icon-button" type="button" onClick={() => onMove(profile, 1)} disabled={!canMoveDown} aria-label={`Descendre ${fullName}`}><ArrowDown size={16} /></button>
            <button className="team-icon-button" type="button" onClick={() => onEdit(profile)} aria-label={`Modifier ${fullName}`}><Pencil size={15} /></button>
          </div>}
        </div>
        <div className="team-card-copy">
          <div className="team-card-text">
            <h2>{fullName}</h2>
            <p className="team-card-position">{profile.position}</p>
            {profile.bio && <p ref={bio} className={open ? 'team-card-bio is-open' : 'team-card-bio'} onScroll={markBioEnd}>{profile.bio}</p>}
            {(clamped || open) && <button className="team-card-more" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? 'Réduire' : 'Lire la suite'}</button>}
          </div>
          {(profile.linkedin_url || profile.portfolio_url) && <div className="team-profile-links">
            {profile.linkedin_url && <a href={profile.linkedin_url} target="_blank" rel="noreferrer" aria-label={`LinkedIn de ${fullName}`}><Link2 size={14} /> LinkedIn</a>}
            {profile.portfolio_url && <a href={profile.portfolio_url} target="_blank" rel="noreferrer" aria-label={`Portfolio de ${fullName}`}><Globe2 size={14} /> Portfolio</a>}
          </div>}
        </div>
      </div>
      <div className="team-card-back" aria-hidden="true">
        <span className="team-card-back-mark">J@mbAR<em>_Xarala</em></span>
        <span className="team-card-back-index">JX / {number}</span>
      </div>
    </div>
  </article>
}

// Raccourci flottant vers l'équipe : il s'efface sur le pied de page, qui contient déjà le lien.
export function TeamAccessLink({ label = 'L’équipe' }) {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const footer = document.querySelector('.site-footer')
    if (!footer) return undefined
    const observer = new IntersectionObserver(([entry]) => setHidden(entry.isIntersecting))
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  return <a className={hidden ? 'team-access-link is-hidden' : 'team-access-link'} href="/equipe" tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined}>
    <Users size={15} /> {label} <ArrowUpRight size={13} />
  </a>
}

export default function TeamPage({ mode = 'public' }) {
  const adminMode = mode === 'admin'
  const [profiles, setProfiles] = useState([])
  const [coverPath, setCoverPath] = useState('')
  const [session, setSession] = useState(null)
  const [checkingSession, setCheckingSession] = useState(adminMode)
  const [editorProfile, setEditorProfile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pageError, setPageError] = useState('')
  const [loginError, setLoginError] = useState('')
  const [editorError, setEditorError] = useState('')
  const [uploadingCover, setUploadingCover] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)

  const isAdmin = Boolean(session?.access_token)
  const coverImage = useMemo(() => publicImage(coverPath), [coverPath])

  useEffect(() => {
    if (adminMode) {
      document.title = 'Administration | J@mbAR_Xarala'
      const robots = document.createElement('meta')
      robots.name = 'robots'
      robots.content = 'noindex, nofollow'
      document.head.appendChild(robots)
      return () => robots.remove()
    }
    document.title = 'Notre équipe | J@mbAR_Xarala'
    const description = document.querySelector('meta[name="description"]')
    if (description) description.content = 'Découvrez les talents qui font vivre J@mbAR_Xarala, bureau d’innovation numérique basé à Dakar.'
    return undefined
  }, [adminMode])

  const loadContent = useCallback(async () => {
    if (!configured) {
      setPageError('La connexion Supabase n’est pas encore configurée. Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY pour publier et gérer les profils.')
      return
    }
    setPageError('')
    try {
      const [rows, settings] = await Promise.all([
        request('/rest/v1/team_profiles?select=*&order=sort_order.asc,created_at.asc'),
        request('/rest/v1/team_settings?select=cover_path&id=eq.1'),
      ])
      setProfiles(rows || [])
      setCoverPath(settings?.[0]?.cover_path || '')
    } catch (error) {
      setPageError(`Impossible de charger l’équipe : ${error.message}`)
    }
  }, [])

  useEffect(() => {
    loadContent()
    if (!adminMode || !configured) {
      setCheckingSession(false)
      return undefined
    }
    let cancelled = false
    async function restoreSession() {
      let stored
      try {
        stored = JSON.parse(sessionStorage.getItem(sessionStorageKey) || 'null')
      } catch {
        sessionStorage.removeItem(sessionStorageKey)
        return
      }
      if (!stored?.access_token) return
      try {
        const current = stored.expires_at && stored.expires_at > Math.floor(Date.now() / 1000) + 60
          ? stored
          : await refreshSession(stored)
        if (!current) throw new Error('session expirée')
        const admins = await request(`/rest/v1/team_admins?select=user_id&user_id=eq.${encodeURIComponent(current.user?.id || '')}`, { token: current.access_token })
        if (!admins?.length) throw new Error('compte non autorisé')
        if (!cancelled) setSession(current)
      } catch {
        sessionStorage.removeItem(sessionStorageKey)
        if (!cancelled) setLoginError('Votre session a expiré. Reconnectez-vous.')
      }
    }
    restoreSession().finally(() => { if (!cancelled) setCheckingSession(false) })
    return () => { cancelled = true }
  }, [adminMode, loadContent])

  async function ensureSession() {
    if (session?.expires_at && session.expires_at > Math.floor(Date.now() / 1000) + 60) return session
    const refreshed = await refreshSession(session)
    if (!refreshed) throw new Error('Votre session a expiré. Reconnectez-vous pour continuer.')
    setSession(refreshed)
    return refreshed
  }

  async function login(email, password) {
    setBusy(true)
    setLoginError('')
    try {
      const result = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })
      const admins = await request(`/rest/v1/team_admins?select=user_id&user_id=eq.${encodeURIComponent(result.user.id)}`, { token: result.access_token })
      if (!admins?.length) {
        await request('/auth/v1/logout', { token: result.access_token, method: 'POST' }).catch(() => {})
        throw new Error('not-admin')
      }
      setSession(storeSession(result))
    } catch (error) {
      console.error('Connexion admin refusée :', error)
      const refused = error.message === 'not-admin' || /invalid login credentials|email not confirmed/i.test(error.message)
      // Message identique que le compte n’existe pas ou ne soit pas admin : on ne donne aucun indice.
      setLoginError(refused ? 'Email ou mot de passe incorrect.' : 'Connexion impossible pour le moment. Réessayez dans un instant.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    const current = session
    sessionStorage.removeItem(sessionStorageKey)
    setSession(null)
    if (current?.access_token && configured) {
      try {
        await request('/auth/v1/logout', { token: current.access_token, method: 'POST' })
      } catch (error) {
        setPageError(`La session locale a été fermée, mais la déconnexion Supabase a échoué : ${error.message}`)
      }
    }
  }

  async function uploadImage(file, folder) {
    if (!file || !file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      throw new Error('Choisissez une image valide de 5 Mo maximum.')
    }
    const current = await ensureSession()
    const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `${folder}/${crypto.randomUUID()}.${extension}`
    await request(`/storage/v1/object/${mediaBucket}/${path.split('/').map(encodeURIComponent).join('/')}`, {
      token: current.access_token,
      method: 'POST',
      body: file,
      headers: { 'x-upsert': 'false' },
    })
    return path
  }

  async function saveProfile(draft, photo) {
    setBusy(true)
    setEditorError('')
    try {
      const current = await ensureSession()
      const avatarPath = photo ? await uploadImage(photo, 'profiles') : draft.avatar_path
      const payload = {
        first_name: draft.first_name.trim(),
        last_name: draft.last_name.trim(),
        position: draft.position.trim(),
        bio: (draft.bio || '').trim(),
        linkedin_url: draft.linkedin_url?.trim() || null,
        portfolio_url: draft.portfolio_url?.trim() || null,
        avatar_path: avatarPath || null,
        sort_order: draft.sort_order,
        updated_at: new Date().toISOString(),
      }
      const query = draft.id ? `?id=eq.${encodeURIComponent(draft.id)}` : ''
      await request(`/rest/v1/team_profiles${query}`, {
        token: current.access_token,
        method: draft.id ? 'PATCH' : 'POST',
        body: payload,
        headers: { Prefer: 'return=representation' },
      })
      await loadContent()
      return true
    } catch (error) {
      setEditorError(`Enregistrement impossible : ${error.message}`)
      return false
    } finally {
      setBusy(false)
    }
  }

  // La confirmation est demandée dans le panneau, avant cet appel.
  async function deleteProfile(profile) {
    setBusy(true)
    setEditorError('')
    try {
      const current = await ensureSession()
      await request(`/rest/v1/team_profiles?id=eq.${encodeURIComponent(profile.id)}`, {
        token: current.access_token,
        method: 'DELETE',
      })
      await loadContent()
      return true
    } catch (error) {
      setEditorError(`Suppression impossible : ${error.message}`)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function moveProfile(profile, direction) {
    const index = profiles.findIndex((item) => item.id === profile.id)
    const target = profiles[index + direction]
    if (!target) return
    setBusy(true)
    try {
      const current = await ensureSession()
      await Promise.all([
        request(`/rest/v1/team_profiles?id=eq.${encodeURIComponent(profile.id)}`, {
          token: current.access_token,
          method: 'PATCH',
          body: { sort_order: target.sort_order, updated_at: new Date().toISOString() },
        }),
        request(`/rest/v1/team_profiles?id=eq.${encodeURIComponent(target.id)}`, {
          token: current.access_token,
          method: 'PATCH',
          body: { sort_order: profile.sort_order, updated_at: new Date().toISOString() },
        }),
      ])
      await loadContent()
    } catch (error) {
      setPageError(`Impossible de réorganiser les profils : ${error.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function saveCover(file) {
    if (!file) return
    setUploadingCover(true)
    setPageError('')
    try {
      const current = await ensureSession()
      const path = await uploadImage(file, 'covers')
      await request('/rest/v1/team_settings?id=eq.1', {
        token: current.access_token,
        method: 'PATCH',
        body: { cover_path: path, updated_at: new Date().toISOString() },
      })
      setCoverPath(path)
    } catch (error) {
      setPageError(`Impossible d’enregistrer la photo de couverture : ${error.message}`)
    } finally {
      setUploadingCover(false)
    }
  }

  if (adminMode && !isAdmin) {
    if (checkingSession) return <main className="admin-login admin-checking" aria-busy="true" />
    return <AdminLogin onLogin={login} busy={busy} error={loginError} />
  }

  return <main className="team-page professional-site">
    <div className="team-topline"><a href="/" className="team-back-link"><ArrowLeft size={15} /> Retour au site</a><a href="/" className="team-wordmark">J@mbAR<span>_Xarala</span></a><div className="team-account">
      {isAdmin
        ? <><span className="team-admin-badge">Mode édition</span><button className="team-account-button" type="button" onClick={() => setPasswordOpen(true)} aria-label="Changer le mot de passe" title="Changer le mot de passe"><KeyRound size={15} /> Mot de passe</button><button className="team-account-button" type="button" onClick={logout} title="Déconnexion"><LogOut size={15} /> Déconnexion</button></>
        : null}
    </div></div>

    <section className="team-hero">
      {coverImage && <img className="team-cover-image" src={coverImage} alt="Photo de couverture de l’équipe Jambar-Xarala" />}
      <div className="team-hero-shade" />
      <div className="team-hero-content">
        <p className="team-eyebrow">Notre équipe · Dakar, Sénégal</p>
        <h1>Les talents<br />derrière <em>l’impact.</em></h1>
        <p className="team-hero-copy">Des esprits curieux, des expertises complémentaires et une conviction partagée : le numérique peut faire avancer les idées qui comptent.</p>
        <div className="team-hero-meta"><span>J@mbAR_Xarala</span><span>{String(profiles.length).padStart(2, '0')} membres</span></div>
      </div>
      {isAdmin && <label className="team-cover-control">
        <Camera size={16} />{uploadingCover ? 'Mise à jour…' : coverImage ? 'Changer la couverture' : 'Ajouter une photo d’équipe'}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploadingCover} onChange={(event) => { saveCover(event.target.files?.[0]); event.target.value = '' }} />
      </label>}
      {!coverImage && <div className="team-cover-hint">Une équipe. Une vision. Des possibilités sans limite.</div>}
    </section>

    <section className="team-roster" aria-labelledby="team-heading">
      <div className="team-roster-heading">
        <div><p className="team-eyebrow">Les visages de JX / {String(profiles.length).padStart(2, '0')}</p><h2 id="team-heading">Une équipe,<br /><em>une même ambition.</em></h2></div>
        <div className="team-roster-aside"><p>Conseil, design et ingénierie réunis autour de projets qui ont du sens. Découvrez les personnes qui font vivre J@mbAR_Xarala.</p>
          {isAdmin && <button className="team-button team-button-dark" type="button" onClick={() => { setEditorError(''); setEditorProfile({ ...emptyProfile(), sort_order: profiles.length }) }}><Plus size={17} />Ajouter un membre</button>}
        </div>
      </div>
      {pageError && <div className="team-status-error" role="alert"><span>{pageError}</span><button type="button" onClick={loadContent}>Réessayer</button></div>}
      {!pageError && profiles.length === 0 && <div className="team-empty-state">
        <span><Users size={25} /></span><h3>L’équipe se présente bientôt.</h3>
        <p>Les profils seront publiés ici. Revenez découvrir les personnes qui imaginent et construisent les solutions de J@mbAR_Xarala.</p>
        {isAdmin && <button className="team-button team-button-dark" type="button" onClick={() => { setEditorError(''); setEditorProfile({ ...emptyProfile(), sort_order: 0 }) }}><Plus size={17} />Ajouter le premier profil</button>}
      </div>}
      {profiles.length > 0 && !isAdmin && <TeamCarousel label="Membres de l’équipe">
        {profiles.map((profile, index) => <ProfileCard key={profile.id} profile={profile} index={index} />)}
      </TeamCarousel>}
      {profiles.length > 0 && isAdmin && <div className="team-grid">
        {profiles.map((profile, index) => <ProfileCard
          key={profile.id}
          profile={profile}
          index={index}
          isAdmin={isAdmin}
          onEdit={(item) => { setEditorError(''); setEditorProfile(item) }}
          onMove={moveProfile}
          canMoveUp={!busy && index > 0}
          canMoveDown={!busy && index < profiles.length - 1}
        />)}
      </div>}
    </section>

    {isAdmin && <SiteSettingsEditor getSession={ensureSession} />}

    <footer className="team-footer"><a href="/" className="team-wordmark">J@mbAR<span>_Xarala</span></a><p>Le numérique qui fait avancer.</p><a href="/#contact">Parlons de vos projets <ArrowUpRight size={15} /></a></footer>

    {editorProfile && <ProfileEditor profile={editorProfile} onSave={saveProfile} onDelete={deleteProfile} onClose={() => setEditorProfile(null)} busy={busy} error={editorError} />}
    {passwordOpen && isAdmin && <PasswordChangeDrawer email={session.user?.email || ''} onChanged={(result) => setSession(storeSession(result))} onClose={() => setPasswordOpen(false)} />}
  </main>
}
