# Configuration Supabase de J@mbAR_Xarala

Le site utilise Supabase pour :

- les fiches de l'équipe et la photo de couverture, affichées sur `/equipe` ;
- les demandes envoyées par le formulaire de contact (table `contact_requests`) ;
- les coordonnées et mentions légales affichées dans la section contact et le pied de page (table `site_settings`) ;
- la connexion des administrateurs sur `/jx-admin`.

Seuls les comptes ajoutés dans `public.team_admins` peuvent modifier ces contenus. Les règles RLS de la base et de Storage l'imposent, même si quelqu'un contourne l'interface du site.

## 1. Préparer la base

1. Dans **SQL Editor**, exécutez [`setup.sql`](./setup.sql). Le script peut être relancé sans perte de données : relancez-le après chaque mise à jour du site qui le modifie.
2. Dans **Project Settings → API**, copiez l'URL du projet et la clé publishable/anon. N'utilisez jamais la clé `service_role` dans ce site.
3. Renseignez ces deux valeurs (noms des clés dans `.env.example` à la racine) :
   - dans `.env.local` pour le développement (`npm run dev`) ;
   - dans `.env` pour Docker (`docker compose`) ;
   - dans **Vercel → Project → Settings → Environment Variables**, pour Production et Preview, puis redéployez.

   ```env
   VITE_SUPABASE_URL=https://VOTRE_PROJET.supabase.co
   VITE_SUPABASE_ANON_KEY=VOTRE_CLE_PUBLISHABLE_OU_ANON
   ```

4. Dans **Authentication → URL Configuration → Redirect URLs**, mettez la Site URL `https://jambar-xarala.sn` et ajoutez `https://jambar-xarala.sn/jx-admin` (et `http://localhost:5173/jx-admin` pour tester en local). C'est l'adresse où ramène le lien « Mot de passe oublié ».

## 2. Créer les administrateurs

1. Dans **Authentication → Users → Add user → Send invitation**, saisissez l'email de la personne. Le compte apparaît tout de suite dans la liste, avant même qu'elle ait cliqué.
2. Copiez l'UUID du compte, puis donnez-lui les droits dans SQL Editor :

   ```sql
   insert into public.team_admins (user_id)
   values ('UUID_DU_COMPTE');
   ```

3. La personne clique sur le lien de l'email : elle arrive sur le site (la Site URL), où un panneau « Bienvenue » lui fait choisir son mot de passe, puis elle se connecte sur `/jx-admin`.

L'invitation passe par l'email de Supabase : configurez d'abord un SMTP (voir la section 5), sans quoi Supabase n'envoie qu'aux membres de votre organisation Supabase. Sans SMTP, créez plutôt le compte avec **Add user → Create new user** (mot de passe et « Auto Confirm User »), et transmettez le mot de passe à la personne, qui le changera depuis `/jx-admin` (bouton « Mot de passe »).

Un compte Supabase ordinaire ne donne aucun droit de modification : il est refusé à la connexion sur `/jx-admin`. Un lien d'invitation expiré se remplace par « Mot de passe oublié ? » sur la page de connexion.

## 3. Gérer le site depuis `/jx-admin`

Cette page n'est liée nulle part sur le site public et n'est pas indexée par les moteurs de recherche. Une fois connecté :

- **Ajouter un membre** publie une fiche (photo, poste, bio, liens LinkedIn et portfolio). Les fiches se réordonnent, se modifient et se suppriment depuis la même page. Sur `/equipe`, le public les voit dans un carrousel.
- **Ajouter une photo d'équipe** change l'image de couverture.
- **Mot de passe** (en haut à droite) change le mot de passe du compte connecté : le mot de passe actuel est redemandé, et les sessions ouvertes sur d'autres appareils sont fermées.
- **Coordonnées & mentions légales** modifie l'email, le numéro commercial, l'adresse, la ville, le NINEA et le RCCM affichés sur toutes les pages.

La page équipe démarre vide plutôt que d'afficher des noms inventés. N'ajoutez une fiche et une photo qu'avec l'accord de la personne : tout ce qui est publié est public.

## 4. Lire les demandes de contact

Les messages du formulaire arrivent dans **Table Editor → contact_requests** (nom, email, message, langue du site, date). Les visiteurs peuvent seulement en envoyer ; la lecture et la suppression sont réservées aux administrateurs. Aucun email n'est envoyé automatiquement : consultez la table régulièrement.

## 5. Emails : SMTP avec Resend

Les emails « Mot de passe oublié » et d'invitation partent de Supabase. Sans SMTP à vous, Supabase n'envoie qu'aux membres de votre organisation Supabase, et en petit nombre.

1. Dans Resend : **Domains → Add Domain** `jambar-xarala.sn` (région eu-west-1), ajoutez les enregistrements DNS proposés dans Cloudflare, puis **Verify**. Créez ensuite une clé **API Keys → Create API Key** avec la permission « Sending access ».
2. Dans Supabase : **Authentication → Emails → SMTP Settings**, activez le SMTP personnalisé :

   | Champ | Valeur |
   | --- | --- |
   | Sender email | `no-reply@jambar-xarala.sn` |
   | Sender name | `J@mbAR_Xarala` |
   | Host / Port | `smtp.resend.com` / `465` |
   | Username | `resend` |
   | Password | la clé Resend `re_...` |

3. Dans **Authentication → Emails → Templates**, traduisez « Invite user » et « Reset Password » en gardant `{{ .ConfirmationURL }}` dans le lien.
