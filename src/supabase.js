export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '')
export const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export const configured = Boolean(supabaseUrl && supabaseKey)

function describeError(payload, status) {
  return payload?.message || payload?.error_description || payload?.error || payload?.details || `La requête a échoué (${status}).`
}

export async function request(path, { token, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${supabaseUrl}${path}`, {
    method,
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${token || supabaseKey}`,
      ...(body instanceof File ? { 'Content-Type': body.type || 'application/octet-stream' } : {}),
      ...(body && !(body instanceof File) ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body instanceof File ? body : body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { message: text }
    }
  }
  if (!response.ok) throw new Error(describeError(payload, response.status))
  return payload
}
