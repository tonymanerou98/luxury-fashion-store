# LUXURY FASHION

Boutique e-commerce de vêtements haut de gamme pour la Norvège. Toute l'interface client est en **norvégien bokmål**.

**Stack :** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Motion · Prisma · Zustand · Zod · Stripe · Vipps MobilePay.

## Démarrage rapide

```bash
npm install
cp .env.example .env        # puis remplissez les valeurs
npm run admin:hash -- "votre-mot-de-passe"   # copiez le résultat dans .env
npm run setup               # crée la base SQLite et ajoute les 17 produits de démo
npm run dev                 # http://localhost:3000
```

Administration : `http://localhost:3000/admin`.

## Pages

| URL | Page |
| --- | --- |
| `/` | Hjem (accueil) |
| `/herre`, `/dame` | Collections homme / femme (les pièces unisexes apparaissent dans les deux) |
| `/t-skjorter`, `/hettegensere`, `/jakker`, `/bukser` | Catégories |
| `/produkt/[slug]` | Fiche produit |
| `/sok?q=` | Résultats de recherche |
| `/handlekurv` | Panier |
| `/kasse` | Caisse (commande) |
| `/ordre/[id]` | Confirmation de commande |
| `/kontakt` | Kontakt oss, livraison et conditions de vente |
| `/admin` | Tableau de bord, produits, commandes, messages |

Les filtres (taille, couleur, prix, catégorie, homme/femme, tri) sont dans l'URL, donc les liens filtrés sont partageables.

## Architecture

```
prisma/            schéma, données de démo, seed
scripts/           génération des visuels, hachage du mot de passe admin
src/app/(shop)/    pages client (layout avec en-tête, panier, pied de page)
src/app/admin/     espace admin (protégé par proxy.ts + requireAdmin())
src/app/api/       checkout, recherche, webhooks Stripe/Vipps, upload d'images
src/app/actions/   server actions (admin, connexion, contact)
src/components/    UI : layout/, home/, shop/, admin/, ui/
src/lib/           logique métier : produits, commandes, livraison, paiements
src/store/cart.ts  panier (Zustand, conservé dans localStorage)
```

- Le catalogue est mis en cache (`"use cache"` + tag `products`) et invalidé dès qu'un produit ou un stock change.
- **Les prix ne viennent jamais du navigateur.** À la commande, le serveur recalcule prix, stock, tailles, couleurs et frais de port depuis la base.
- Les montants des commandes sont stockés en øre (centimes) pour éviter les erreurs d'arrondi.

## Paiements : aucune simulation

Tant que les clés ne sont pas configurées, la commande est enregistrée avec le statut « Betaling ikke aktivert » et le client est informé qu'**aucun montant n'a été prélevé**. Chaque mode de paiement s'active dès que ses clés sont présentes dans l'environnement.

### Stripe (Visa / Mastercard)
1. Créez un compte sur stripe.com et activez les paiements par carte en NOK.
2. Copiez `STRIPE_SECRET_KEY` (sk_live_… ou sk_test_…).
3. Ajoutez un webhook vers `https://votre-domaine.no/api/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` et `checkout.session.expired`. Copiez la clé de signature dans `STRIPE_WEBHOOK_SECRET`.

Le client paie sur la page hébergée Stripe Checkout (3-D Secure, conformité PCI). Aucune donnée de carte ne transite par le serveur.

### Vipps MobilePay
1. Demandez un accord marchand sur vippsmobilepay.com (produit « Vipps Nettbetaling / ePayment API »).
2. Dans le portail, récupérez `client_id`, `client_secret`, la clé d'abonnement et le MSN.
3. Enregistrez un webhook (Webhooks API) vers `https://votre-domaine.no/api/webhooks/vipps` et mettez son secret dans `VIPPS_WEBHOOK_SECRET`.
4. Testez avec `VIPPS_ENV=test`, puis passez à `production`.

Conformément au droit norvégien, le paiement Vipps est seulement **réservé** à l'achat. Il est **prélevé** quand l'admin passe la commande au statut « Sendt ». Une annulation libère la réservation, et le statut « Refundert » rembourse (Vipps et Stripe).

Le statut payé n'est jamais déduit du navigateur. Il vient soit d'un webhook dont la signature est vérifiée, soit d'une lecture directe auprès de Stripe ou Vipps, avec contrôle du montant.

## Livraison en Norvège

Voir `src/lib/shipping.ts` : point relais à 99 kr (gratuit dès 1 500 kr), livraison à domicile à 149 kr, express Bring à 249 kr. Le code postal doit compter 4 chiffres. Pour des tarifs dynamiques et des étiquettes d'envoi, branchez l'API Bring (Mybring) à cet endroit.

## Seconde main (Gjenbruk)

