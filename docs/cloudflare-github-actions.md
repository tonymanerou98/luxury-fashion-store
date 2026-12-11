# Preview Cloudflare depuis GitHub (sans rien installer sur votre Mac)

Ce guide permet de mettre en ligne une **Preview** de la boutique LUXURY FASHION
sur Cloudflare Workers. Tout se fait dans votre navigateur :

- **la compilation** a lieu sur les serveurs de GitHub (GitHub Actions) ;
- **l'envoi** vers Cloudflare se fait avec `wrangler versions upload`.

Rien n'est installé sur votre iMac.

Le fichier qui fait le travail : `.github/workflows/cloudflare-preview.yml`.

## Ce que ce workflow fait, et ce qu'il ne fait jamais

| ✅ Il fait | ⛔ Il ne fait jamais |
| --- | --- |
| Compiler la boutique sur un serveur GitHub | Déployer en Production (aucune commande `deploy` dans le workflow) |
| Envoyer une **version Preview**, avec un lien qui lui est propre et qui ne reçoit aucun trafic | Tourner sur `main` ou sur une autre branche que `claude/stoic-archimedes-s40a4i` |
| Vérifier vos réglages avant de commencer | Démarrer tout seul : il faut **votre** déclenchement, puis **votre** approbation |
| Forcer Stripe, Vipps et les transporteurs en **mode test** | Accepter une clé Stripe réelle (`sk_live_…` est refusée) |
| Masquer les secrets dans les journaux et effacer les fichiers temporaires | Créer des ressources Cloudflare ou activer une offre payante |

**Pourquoi GitHub Actions plutôt que Workers Builds ?** Avec Workers Builds
(Cloudflare relié à GitHub) :

- les secrets se saisissent dans le tableau de bord Cloudflare, et chaque
  enregistrement **déploie** le Worker ;
- les envois sur la branche de production sont déployés automatiquement.

GitHub Actions permet d'exiger votre approbation à chaque fois et de n'envoyer
que des Previews.

## À savoir avant de commencer

- **Votre dépôt GitHub est public** : le code et les journaux des Actions sont
  visibles par tous. Les secrets, eux, restent chiffrés et apparaissent
  masqués (`***`) dans les journaux. Le workflow ne les affiche jamais.
- **GitHub Actions est gratuit** pour les dépôts publics.
- **Coûts côté Cloudflare** : l'offre Workers Free et D1 sont gratuits. **R2
  demande d'enregistrer un moyen de paiement**, même avec son offre gratuite
  (0 $). L'activer est **votre décision** (étape 2).

---

## Les étapes, une par une

### Étape 1 : compte Cloudflare et sous-domaine

1. Créez un compte gratuit sur dash.cloudflare.com, ou connectez-vous.
2. Menu **Workers & Pages**. Si Cloudflare le demande, choisissez votre
   sous-domaine `workers.dev` (par exemple `tony-shop`).
3. Notez ces deux informations :
   - **votre adresse de Preview** :
     `https://preview-luxury-fashion-store.<votre-sous-domaine>.workers.dev`
   - **votre Account ID**, affiché dans la colonne de droite de la page
     Workers & Pages (32 caractères).

### Étape 2 : stockage des photos (R2) ⚠️ votre autorisation

1. Menu **R2 Object Storage**. Cloudflare demande d'activer R2 avec un moyen
   de paiement. L'offre gratuite inclut 10 Go. **Ne continuez que si vous
   l'acceptez.**
2. **Create bucket** → nom exact : `luxury-fashion-store-images` → Create.
3. **Create bucket** → nom exact : `luxury-fashion-store-opennext-cache` → Create.
4. Ouvrez `luxury-fashion-store-images` → **Settings** → **Public Development
   URL** → **Enable**. Copiez l'adresse affichée (par exemple
   `https://pub-xxxx.r2.dev`) : c'est votre `R2_PUBLIC_URL`.

