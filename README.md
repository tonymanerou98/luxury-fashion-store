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
3. Ajoutez un webhook vers `https://votre-domaine.no/api/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` et `payment_intent.canceled`. Copiez la clé de signature dans `STRIPE_WEBHOOK_SECRET`.

Le client paie sur la page hébergée Stripe Checkout (3-D Secure, conformité PCI). Aucune donnée de carte ne transite par le serveur.

Comme pour Vipps, la carte est seulement **autorisée** à l'achat (`capture_method: manual`). Le montant est **prélevé** quand l'admin clique sur « Merk som sendt ». Attention : chez Stripe, une autorisation de carte expire au bout d'environ **7 jours**. Expédiez dans ce délai, sinon il faut demander un nouveau paiement au client.

### Vipps MobilePay
1. Demandez un accord marchand sur vippsmobilepay.com (produit « Vipps Nettbetaling / ePayment API »).
2. Dans le portail, récupérez `client_id`, `client_secret`, la clé d'abonnement et le MSN.
3. Enregistrez un webhook (Webhooks API) vers `https://votre-domaine.no/api/webhooks/vipps` et mettez son secret dans `VIPPS_WEBHOOK_SECRET`.
4. Testez avec `VIPPS_ENV=test`, puis passez à `production`.

Conformément aux règles norvégiennes, le paiement (Vipps et carte) est seulement **réservé** à l'achat. Il est **prélevé** au moment de l'expédition (« Merk som sendt » ou statut « Sendt »). Si le prélèvement échoue, la commande n'est **pas** marquée comme envoyée. « Kansellert » libère une réservation sans débiter le client. « Refundert » rembourse un montant déjà prélevé, ou libère une réservation. Toutes ces opérations passent par l'API officielle de Stripe ou de Vipps : rien n'est marqué payé ou remboursé sans réponse positive du fournisseur.

Le statut payé n'est jamais déduit du navigateur. Il vient soit d'un webhook dont la signature est vérifiée, soit d'une lecture directe auprès de Stripe ou Vipps, avec contrôle du montant.

## Livraison en Norvège (Posten/Bring, PostNord, Helthjem)

À la caisse, le client saisit son adresse. Le serveur interroge alors **en direct les API officielles** des transporteurs configurés, avec le poids réel du panier :

| Transporteur | Services | Prix affiché | Points de retrait |
|---|---|---|---|
| Posten / Bring | 5800 Pakke til hentested (Post i Butikk), 5801 Pakkeboks, 5600 Pakke levert hjem | Prix de **votre contrat** Mybring (Shipping Guide API) | Pickup Point API, avec coordonnées : **carte** + liste |
| PostNord | 19 Service Point, 92 Pakkeskap (casier), 17 Home | Prix de **votre contrat** (Booking API v2) | Fournis par l'API, sans coordonnées : liste |
| Helthjem | Hjemlevering (TS 2), Hentested (TS 86), Pakkeboks (TS 137, si présent dans votre contrat) | Prix **convenus dans votre contrat**, saisis dans `HELTHJEM_PRICE_*` : Helthjem n'a pas d'API de prix | Service points API, avec coordonnées : **carte** + liste |

- Aucun tarif, point de retrait ni envoi n'est inventé. Un service sans prix renvoyé par l'API (ou sans prix Helthjem saisi) n'est pas proposé. Un transporteur qui ne répond pas est simplement absent, et le client en est informé.
- Le prix est **signé** (HMAC, 60 minutes) et revérifié à la commande : le navigateur ne peut pas le modifier. Si l'adresse ou le panier change, il faut choisir de nouveau.
- Livraison offerte en point de retrait et en casier dès `NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK` (1 500 kr par défaut ; `0` = désactivée).
- Le transporteur, le service, le prix et le point de retrait (id, nom, adresse) sont enregistrés sur la commande.
- Poids : champ « Fraktvekt » sur chaque produit. À défaut, une valeur par catégorie est utilisée (`src/lib/carriers/config.ts`). L'admin ajuste le poids et les dimensions réels avant de réserver l'envoi.
- `SHIPPING_FIXED_RATES=true` réactive les anciens tarifs fixes de la boutique (99/149/249 kr), sans réservation automatique. C'est utile en développement local. Ce sont **vos** prix, pas ceux d'un transporteur.

