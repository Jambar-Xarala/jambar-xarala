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
npm test                     # droits Supabase : setup.sql rejoué sur un Postgres en mémoire
```

## Docker en local

`docker-compose.yml` construit l'image sur la machine ; le serveur de production utilise `docker-compose.prod.yml`, qui tire l'image publiée par GitHub Actions.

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

## Déploiement sur le serveur (GitHub Actions)

Chaque push sur `main` lance [`.github/workflows/ci-cd.yml`](./.github/workflows/ci-cd.yml) :

1. **Tests** : `npm ci`, `npm test`, `npm run build` ;
2. **Build et push ghcr.io** : l'image multi-stage est construite, lancée avec `docker-compose.prod.yml` et testée (santé, pages, en-têtes), puis publiée en `ghcr.io/jambar-xarala/jambar-xarala:latest` et `:<sha du commit>`. Seules les 3 dernières versions sont gardées ;
3. **Déploiement** : `docker-compose.prod.yml` est copié par SSH dans `/opt/jambar-xarala`, puis `docker compose pull` et `up -d`, et le workflow attend que `/healthz` réponde.

Une pull request vers `main` passe les tests et le build de l'image, sans publication ni déploiement.

Le serveur n'a besoin ni du code ni de Node : seulement Docker, ce compose et l'image tirée de ghcr.io.

### À configurer une fois, avant le premier push

**Dans GitHub** (Settings > Secrets and variables > Actions) :

| Onglet | Nom | Valeur |
| --- | --- | --- |
| Variables | `VITE_SUPABASE_URL` | URL du projet Supabase |
| Variables | `VITE_SUPABASE_ANON_KEY` | clé anon (publique, elle finit dans le JavaScript du site) |
| Secrets | `SSH_HOST` | IP ou nom du serveur |
| Secrets | `SSH_USER` | utilisateur SSH, membre du groupe `docker` |
| Secrets | `SSH_PRIVATE_KEY` | clé privée dont la clé publique est dans `~/.ssh/authorized_keys` du serveur |
| Secrets | `SSH_PORT` | facultatif, 22 par défaut |

**Sur le serveur** (Docker et Nginx déjà installés) :

1. Créez le dossier de déploiement : `sudo mkdir -p /opt/jambar-xarala && sudo chown $USER: /opt/jambar-xarala`. Le workflow y copie lui-même `docker-compose.prod.yml` ; ajoutez-y un fichier `.env` avec `PORT=...` seulement si le port 8091 est déjà pris.
2. Dans Cloudflare : enregistrements DNS `jambarxarala2026.com` et `www` vers l'IP du serveur, proxy activé (nuage orange), SSL/TLS en mode **Full (strict)**, puis SSL/TLS > Origin Server > Create Certificate.
3. Copiez ce certificat d'origine dans `/etc/nginx/ssl/jambar-xarala/` et installez le site Nginx fourni dans [`deploy/nginx-site.conf`](./deploy/nginx-site.conf) (commandes en tête du fichier).
4. Dans Supabase, ajoutez `https://jambarxarala2026.com/jx-admin` aux Redirect URLs (voir `supabase/README.md`).

### Exploitation

```bash
cd /opt/jambar-xarala
docker compose -f docker-compose.prod.yml ps                 # état et santé
docker compose -f docker-compose.prod.yml logs -f web        # journaux Nginx
TAG=<sha> docker compose -f docker-compose.prod.yml up -d    # revenir à une version précédente
```

Un nouveau push sur `main` (ou Actions > CI/CD > Run workflow) remet la dernière version. C'est aussi ce qu'il faut faire après avoir changé `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` dans GitHub : elles ne sont lues qu'au build de l'image.

Si le push vers ghcr.io est refusé, vérifiez que l'organisation autorise la création de packages (Organization settings > Packages). Si le serveur reçoit un 403 au pull, ouvrez le package `jambar-xarala` (onglet Packages de l'organisation) et vérifiez dans Package settings > Manage Actions access que le dépôt `jambar-xarala` y figure.

## Déploiement Vercel

La branche `main` est aussi déployée par Vercel tant que le projet Vercel reste relié au dépôt : un même push met alors à jour les deux sites. Pour ne garder que le serveur, déconnectez le dépôt dans Vercel (Settings > Git). `vercel.json` sert les routes `/a-propos`, `/equipe` et `/jx-admin` et interdit l'indexation de `/jx-admin`.
