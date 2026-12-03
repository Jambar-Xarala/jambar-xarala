# J@mbAR_Xarala - site vitrine

Site du bureau J@mbAR_Xarala (Dakar) : React 19 et Vite, animations GSAP, scènes 3D three.js via React Three Fiber, données et connexion avec Supabase.

| Page | Contenu |
| --- | --- |
| `/` | Accueil, expertises, méthode, réalisations, contact |
| `/a-propos` | Présentation du bureau |
| `/equipe` | Fiches de l'équipe en carrousel |
| `/jx-admin` | Connexion et édition (équipe, coordonnées) |

La configuration de Supabase (tables, administrateurs, demandes de contact) est décrite dans [`supabase/README.md`](./supabase/README.md).

## Développement

```bash
npm install
cp .env.example .env.local   # puis renseignez l'URL et la clé anon Supabase
npm run dev                  # http://localhost:5173
```

## Docker

```bash
cp .env.example .env         # URL et clé anon Supabase, PORT facultatif
docker compose up -d --build # http://localhost:8091
```

L'image est construite en trois étapes :

1. **deps** : `npm ci` sur `node:22-alpine`, couche réutilisée tant que `package-lock.json` ne change pas ;
2. **build** : `vite build`, avec `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` passées en arguments ;
3. **runtime** : seul le dossier `dist` est copié dans `nginxinc/nginx-unprivileged` (Nginx sans root, port 8080 dans le conteneur).

Les variables `VITE_*` sont écrites dans le JavaScript au moment du build : après les avoir changées dans `.env`, relancez `docker compose up -d --build`.

Nginx renvoie les routes du site vers `index.html`, met en cache longue durée les fichiers de `/assets`, ajoute les en-têtes de sécurité et `X-Robots-Tag: noindex` sur `/jx-admin`. Le conteneur tourne en lecture seule, sans capacités Linux, et Docker vérifie sa santé sur `/healthz`. Il est publié seulement sur `127.0.0.1:${PORT}` (8091 par défaut) : il n'est jamais joignable directement depuis Internet.

```bash
docker compose ps            # état et santé du conteneur
docker compose logs -f web   # journaux Nginx
docker compose down          # arrêt
```

## Déploiement sur un serveur avec Nginx

Le Nginx installé sur le serveur gère le domaine et le HTTPS, puis transmet les requêtes au conteneur sur `127.0.0.1`.

1. Sur le serveur, récupérez le dépôt puis créez `.env` (URL et clé anon Supabase, `PORT` libre sur le serveur).
2. Lancez le conteneur : `docker compose up -d --build`, puis vérifiez avec `curl -I http://127.0.0.1:8091/healthz`.
3. Installez le site Nginx fourni dans [`deploy/nginx-site.conf`](./deploy/nginx-site.conf) (domaine et port à adapter, commandes en tête du fichier), puis `sudo nginx -t && sudo systemctl reload nginx`.
4. Activez le HTTPS : `sudo certbot --nginx` si le DNS pointe directement sur le serveur, ou un bloc 443 avec le certificat d'origine si le domaine passe par le proxy Cloudflare.
5. Dans Supabase, ajoutez `https://VOTRE_DOMAINE/jx-admin` aux Redirect URLs (voir `supabase/README.md`).

Mise à jour du site : `git pull` puis `docker compose up -d --build` (quelques secondes d'indisponibilité au redémarrage du conteneur).

## Déploiement Vercel

La branche `main` est déployée par Vercel. `vercel.json` sert les routes `/a-propos`, `/equipe` et `/jx-admin` et interdit l'indexation de `/jx-admin`.