### Étape 3 : base de cache (D1, gratuite)

1. Menu **Storage & Databases** → **D1 SQL Database** → **Create**.
2. Nom exact : `luxury-fashion-store-tag-cache` → Create.
3. Copiez le **Database ID** (format `xxxxxxxx-xxxx-…`) : c'est votre
   `CF_D1_DATABASE_ID`. Ce n'est pas un secret.

### Étape 4 : jeton d'accès Cloudflare (API token)

1. En haut à droite : **icône de profil** → **My Profile** → **API Tokens** →
   **Create Token**.
2. Modèle **Edit Cloudflare Workers** → **Use template**.
3. Ajoutez une ligne de permission : **Account** → **D1** → **Edit**.
   Vérifiez que **Workers R2 Storage – Edit** et **Workers Scripts – Edit**
   sont présents.
4. **Account Resources** : sélectionnez *votre* compte uniquement.
   **Zone Resources** : « All zones » si le formulaire l'exige.
5. **Continue to summary** → **Create Token**. Copiez le jeton **tout de
   suite** : il ne s'affiche qu'une fois. C'est votre `CLOUDFLARE_API_TOKEN`.

Ce jeton est assez puissant pour déployer, mais le workflow ne s'en sert que
pour des Previews. Vous pourrez le révoquer à tout moment sur la même page.

### Étape 5 : base de données Neon

1. Sur console.neon.tech, ouvrez votre projet. **Recommandé** : **Branches**
   → **Create branch** → nom `preview`. Les commandes de test resteront ainsi
   séparées de vos vraies données.
2. **Connect** (sur la branche `preview`) :
   - activez **Connection pooling** et copiez l'adresse : c'est `DATABASE_URL`
     (elle contient `-pooler`) ;
   - désactivez **Connection pooling** et copiez l'adresse : c'est
     `DATABASE_URL_DIRECT`. Elle ne sert qu'à préparer les tables.

### Étape 6 : Stripe en mode test (facultatif, mais recommandé)

1. Sur dashboard.stripe.com, activez **Test mode** (interrupteur en haut).
2. **Developers** → **API keys** → copiez la **Secret key** `sk_test_…` :
   c'est `STRIPE_SECRET_KEY`.
