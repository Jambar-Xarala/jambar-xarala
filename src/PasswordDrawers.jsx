import { useEffect, useId, useState } from 'react'
import { ArrowRight, Check, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import Drawer, { FormError } from './Drawer.jsx'
import { request } from './supabase.js'

const MIN_LENGTH = 8
const strengthLabels = ['Trop court', 'Faible', 'Correct', 'Solide', 'Excellent']

function passwordStrength(value) {
  if (value.length < MIN_LENGTH) return 0
  let score = 1
  if (value.length >= 12) score += 1
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1
  return score
}

function PasswordInput({ visible, onToggle, ...props }) {
  return <span className="admin-password">
    <input type={visible ? 'text' : 'password'} required {...props} />
    {onToggle && <button type="button" onClick={onToggle} aria-label={visible ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
  </span>
}

// Nouveau mot de passe + confirmation, avec la robustesse et les règles qui se cochent à la saisie.
function NewPasswordFields({ password, confirm, onPassword, onConfirm, currentPassword }) {
  const [visible, setVisible] = useState(false)
  const score = passwordStrength(password)
  const rules = [
    [password.length >= MIN_LENGTH, `${MIN_LENGTH} caractères minimum`],
    [password.length > 0 && password === confirm, 'Les deux saisies correspondent'],
  ]
  if (currentPassword !== undefined) rules.push([password.length > 0 && password !== currentPassword, 'Différent du mot de passe actuel'])

  return <>
    <label>Nouveau mot de passe
      <PasswordInput autoComplete="new-password" minLength={MIN_LENGTH} value={password} onChange={(event) => onPassword(event.target.value)} visible={visible} onToggle={() => setVisible((value) => !value)} />
    </label>
    <div className="password-meter" data-score={password ? score : undefined}>
      <span className="password-meter-bars" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="password-meter-label">{password ? strengthLabels[score] : 'Robustesse'}</span>
    </div>
    <label>Confirmer le nouveau mot de passe
      <PasswordInput autoComplete="new-password" minLength={MIN_LENGTH} value={confirm} onChange={(event) => onConfirm(event.target.value)} visible={visible} />
    </label>
    <ul className="password-rules">
      {rules.map(([ok, label]) => <li key={label} className={ok ? 'is-ok' : undefined}>{ok ? <Check size={14} /> : <span className="password-rule-dot" />}{label}</li>)}
    </ul>
  </>
}

function checkNewPassword(password, confirm, currentPassword) {
  if (password.length < MIN_LENGTH) return `Choisissez un nouveau mot de passe de ${MIN_LENGTH} caractères minimum.`
  if (password !== confirm) return 'Les deux nouveaux mots de passe ne correspondent pas.'
  if (currentPassword !== undefined && password === currentPassword) return 'Le nouveau mot de passe doit être différent de l’actuel.'
  return ''
}

function Success({ title, children }) {
  return <div className="account-drawer-success" role="status">
    <span className="account-drawer-success-icon"><Check size={30} /></span>
    <h3>{title}</h3>
    <p>{children}</p>
  </div>
}

// Textes du panneau selon le lien reçu par email.
const linkCopy = {
  recovery: {
    eyebrow: 'Sécurité du compte',
    title: 'Nouveau mot de passe',
    lead: 'Choisissez le nouveau mot de passe de votre compte administrateur.',
    doneTitle: 'Mot de passe enregistré',
    doneText: 'Par sécurité, toutes les sessions ouvertes sur ce compte ont été fermées. Connectez-vous avec votre nouveau mot de passe.',
  },
  invite: {
    eyebrow: 'Activation du compte',
    title: 'Bienvenue',
    lead: 'Vous avez été invité à gérer le site J@mbAR_Xarala. Choisissez le mot de passe de votre compte.',
    doneTitle: 'Compte activé',
    doneText: 'Votre mot de passe est enregistré. Connectez-vous pour accéder à l’espace d’administration.',
  },
}

// Liens envoyés par Supabase (« Mot de passe oublié » et invitation d'un administrateur) : ils
// ramènent sur le site avec #access_token=...&type=recovery|invite, sur n'importe quelle page.
export function PasswordRecoveryHandler() {
  const formId = useId()
  const [recovery, setRecovery] = useState(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [complete, setComplete] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    const type = params.get('type')
    const accessToken = params.get('access_token')
    const authError = params.get('error_code') === 'otp_expired'
      ? 'Ce lien a expiré ou a déjà été utilisé.'
      : params.get('error_description') || params.get('error')
    const kind = type === 'invite' ? 'invite' : 'recovery'
    if (type !== 'recovery' && type !== 'invite' && !authError) return

    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    setRecovery({
      kind,
      accessToken: type === 'recovery' || type === 'invite' ? accessToken : null,
      error: authError || '',
    })
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!recovery?.accessToken) {
      setError('Ce lien est invalide ou a expiré. Demandez un nouveau lien.')
      return
    }
    const invalid = checkNewPassword(password, confirm)
    if (invalid) {
      setError(invalid)
      return
    }

    setBusy(true)
    try {
      await request('/auth/v1/user', { token: recovery.accessToken, method: 'PUT', body: { password } })
      // Ferme toutes les sessions du compte, y compris celle ouverte par le lien : on se connecte ensuite proprement.
      await request('/auth/v1/logout?scope=global', { token: recovery.accessToken, method: 'POST' }).catch(() => {})
      setComplete(true)
      setPassword('')
      setConfirm('')
    } catch (requestError) {
      setError(`Modification impossible : ${requestError.message}`)
    } finally {
      setBusy(false)
    }
  }

  if (!recovery) return null

  const linkFailed = Boolean(recovery.error)
  const copy = linkCopy[recovery.kind]
  return <Drawer
    eyebrow={copy.eyebrow}
    title={complete ? 'C’est fait.' : linkFailed ? 'Lien expiré' : copy.title}
    lead={complete || linkFailed ? '' : copy.lead}
    busy={busy}
    onClose={() => setRecovery(null)}
    footer={complete || linkFailed
      ? (close) => <>
        {/* Déjà sur l'accueil : on ferme simplement le panneau. */}
        <a className="admin-link account-drawer-cancel" href="/" onClick={(event) => {
          if (window.location.pathname !== '/') return
          event.preventDefault()
          close()
        }}>Retour à l’accueil</a>
        <a className="admin-submit account-drawer-submit" href="/jx-admin">{complete ? 'Aller à la connexion' : 'Demander un nouveau lien'} <ArrowRight size={17} /></a>
      </>
      : (close) => <>
        <button className="admin-link account-drawer-cancel" type="button" onClick={close} disabled={busy}>Annuler</button>
        <button className="admin-submit account-drawer-submit" type="submit" form={formId} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'} <ArrowRight size={17} /></button>
      </>}
  >
    {complete
      ? <Success title={copy.doneTitle}>{copy.doneText}</Success>
      : linkFailed
        ? <div className="account-drawer-stack">
          <p className="admin-error" role="alert">{recovery.error}</p>
          <p className="account-drawer-text">Ce lien n’est valable qu’une fois et pendant une durée limitée. Demandez-en un nouveau depuis la page de connexion, avec « Mot de passe oublié ? » : cela fonctionne aussi pour une invitation expirée.</p>
        </div>
        : <form id={formId} className="admin-form account-drawer-form" onSubmit={submit} noValidate>
          <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
          <FormError message={error} />
        </form>}
  </Drawer>
}

// Changement du mot de passe une fois connecté. Le mot de passe actuel est redemandé : une session
// restée ouverte sur un poste ne suffit pas pour prendre le compte.
export function PasswordChangeDrawer({ email, onChanged, onClose }) {
  const formId = useId()
  const [currentPassword, setCurrentPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [complete, setComplete] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!currentPassword) {
      setError('Saisissez votre mot de passe actuel.')
      return
    }
    const invalid = checkNewPassword(password, confirm, currentPassword)
    if (invalid) {
      setError(invalid)
      return
    }

    setBusy(true)
    let fresh
    try {
      fresh = await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: currentPassword } })
    } catch (requestError) {
      setError(/invalid login credentials/i.test(requestError.message)
        ? 'Mot de passe actuel incorrect.'
        : `Vérification impossible : ${requestError.message}`)
      setBusy(false)
      return
    }

    try {
      await request('/auth/v1/user', { token: fresh.access_token, method: 'PUT', body: { password } })
      onChanged(fresh)
      // Ferme les sessions ouvertes sur les autres appareils ; celle-ci reste active.
      await request('/auth/v1/logout?scope=others', { token: fresh.access_token, method: 'POST' }).catch(() => {})
      setComplete(true)
    } catch (requestError) {
      await request('/auth/v1/logout?scope=local', { token: fresh.access_token, method: 'POST' }).catch(() => {})
      setError(`Modification impossible : ${requestError.message}`)
    } finally {
      setBusy(false)
    }
  }

  return <Drawer
    eyebrow="Sécurité du compte"
    title={complete ? 'C’est fait.' : 'Changer le mot de passe'}
    lead={complete ? '' : 'Confirmez votre mot de passe actuel, puis choisissez le nouveau.'}
    busy={busy}
    onClose={onClose}
    footer={(close) => complete
      ? <button className="admin-submit account-drawer-submit" type="button" onClick={close}>Fermer <ArrowRight size={17} /></button>
      : <>
        <button className="admin-link account-drawer-cancel" type="button" onClick={close} disabled={busy}>Annuler</button>
        <button className="admin-submit account-drawer-submit" type="submit" form={formId} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'} <ArrowRight size={17} /></button>
      </>}
  >
    {complete
      ? <Success title="Mot de passe modifié">Les autres appareils connectés à ce compte ont été déconnectés. Vous restez connecté ici.</Success>
      : <form id={formId} className="admin-form account-drawer-form" onSubmit={submit} noValidate>
        <div className="account-drawer-account"><span>Compte</span><strong>{email}</strong></div>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <label>Mot de passe actuel
          <PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} visible={showCurrent} onToggle={() => setShowCurrent((value) => !value)} />
        </label>
        <span className="account-drawer-divider" aria-hidden="true" />
        <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} currentPassword={currentPassword} />
        <p className="admin-notice"><ShieldCheck size={17} />Les sessions ouvertes sur vos autres appareils seront fermées.</p>
        <FormError message={error} />
      </form>}
  </Drawer>
}
