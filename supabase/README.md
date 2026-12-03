# Jambar-Xarala team page setup

The public page is available at `/equipe`. Anyone can view published profiles and the team cover photo. Only Supabase users explicitly added to `public.team_admins` can edit profiles or upload images; the database and Storage policies enforce this even if someone bypasses the website UI.

## 1. Configure Supabase

1. In the Supabase SQL Editor, run [`setup.sql`](./setup.sql).
2. In **Project Settings → API**, copy the project URL and the publishable/anon key. Never use or expose a `service_role` key in this website.
3. Add these values to a local `.env.local` file (copy the key names from the root `.env.example`):

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```

4. Add the same two variables in **Vercel → Project → Settings → Environment Variables**, for Production and Preview, then redeploy.

## 2. Create authorized editors

1. In Supabase **Authentication → Users**, create an account for each person allowed to manage the team page. Use the invite flow rather than sharing passwords.
2. Copy each user's UUID from the Users list.
3. In the SQL Editor, add each UUID:

   ```sql
   insert into public.team_admins (user_id)
   values ('AUTH_USER_UUID');
   ```

Only these accounts can save profile or photo changes. Creating a normal Supabase account alone does not grant editing rights.

## 3. Add the team

Open `/equipe`, choose **Accès équipe**, sign in, and use **Ajouter un membre** to publish each person's information and photo. Use **Ajouter une photo d’équipe** to set the cover. The page has no six-member limit; profiles can be reordered, edited, and removed from the same interface.

The page starts empty rather than publishing invented names or personal information. Only add profile details and photos with the person's approval. Profile links and the CV link are public when published.