### Côté admin (Ordrer → une commande → « Forsendelse »)
1. Vérifiez le poids et les dimensions, puis cliquez sur **« Bestill frakt og lag etikett »**. L'envoi est réservé chez le transporteur choisi par le client, qui renvoie le numéro de suivi et l'étiquette PDF (« Last ned etikett »). Une clé d'idempotence empêche toute double réservation.
2. Déposez le colis, puis cliquez sur **« Merk som sendt »**. Le paiement est prélevé, la commande passe à « Sendt » et le client reçoit un e-mail avec le suivi.
3. Suivi : lien officiel renvoyé par Bring. Pour PostNord et Helthjem, les événements de suivi sont lus via leur API et affichés sur la page commande du client et dans l'admin.
4. Annulation : Helthjem dispose d'une API d'annulation. Bring et PostNord n'en documentent pas : l'envoi est alors annulé dans la boutique, et en cas de doute il faut contacter leur service client (une étiquette non utilisée n'est normalement pas facturée tant que le colis n'est pas remis).

### Ce qu'il vous faut pour activer chaque transporteur
- **Posten / Bring** : un accord client entreprise (« bedriftskunde ») sur mybring.com, qui donne un **numéro client**. Dans Mybring → *Innstillinger → API*, créez une **clé API**. L'utilisateur doit avoir les **droits financiers** (« financial rights ») sur le numéro client pour voir les prix. Variables : `BRING_API_UID` (e-mail de connexion Mybring), `BRING_API_KEY`, `BRING_CUSTOMER_NUMBER`. Pour tester sans créer de vrais envois : `BRING_TEST_MODE=true` (en-tête officiel `X-Bring-Test-Indicator`). Accès à la réservation de test : integrasjon.norge@bring.com.
- **PostNord** : un accord client entreprise PostNord (« kundeavtale », sans frais d’ouverture selon PostNord), puis un compte sur developer.postnord.no pour générer `POSTNORD_CLIENT_ID` / `POSTNORD_CLIENT_SECRET`. Ajoutez votre **numéro client** (`POSTNORD_CUSTOMER_NUMBER`). Environnement de test : `POSTNORD_ENV=test`.
- **Helthjem** : devenez client (helthjem.no/bli-kunde), puis demandez l'accès API à **integrations@helthjem.no**. Vous recevrez `HELTHJEM_CLIENT_ID`, `HELTHJEM_CLIENT_SECRET` et `HELTHJEM_SHOP_ID`. Saisissez les prix de votre contrat (TTC) dans `HELTHJEM_PRICE_HOME_NOK`, `HELTHJEM_PRICE_SERVICE_POINT_NOK` et `HELTHJEM_PRICE_LOCKER_NOK`. Préproduction : `HELTHJEM_ENV=test` (api.pre.helthjem.no).
- **Adresse d'expédition** (obligatoire pour tous) : `SHIP_FROM_NAME`, `SHIP_FROM_ADDRESS`, `SHIP_FROM_POSTAL_CODE`, `SHIP_FROM_CITY`, `SHIP_FROM_PHONE`, `SHIP_FROM_EMAIL`.

L'écran « Oversikt » de l'admin indique quels transporteurs sont actifs.

### Carte
La carte utilise Leaflet et les tuiles OpenStreetMap (`tile.openstreetmap.org`, avec attribution). Pour un trafic important, la politique d'usage d'OSM demande d'utiliser un fournisseur de tuiles : indiquez-le dans `NEXT_PUBLIC_MAP_TILE_URL` (et `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION`).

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
5. **Stripe :** dans *Developers → Webhooks*, ajoutez `https://www.votre-domaine.no/api/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` et `payment_intent.canceled`. Copiez le secret dans `STRIPE_WEBHOOK_SECRET`.
6. **Vipps :** enregistrez le webhook `https://www.votre-domaine.no/api/webhooks/vipps` via l'API Webhooks de Vipps. Copiez le secret dans `VIPPS_WEBHOOK_SECRET`.
7. **E-mails :** vérifiez votre domaine chez Resend (enregistrements DNS SPF/DKIM) et renseignez `EMAIL_FROM`.
8. **Test final :** faites un achat test en mode test Stripe/Vipps, vérifiez l'e-mail et la commande dans l'admin, puis passez aux clés de production.

## Alternative : Cloudflare Workers

Le projet peut aussi tourner sur Cloudflare Workers (adaptateur `@opennextjs/cloudflare`,
photos produits sur R2, base Neon). Guide complet, variables et commandes :
[docs/cloudflare.md](docs/cloudflare.md). Rien n'est déployé automatiquement.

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