- Chaque produit est soit **Nytt plagg** (neuf), soit **Brukt plagg** (seconde main). Le choix se fait dans l'admin, en haut de la fiche produit.
- Un article de seconde main a une **stand** (état) obligatoire : *Som ny*, *Svært god stand*, *God stand* ou *Akseptabel stand*. Une note libre est possible, par exemple « Liten slitasje på mansjettene ».
- Le stock vaut 1 par défaut, car il s'agit souvent d'une pièce unique. Le panier ne permet jamais de dépasser le stock.
- Le stock est **réservé dès la création de la commande**, ce qui évite de vendre deux fois la même pièce. Il est libéré si le paiement échoue, expire (30 min chez Stripe, 45 min au maximum en général) ou si la commande est annulée.
- Côté client : page `/gjenbruk`, filtre « Nytt eller brukt » sur toutes les collections, filtre « Stand », badge sur les cartes et échelle d'état sur la fiche produit.

## Images

Les visuels livrés sont des illustrations SVG générées (`npm run images:generate`). Avant le lancement, remplacez-les par de vraies photos :
- **Produits :** dans l'admin, bouton « Last opp bilder » ou URL https. Mettez une image par couleur, dans le même ordre que les couleurs.
- **Image d'accueil :** `public/images/hero.svg`. **Collections :** `public/images/herre.svg`, `public/images/dame.svg`, `public/images/kategori-*.svg`.

Les photos téléversées vont dans Vercel Blob si `BLOB_READ_WRITE_TOKEN` est défini, sinon dans `public/uploads` (serveur Node ou VPS uniquement). Les fichiers sont vérifiés : seuls JPG, PNG, WebP et AVIF sont acceptés.

## Base de données de production

- En local : SQLite (`prisma/schema.prisma`). En production : PostgreSQL via `prisma/schema.postgres.prisma`, généré par `npm run db:sync-schema`, et les migrations de `prisma/migrations`.
- `npm run build:prod` génère le client PostgreSQL, applique les migrations (`prisma migrate deploy`) puis construit le site.
- Première mise en ligne seulement, pour charger les produits de démo : `DATABASE_URL=... npm run db:prod:seed`. Sautez cette étape pour démarrer avec un catalogue vide.
- Après toute modification de `prisma/schema.prisma` : `npm run db:sync-schema`, puis créez une migration avec `npx prisma migrate dev --schema prisma/schema.postgres.prisma` sur une base PostgreSQL de développement.

## Mise en ligne (Vercel + domaine personnel)

1. **Base :** créez une base PostgreSQL (Neon ou Supabase, région Europe, Francfort ou Stockholm). Copiez l'URL de connexion.
2. **Projet Vercel :** importez le dépôt GitHub. Dans *Settings → Build*, définissez la commande de build : `npm run build:prod`.
3. **Variables d'environnement :** recopiez toutes celles de `.env.example` dans Vercel, notamment `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_*`, `NEXT_PUBLIC_SITE_URL=https://www.votre-domaine.no`, les variables `NEXT_PUBLIC_COMPANY_*`, Resend et Stripe/Vipps. Pour Vercel Blob, créez un store Blob dans *Storage* : le jeton est ajouté automatiquement.
4. **Domaine :** dans *Settings → Domains*, ajoutez `votre-domaine.no` et `www.votre-domaine.no`. Chez le registraire (Domeneshop, One.com…), créez un enregistrement A `@ → 76.76.21.21` et un CNAME `www → cname.vercel-dns.com`. Le certificat HTTPS est automatique.
5. **Stripe :** dans *Developers → Webhooks*, ajoutez `https://www.votre-domaine.no/api/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` et `checkout.session.expired`. Copiez le secret dans `STRIPE_WEBHOOK_SECRET`.
6. **Vipps :** enregistrez le webhook `https://www.votre-domaine.no/api/webhooks/vipps` via l'API Webhooks de Vipps. Copiez le secret dans `VIPPS_WEBHOOK_SECRET`.
7. **E-mails :** vérifiez votre domaine chez Resend (enregistrements DNS SPF/DKIM) et renseignez `EMAIL_FROM`.
8. **Test final :** faites un achat test en mode test Stripe/Vipps, vérifiez l'e-mail et la commande dans l'admin, puis passez aux clés de production.

## Commandes utiles

```bash
npm run dev             # développement (SQLite)
npm run build           # build local
npm run build:prod      # build de production (PostgreSQL + migrations)
npm start               # serveur de production
npm run lint            # ESLint
npm run typecheck       # TypeScript
npm run db:seed         # (ré)insère les produits de démo en local
npm run db:sync-schema  # régénère le schéma PostgreSQL
npm run admin:hash -- "mot-de-passe"   # hash du mot de passe admin
```
