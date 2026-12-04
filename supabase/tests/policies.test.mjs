import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

// Vérifie les droits définis dans setup.sql sur un Postgres en mémoire (npm test).
const setupPath = process.argv[2] || fileURLToPath(new URL('../setup.sql', import.meta.url))
const db = new PGlite()

// Bouchons minimaux de ce que Supabase fournit (rôles, auth, storage)
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`)

const sql = readFileSync(setupPath, 'utf8')
await db.exec(sql)
await db.exec(sql) // le script doit pouvoir être relancé
console.log('OK  setup.sql s’exécute deux fois sans erreur')

const admin = '11111111-1111-1111-1111-111111111111'
const visitor = '22222222-2222-2222-2222-222222222222'
await db.exec(`insert into auth.users values ('${admin}'), ('${visitor}'); insert into public.team_admins values ('${admin}');`)

async function as(role, sub, query) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${sub || ''}', false); set role ${role};`)
  try {
    const result = await db.query(query)
    return { ok: true, rows: result.rows, affected: result.affectedRows }
  } catch (error) {
    return { ok: false, error: error.message }
  } finally {
    await db.exec('reset role')
  }
}

const checks = []
const expect = (label, condition, detail) => checks.push([condition, label, detail])

let r = await as('anon', null, `insert into public.contact_requests (name, email, message, language) values ('Awa Diop', 'awa@entreprise.com', 'Bonjour, un site pour notre ONG', 'fr')`)
expect('visiteur : envoie une demande valide', r.ok, r.error)

r = await as('anon', null, `insert into public.contact_requests (name, email, message) values ('Awa', 'pas-un-email', 'Test')`)
expect('visiteur : email invalide refusé', !r.ok && /check/.test(r.error), r.error)

r = await as('anon', null, `insert into public.contact_requests (name, email, message) values ('   ', 'a@b.sn', 'Test')`)
expect('visiteur : nom vide refusé', !r.ok, r.error)

r = await as('anon', null, `insert into public.contact_requests (name, email, message, language) values ('A', 'a@b.sn', 'Test', 'de')`)
expect('visiteur : langue inconnue refusée', !r.ok, r.error)

r = await as('anon', null, `insert into public.contact_requests (name, email, message, created_at) values ('A', 'a@b.sn', 'Test', '2020-01-01')`)
expect('visiteur : ne peut pas choisir la date', !r.ok && /permission/.test(r.error), r.error)

r = await as('anon', null, `insert into public.contact_requests (name, email, message) values ('A', 'a@b.sn', '${'x'.repeat(4001)}')`)
expect('visiteur : message de plus de 4000 caractères refusé', !r.ok, r.error)

r = await as('anon', null, `select * from public.contact_requests`)
expect('visiteur : ne peut pas lire les demandes', !r.ok && /permission/.test(r.error), r.error)

r = await as('authenticated', visitor, `select * from public.contact_requests`)
expect('compte connecté non admin : ne voit aucune demande', r.ok && r.rows.length === 0, r.error || `${r.rows?.length} ligne(s)`)

r = await as('authenticated', visitor, `delete from public.contact_requests`)
expect('compte connecté non admin : ne supprime rien', r.ok && r.affected === 0, r.error || `${r.affected} supprimée(s)`)

r = await as('authenticated', admin, `select name, email, language from public.contact_requests`)
expect('admin : lit les demandes', r.ok && r.rows.length === 1 && r.rows[0].name === 'Awa Diop', r.error || JSON.stringify(r.rows))

r = await as('authenticated', admin, `update public.contact_requests set name = 'X'`)
expect('admin : ne peut pas modifier une demande', !r.ok, r.error)

r = await as('authenticated', admin, `delete from public.contact_requests`)
expect('admin : supprime une demande', r.ok && r.affected === 1, r.error || `${r.affected} supprimée(s)`)

r = await as('anon', null, `select count(*) from public.team_profiles`)
expect('non-régression : lecture publique des profils', r.ok, r.error)

r = await as('authenticated', visitor, `insert into public.team_profiles (first_name, last_name, position) values ('A', 'B', 'C')`)
expect('non-régression : non admin ne peut pas créer de profil', !r.ok, r.error)

r = await as('anon', null, `select contact_email, phone, ninea from public.site_settings`)
expect('coordonnées : lecture publique avec valeurs par défaut', r.ok && r.rows[0]?.ninea === '013031943', r.error || JSON.stringify(r.rows))

r = await as('anon', null, `update public.site_settings set phone = '70 000 00 00'`)
expect('coordonnées : visiteur ne peut pas modifier', !r.ok && /permission/.test(r.error), r.error)

r = await as('authenticated', visitor, `update public.site_settings set phone = '70 000 00 00'`)
expect('coordonnées : non admin ne modifie rien', r.ok && r.affected === 0, r.error || `${r.affected} ligne(s)`)

r = await as('authenticated', admin, `update public.site_settings set phone = '33 800 00 00', updated_at = now() where id = 1`)
expect('coordonnées : admin modifie le téléphone', r.ok && r.affected === 1, r.error)

r = await as('authenticated', admin, `update public.site_settings set contact_email = 'pas-un-email' where id = 1`)
expect('coordonnées : email invalide refusé', !r.ok, r.error)

r = await as('authenticated', admin, `update public.site_settings set id = 2`)
expect('coordonnées : impossible de changer l’identifiant', !r.ok, r.error)

r = await as('authenticated', admin, `delete from public.site_settings`)
expect('coordonnées : impossible de supprimer la ligne', !r.ok || r.affected === 0, r.error || `${r.affected}`)

let failed = 0
for (const [ok, label, detail] of checks) {
  if (!ok) failed++
  console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${label}${ok ? '' : `  -> ${detail}`}`)
}
process.exit(failed ? 1 : 0)