3. **Developers** → **Webhooks** → **Add endpoint** :
   - URL : `https://preview-luxury-fashion-store.<votre-sous-domaine>.workers.dev/api/webhooks/stripe`
   - événements : `checkout.session.completed`,
     `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `payment_intent.canceled`
   - copiez le **Signing secret** `whsec_…` : c'est `STRIPE_WEBHOOK_SECRET`.

### Étape 7 : e-mails avec Resend (facultatif)

1. Sur resend.com : **Domains** → ajoutez votre domaine et créez chez votre
   hébergeur de domaine les enregistrements DNS indiqués.
2. **API Keys** → créez une clé : c'est `RESEND_API_KEY`.
3. Choisissez :
   - l'expéditeur, `EMAIL_FROM`, par exemple `LUXURY FASHION <ordre@votredomaine.no>` ;
   - l'adresse qui reçoit les alertes de nouvelle commande,
     `ORDER_NOTIFICATION_EMAIL`.

### Étape 8 : l'environnement « preview » sur GitHub (le coffre à secrets)

Sur github.com, dans votre dépôt `luxury-fashion-store` :

1. **Settings** → **Environments** → **New environment** → nom exact :
   `preview` → **Configure environment**.
2. Cochez **Required reviewers** → ajoutez **votre** compte GitHub → **Save
   protection rules**. Chaque lancement attendra désormais votre accord.
3. **Deployment branches and tags** → **Selected branches and tags** → **Add
   deployment branch or tag rule** → `claude/stoic-archimedes-s40a4i`.
4. **Environment secrets** → **Add environment secret**, une fois par ligne
   du tableau ci-dessous. Une valeur saisie ici est chiffrée, et ni vous ni
   personne ne pourra plus la relire ; seul le workflow s'en sert.

| Secret | Obligatoire ? | Valeur |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | ✅ | Jeton de l'étape 4 |
| `CLOUDFLARE_ACCOUNT_ID` | ✅ | Account ID de l'étape 1 |
| `DATABASE_URL` | ✅ | Adresse Neon **avec** pooling (étape 5) |
| `DATABASE_URL_DIRECT` | ✅ la 1re fois | Adresse Neon **sans** pooling (étape 5) |
| `ADMIN_EMAIL` | ✅ | L'e-mail avec lequel vous vous connecterez à `/admin` |
| `ADMIN_PASSWORD` | ✅ | Votre mot de passe admin (10 caractères minimum). Le workflow le transforme en empreinte chiffrée ; il n'est jamais écrit en clair. |
| `AUTH_SECRET` | conseillé | Une longue valeur aléatoire (voir l'encadré ci-dessous). Sans elle, une nouvelle est créée à chaque envoi et vous devrez vous reconnecter. |
| `STRIPE_SECRET_KEY` | facultatif | `sk_test_…` (étape 6) |
| `STRIPE_WEBHOOK_SECRET` | facultatif | `whsec_…` (étape 6) |
| `RESEND_API_KEY` | facultatif | Clé Resend (étape 7) |
| `ORDER_NOTIFICATION_EMAIL` | facultatif | Adresse qui reçoit les alertes de commande |

Pour obtenir `AUTH_SECRET` **sans rien installer** : ouvrez l'application
**Terminal** de votre Mac (Applications → Utilitaires), collez la commande
ci-dessous, puis copiez le résultat. `openssl` est déjà présent sur macOS
Catalina.

```bash
openssl rand -hex 32
```

Les secrets Vipps et transporteurs (`VIPPS_*`, `BRING_API_KEY`,
`POSTNORD_CLIENT_SECRET`, `HELTHJEM_CLIENT_SECRET`, …) sont facultatifs.
Ajoutez-les seulement si vous avez des accès **de test**.

5. **Environment variables** → **Add environment variable**. Ces valeurs ne
   sont pas secrètes :

| Variable | Obligatoire ? | Valeur |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | ✅ | `https://preview-luxury-fashion-store.<votre-sous-domaine>.workers.dev` |
| `R2_PUBLIC_URL` | ✅ | Adresse r2.dev de l'étape 2, sans `/` final |
| `CF_D1_DATABASE_ID` | ✅ | Database ID de l'étape 3 |
| `SHIPPING_FIXED_RATES` | conseillé | `true` si vous n'avez pas encore de contrat transporteur. Ce sont les tarifs fixes de la boutique, uniquement pour la Preview. |
| `EMAIL_FROM` | facultatif | Expéditeur des e-mails (étape 7) |
| `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_COMPANY_EMAIL`, `NEXT_PUBLIC_COMPANY_PHONE`, `NEXT_PUBLIC_COMPANY_ADDRESS`, `NEXT_PUBLIC_COMPANY_ORG_NUMBER`, `NEXT_PUBLIC_COMPANY_LEGAL_NAME` | facultatif | Informations de l'entreprise affichées sur le site |
| `CF_PREVIEW_RUN_MIGRATIONS` | ✅ la 1re fois | `true` : crée ou met à jour les tables de la base Neon |
| `CF_PREVIEW_SEED_IF_EMPTY` | facultatif | `true` : charge les produits de démonstration **seulement si la base ne contient aucun produit** |

### Étape 9 : l'interrupteur général

**Settings** → **Secrets and variables** → **Actions** → onglet
**Variables** → **New repository variable** :

- Name : `CF_PREVIEW_ENABLED`
- Value : `true`

Tant que cette variable n'existe pas, ou ne vaut pas `true`, le workflow ne
fait **rien du tout**. Pour tout couper plus tard, mettez `false`.

