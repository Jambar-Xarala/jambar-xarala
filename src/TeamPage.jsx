import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, Camera, Globe2, KeyRound, Link2, LogOut, Pencil, Plus, Save, Trash2, Upload, Users, X } from 'lucide-react'
import { configured, request, supabaseUrl } from './supabase.js'
import AdminLogin from './AdminLogin.jsx'
import SiteSettingsEditor from './SiteSettingsEditor.jsx'
import TeamCarousel from './TeamCarousel.jsx'

const mediaBucket = 'team-media'
const sessionStorageKey = 'jambar-team-session'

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

async function refreshSession(session) {
  if (!configured || !session?.refresh_token) return null
  const refreshed = await request('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: session.refresh_token },
  })
  const next = {
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + refreshed.expires_in,
    user: refreshed.user,
  }
  sessionStorage.setItem(sessionStorageKey, JSON.stringify(next))
  return next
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

function ProfileEditor({ profile, onSave, onDelete, onClose, busy, error }) {
  const [draft, setDraft] = useState(profile)
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(profile.avatar_path ? publicImage(profile.avatar_path) : '')
  const [validationError, setValidationError] = useState('')
  const isNew = !profile.id

  useEffect(() => {
    if (!photo) return undefined
    const objectUrl = URL.createObjectURL(photo)
    setPhotoPreview(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [photo])

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    const links = [draft.linkedin_url, draft.portfolio_url]
    if (links.some((link) => !safeUrl(link))) {
      setValidationError('Chaque lien doit commencer par https:// ou http://.')
      return
    }
    if (photo && (!photo.type.startsWith('image/') || photo.size > 5 * 1024 * 1024)) {
      setValidationError('Choisissez une image de 5 Mo maximum.')
      return
    }
    setValidationError('')
    await onSave(draft, photo)
  }

  return <div className="team-dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="team-dialog team-editor" role="dialog" aria-modal="true" aria-labelledby="team-editor-title">
      <header className="team-editor-header">
        <div><p className="team-eyebrow">GESTION DE L’ÉQUIPE</p><h2 id="team-editor-title">{isNew ? 'Ajouter un membre' : 'Modifier le profil'}</h2></div>
        <button className="team-icon-button" type="button" onClick={onClose} aria-label="Fermer"><X size={20} /></button>
      </header>
      <form className="team-form" onSubmit={submit}>
        <label className="team-photo-picker">
          <span className="team-photo-preview">{photoPreview ? <img src={photoPreview} alt="" /> : <Camera size={24} />}</span>
          <span><strong>Photo de profil</strong><small>JPG, PNG ou WebP · 5 Mo maximum</small></span>
          <span className="team-upload-label"><Upload size={15} />Choisir</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => setPhoto(event.target.files?.[0] || null)} />
        </label>
        <div className="team-field-grid">
          <label>Prénom<input required maxLength={80} value={draft.first_name} onChange={(event) => update('first_name', event.target.value)} /></label>
          <label>Nom<input required maxLength={80} value={draft.last_name} onChange={(event) => update('last_name', event.target.value)} /></label>
        </div>
        <label>Poste au sein de l’entreprise<input required maxLength={140} placeholder="Ex. Directrice artistique" value={draft.position} onChange={(event) => update('position', event.target.value)} /></label>
        <label>À propos<textarea rows="3" maxLength={600} placeholder="Quelques mots sur son parcours et son expertise…" value={draft.bio || ''} onChange={(event) => update('bio', event.target.value)} /></label>
        <div className="team-field-grid">
          <label>LinkedIn<input type="url" inputMode="url" placeholder="https://linkedin.com/in/…" value={draft.linkedin_url || ''} onChange={(event) => update('linkedin_url', event.target.value)} /></label>
          <label>Portfolio ou site<input type="url" inputMode="url" placeholder="https://" value={draft.portfolio_url || ''} onChange={(event) => update('portfolio_url', event.target.value)} /></label>
        </div>
        {(validationError || error) && <p className="team-form-error" role="alert">{validationError || error}</p>}
        <footer className="team-editor-actions">
          {!isNew && <button className="team-button team-button-danger" type="button" disabled={busy} onClick={() => onDelete(profile)}><Trash2 size={16} />Supprimer</button>}
          <button className="team-button team-button-quiet" type="button" onClick={onClose}>Annuler</button>
          <button className="team-button team-button-dark" type="submit" disabled={busy}><Save size={16} />{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </footer>
      </form>
    </section>
  </div>
}

const initials = (profile) => `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase()

// La fiche s'incline vers le pointeur ; au doigt, c'est l'oscillation CSS qui montre le relief.
function tiltCard(event) {
  if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const el = event.currentTarget
  const box = el.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width
  const y = (event.clientY - box.top) / box.height
  el.style.setProperty('--ry', `${(x - 0.5) * 18}deg`)
  el.style.setProperty('--rx', `${(0.5 - y) * 14}deg`)
  el.style.setProperty('--gx', `${x * 100}%`)
  el.style.setProperty('--gy', `${y * 100}%`)
}

function resetTilt(event) {
  event.currentTarget.style.setProperty('--rx', '0deg')
  event.currentTarget.style.setProperty('--ry', '0deg')
}

function ProfileCard({ profile, index, isAdmin, onEdit, onMove, canMoveUp, canMoveDown }) {
  const [open, setOpen] = useState(false)
  const [clamped, setClamped] = useState(false)
  const bio = useRef(null)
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

  return <article className="team-card" style={{ '--card-delay': `${Math.min(index, 8) * 70}ms`, '--sway-delay': `${index * -2.3}s` }}>
    <div className="team-card-photo" onPointerMove={tiltCard} onPointerLeave={resetTilt}>
      <div className="team-card-stage">
        <div className="team-card-sway">
          <div className="team-card-face">
            {profile.avatar_path
              ? <img src={publicImage(profile.avatar_path)} alt={`Portrait de ${fullName}`} loading="lazy" />
              : <div className="team-avatar-placeholder" />}
          </div>
          {profile.avatar_path
            ? <span className="team-card-frame" aria-hidden="true" />
            : <div className="team-avatar-depth" aria-hidden="true">
              <span className="team-avatar-ring" />
              <i /><i /><i /><i /><i />
              <span className="team-avatar-initials">{initials(profile)}</span>
            </div>}
          <span className="team-card-glare" aria-hidden="true" />
          <span className="team-card-stripe" aria-hidden="true" />
        </div>
      </div>
      {isAdmin && <div className="team-card-admin">
        <button className="team-icon-button" type="button" onClick={() => onMove(profile, -1)} disabled={!canMoveUp} aria-label={`Monter ${fullName}`}><ArrowUp size={16} /></button>
        <button className="team-icon-button" type="button" onClick={() => onMove(profile, 1)} disabled={!canMoveDown} aria-label={`Descendre ${fullName}`}><ArrowDown size={16} /></button>
        <button className="team-icon-button" type="button" onClick={() => onEdit(profile)} aria-label={`Modifier ${fullName}`}><Pencil size={15} /></button>
      </div>}
    </div>
    <div className="team-card-copy">
      <div className="team-card-index">JX / {String(index + 1).padStart(2, '0')}</div>
      <h2>{fullName}</h2>
      <p className="team-card-position">{profile.position}</p>
      {profile.bio && <p ref={bio} className={open ? 'team-card-bio is-open' : 'team-card-bio'}>{profile.bio}</p>}
      {(clamped || open) && <button className="team-card-more" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? 'Réduire' : 'Lire la suite'}</button>}
      {(profile.linkedin_url || profile.portfolio_url) && <div className="team-profile-links">
        {profile.linkedin_url && <a href={profile.linkedin_url} target="_blank" rel="noreferrer"><Link2 size={15} /> LinkedIn <ArrowUpRight size={13} /></a>}
        {profile.portfolio_url && <a href={profile.portfolio_url} target="_blank" rel="noreferrer"><Globe2 size={15} /> Portfolio <ArrowUpRight size={13} /></a>}
      </div>}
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

export function PasswordRecoveryHandler() {
  const [recovery, setRecovery] = useState(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [complete, setComplete] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    const type = params.get('type')
    const accessToken = params.get('access_token')
    const authError = params.get('error_description') || params.get('error')
    if (type !== 'recovery' && !authError) return

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    setRecovery({
      accessToken: type === 'recovery' ? accessToken : null,
      error: authError || '',
    })
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!recovery?.accessToken) {
      setError('Le lien de récupération est invalide ou a expiré. Demandez un nouveau lien.')
      return
    }
    if (password.length < 8) {
      setError('Choisissez un mot de passe de 8 caractères minimum.')
      return
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setBusy(true)
    try {
      await request('/auth/v1/user', {
        token: recovery.accessToken,
        method: 'PUT',
        body: { password },
      })
      setComplete(true)
      setPassword('')
      setConfirmPassword('')
    } catch (requestError) {
      setError(`Modification impossible : ${requestError.message}`)
    } finally {
      setBusy(false)
    }
  }

  if (!recovery) return null

  return <div className="team-dialog-backdrop">
    <section className="team-dialog team-login" role="dialog" aria-modal="true" aria-labelledby="team-recovery-title">
      <span className="team-dialog-icon"><KeyRound size={23} /></span>
      <p className="team-eyebrow">SÉCURITÉ DU COMPTE</p>
      <h2 id="team-recovery-title">Nouveau mot de passe</h2>
      {complete
        ? <>
          <p className="team-dialog-copy">Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter à l’espace équipe.</p>
          <a className="team-button team-button-dark" href="/jx-admin">Aller à la connexion</a>
        </>
        : recovery.error
          ? <>
            <p className="team-form-error" role="alert">{recovery.error}</p>
            <p className="team-dialog-copy">Le lien ne permet pas de modifier le mot de passe. Demandez un nouveau lien de récupération.</p>
            <a className="team-button team-button-dark" href="/jx-admin">Retour à la connexion</a>
          </>
          : <form className="team-form" onSubmit={submit}>
            <p className="team-dialog-copy">Choisissez un nouveau mot de passe pour votre compte administrateur.</p>
            <label>Nouveau mot de passe<input autoComplete="new-password" type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <label>Confirmer le mot de passe<input autoComplete="new-password" type="password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
            {error && <p className="team-form-error" role="alert">{error}</p>}
            <button className="team-button team-button-dark" type="submit" disabled={busy}><KeyRound size={17} />{busy ? 'Modification…' : 'Enregistrer le nouveau mot de passe'}</button>
          </form>}
    </section>
  </div>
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
      const next = {
        access_token: result.access_token,
        refresh_token: result.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + result.expires_in,
        user: result.user,
      }
      sessionStorage.setItem(sessionStorageKey, JSON.stringify(next))
      setSession(next)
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
      setEditorProfile(null)
      await loadContent()
    } catch (error) {
      setEditorError(`Enregistrement impossible : ${error.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function deleteProfile(profile) {
    if (!window.confirm(`Supprimer le profil de ${profile.first_name} ${profile.last_name} ?`)) return
    setBusy(true)
    setEditorError('')
    try {
      const current = await ensureSession()
      await request(`/rest/v1/team_profiles?id=eq.${encodeURIComponent(profile.id)}`, {
        token: current.access_token,
        method: 'DELETE',
      })
      setEditorProfile(null)
      await loadContent()
    } catch (error) {
      setEditorError(`Suppression impossible : ${error.message}`)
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
        ? <><span className="team-admin-badge">Mode édition</span><button className="team-account-button" type="button" onClick={logout}><LogOut size={15} /> Déconnexion</button></>
        : <a className="team-account-button" href="/#contact">Nous contacter <ArrowUpRight size={14} /></a>}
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
  </main>
}
