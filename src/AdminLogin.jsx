import { Suspense, lazy, useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Mail } from 'lucide-react'
import { request } from './supabase.js'
import { SceneBoundary, sceneAllowed } from './motion.jsx'

const AdminScene = lazy(() => import('./AdminScene.jsx'))

export default function AdminLogin({ onLogin, busy, error }) {
  const [view, setView] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [recoverState, setRecoverState] = useState('idle')

  async function submitLogin(event) {
    event.preventDefault()
    await onLogin(email.trim(), password)
  }

  async function submitRecover(event) {
    event.preventDefault()
    setRecoverState('sending')
    try {
      const redirect = encodeURIComponent(`${window.location.origin}/jx-admin`)
      await request(`/auth/v1/recover?redirect_to=${redirect}`, { method: 'POST', body: { email: email.trim() } })
    } catch (recoverError) {
      console.error('Demande de réinitialisation :', recoverError)
    }
    // Même réponse dans tous les cas : on ne révèle pas si l'adresse a un compte.
    setRecoverState('sent')
  }

  return <main className="admin-login">
    <section className="admin-visual" aria-hidden="true">
      {sceneAllowed && <SceneBoundary><Suspense fallback={null}><AdminScene /></Suspense></SceneBoundary>}
      <div className="admin-visual-top"><span className="admin-wordmark">J@mbAR<b>_Xarala</b></span><span>Dakar · 14°43′N</span></div>
      <div className="admin-visual-copy">
        <p>Espace de gestion</p>
        <strong>Les talents derrière<br /><em>l’impact.</em></strong>
      </div>
    </section>

    <section className="admin-panel">
      <a className="admin-back" href="/"><ArrowLeft size={15} /> Retour au site</a>

      <div className="admin-form-wrap">
        <p className="admin-kicker">Administration</p>
        {view === 'login'
          ? <>
            <h1>Connexion</h1>
            <p className="admin-intro">Identifiez-vous avec votre compte administrateur pour gérer les profils et les photos de l’équipe.</p>
            <form className="admin-form" onSubmit={submitLogin}>
              <label>Adresse email
                <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label>Mot de passe
                <span className="admin-password">
                  <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </span>
              </label>
              {error && <p className="admin-error" role="alert">{error}</p>}
              <button className="admin-submit" type="submit" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'} <ArrowRight size={17} /></button>
            </form>
            <button className="admin-link" type="button" onClick={() => { setRecoverState('idle'); setView('recover') }}>Mot de passe oublié ?</button>
          </>
          : <>
            <h1>Mot de passe oublié</h1>
            <p className="admin-intro">Indiquez l’adresse de votre compte. Si elle est autorisée, vous recevrez un lien pour choisir un nouveau mot de passe.</p>
            {recoverState === 'sent'
              ? <p className="admin-notice" role="status"><Mail size={17} /> Si un compte existe pour cette adresse, un lien vient de lui être envoyé.</p>
              : <form className="admin-form" onSubmit={submitRecover}>
                <label>Adresse email
                  <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
                </label>
                <button className="admin-submit" type="submit" disabled={recoverState === 'sending'}>{recoverState === 'sending' ? 'Envoi…' : 'Recevoir le lien'} <ArrowRight size={17} /></button>
              </form>}
            <button className="admin-link" type="button" onClick={() => setView('login')}>Retour à la connexion</button>
          </>}
      </div>

      <p className="admin-foot">© 2026 J@mbAR_Xarala · Accès réservé aux administrateurs</p>
    </section>
  </main>
}