### Étape 10 : lancer la Preview (quand **vous** le décidez)

1. Sur la page du dépôt, choisissez la branche
   `claude/stoic-archimedes-s40a4i` dans le menu des branches (en haut à gauche).
2. **Add file** → **Create new file** → nom : `deploy/preview-request.txt` →
   contenu : `1`.
3. **Commit changes…** → choisissez **Commit directly to the
   `claude/stoic-archimedes-s40a4i` branch** → **Commit changes**.
4. Onglet **Actions** → **Cloudflare Preview** → le lancement attend votre
   accord → **Review deployments** → cochez `preview` → **Approve and deploy**.
   Malgré son nom, ce bouton GitHub n'approuve que **l'envoi d'une Preview**.
5. Comptez environ 10 minutes. À la fin, l'étape « Build and upload the
   Preview version » affiche **Version Preview Alias URL** : c'est votre lien
   `https://preview-luxury-fashion-store.<votre-sous-domaine>.workers.dev`.

Pour les Previews suivantes, ouvrez `deploy/preview-request.txt`, cliquez sur
le crayon, changez le chiffre (`2`, `3`, …) et validez sur la même branche.
Après le premier lancement réussi, remettez `CF_PREVIEW_RUN_MIGRATIONS` à
`false`, sauf si la structure de la base change.

### Étape 11 : vérifier la Preview

- [ ] La boutique s'ouvre, ainsi que les catégories, les fiches produits et
      la recherche.
- [ ] `/admin` : connexion avec `ADMIN_EMAIL` et votre mot de passe.
- [ ] Admin → Produkter → modifier → **ajouter une photo** : elle s'affiche,
      avec une adresse en `r2.dev`.
- [ ] Commande test avec la carte `4242 4242 4242 4242` (date future, CVC au
      choix) : la commande apparaît dans Admin → Ordrer.
- [ ] Les e-mails arrivent (si Resend est configuré).
- [ ] Stripe (mode test) → Webhooks : les envois sont en succès (200).

---

## Si quelque chose ne va pas

Le récapitulatif de chaque lancement (onglet **Actions** → le lancement →
**Summary**) indique ce qui est configuré, sans jamais afficher de valeur.

| Message | Que faire |
| --- | --- |
| Le workflow n'apparaît pas ou est « skipped » | `CF_PREVIEW_ENABLED` doit valoir `true` (étape 9), et le fichier modifié doit être `deploy/preview-request.txt` sur la bonne branche. |
| `Secret … is missing` | Ajoutez le secret indiqué dans l'environnement `preview` (étape 8). |
| `STRIPE_SECRET_KEY is not a TEST key` | Mettez la clé `sk_test_…`. Les clés réelles sont refusées pour la Preview. |
| `Authentication error` / code `10000` | Le jeton de l'étape 4 n'a pas toutes les permissions (D1, R2, Workers Scripts) ou vise le mauvais compte. |
| Erreur qui mentionne `WORKER_SELF_REFERENCE` | Le Worker n'existe pas encore. N'utilisez **pas** de commande `deploy` : envoyez-moi le message. |
| `Exceeded CPU limit` dans les journaux Cloudflare | L'offre gratuite est trop juste. Passer à Workers Paid (5 $/mois) est **votre décision**. |
| Aucun mode de livraison au paiement | Mettez `SHIPPING_FIXED_RATES` = `true`, ou ajoutez vos accès transporteurs **de test**. |

## Tout arrêter

- **Settings** → Variables → `CF_PREVIEW_ENABLED` = `false`.
- Pour aller plus loin, révoquez le jeton Cloudflare (My Profile → API Tokens
  → Roll / Delete).

La Production n'est **pas** couverte par ce workflow. Elle se fera plus tard,
uniquement avec votre accord explicite (voir `docs/cloudflare.md`, Part B).
