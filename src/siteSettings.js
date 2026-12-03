import { useEffect, useState } from 'react'
import { configured, request } from './supabase.js'

export const defaultSettings = {
  contact_email: 'contact@jambarxarala2026.com',
  phone: '77 927 07 07',
  address: 'Ouakam, Cité ASECNA, Villa n°16',
  city: 'Dakar',
  ninea: '013031943',
  rccm: 'SN DKR 2026 A 16508',
}

export const settingsFields = Object.keys(defaultSettings)

let pending = null

export function fetchSettings({ fresh = false } = {}) {
  if (!configured) return Promise.resolve(defaultSettings)
  if (!pending || fresh) {
    pending = request(`/rest/v1/site_settings?select=${settingsFields.join(',')}&id=eq.1`)
      .then((rows) => ({ ...defaultSettings, ...(rows?.[0] || {}) }))
      .catch((error) => {
        console.error('Coordonnées du site indisponibles :', error)
        pending = null
        return defaultSettings
      })
  }
  return pending
}

export function useSiteSettings() {
  const [settings, setSettings] = useState(defaultSettings)
  useEffect(() => {
    let active = true
    fetchSettings().then((value) => { if (active) setSettings(value) })
    return () => { active = false }
  }, [])
  return settings
}

// "77 927 07 07" -> "tel:+221779270707" ; un numéro déjà international est gardé tel quel.
export function phoneHref(phone) {
  const digits = phone.replace(/[^\d+]/g, '')
  return `tel:${digits.startsWith('+') ? digits : `+221${digits}`}`
}
