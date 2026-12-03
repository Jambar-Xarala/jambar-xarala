import { useEffect, useState } from 'react'
import { Check, Save } from 'lucide-react'
import { request } from './supabase.js'
import { defaultSettings, fetchSettings } from './siteSettings.js'

const fields = [
  { key: 'contact_email', label: 'Email de contact', type: 'email', max: 254 },
  { key: 'phone', label: 'Numéro commercial', type: 'tel', max: 40 },
  { key: 'address', label: 'Adresse', type: 'text', max: 200, wide: true },
  { key: 'city', label: 'Ville', type: 'text', max: 80 },
  { key: 'ninea', label: 'NINEA', type: 'text', max: 40 },
  { key: 'rccm', label: 'RCCM', type: 'text', max: 60 },
]

export default function SiteSettingsEditor({ getSession }) {
  const [values, setValues] = useState(defaultSettings)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    fetchSettings({ fresh: true }).then(setValues)
  }, [])

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }))
    setStatus('idle')
  }

  async function submit(event) {
    event.preventDefault()
    setStatus('saving')
    setError('')
    try {
      const session = await getSession()
      const payload = Object.fromEntries(fields.map(({ key }) => [key, values[key].trim()]))
      await request('/rest/v1/site_settings?id=eq.1', {
        token: session.access_token,
        method: 'PATCH',
        body: { ...payload, updated_at: new Date().toISOString() },
        headers: { Prefer: 'return=minimal' },
      })
      await fetchSettings({ fresh: true })
      setStatus('saved')
    } catch (saveError) {
      setError(`Enregistrement impossible : ${saveError.message}`)
      setStatus('idle')
    }
  }

  return <section className="settings-panel" aria-labelledby="settings-title">
    <div className="settings-intro">
      <p className="team-eyebrow">Paramètres du site</p>
      <h2 id="settings-title">Coordonnées &amp;<br /><em>mentions légales.</em></h2>
      <p>Ces informations apparaissent dans la section contact et le pied de page de toutes les pages du site.</p>
    </div>
    <form className="settings-form" onSubmit={submit}>
      {fields.map(({ key, label, type, max, wide }) => <label key={key} className={wide ? 'is-wide' : undefined}>
        {label}
        <input type={type} required maxLength={max} value={values[key]} onChange={(event) => update(key, event.target.value)} />
      </label>)}
      {error && <p className="team-form-error" role="alert">{error}</p>}
      <div className="settings-actions">
        {status === 'saved' && <span className="settings-saved" role="status"><Check size={15} /> Enregistré, visible sur le site.</span>}
        <button className="team-button team-button-dark" type="submit" disabled={status === 'saving'}><Save size={16} />{status === 'saving' ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  </section>
}
